import { beforeEach, describe, expect, it, vi } from "vitest";

const { extraer, fallo } = vi.hoisted(() => ({ extraer: vi.fn(), fallo: { activo: false } }));

vi.mock("@/lib/adminAuth", () => ({
  requireAdmin: vi.fn().mockResolvedValue({ admin: { id: "admin", email: "admin@test" } }),
}));
vi.mock("@/app/models/user", () => ({
  default: {
    findById: () => ({
      select: () => ({
        lean: async () => ({ _id: "empresa1", empresa: { rnc: "130476896", razonSocial: "Empresa SRL" } }),
      }),
    }),
  },
}));
vi.mock("@/app/models/comprobante", () => ({
  getComprobanteModel: async () => ({ find: () => ({ select: () => ({ lean: async () => [] }) }) }),
}));
vi.mock("@/lib/comprobantes/dgiiImport", async (importOriginal) => ({
  ...(await importOriginal()),
  isDgiiVisionConfigured: () => true,
  // Envoltorio sin espía: así un rechazo simulado no queda registrado como error del mock.
  extraerSeriesEDesdeImagenes: async (...args) => {
    if (fallo.activo) throw new Error("sin servicio");
    return extraer(...args);
  },
}));

import { normalizarFilaExtraida } from "@/lib/comprobantes/dgiiImport";
import { POST } from "@/app/api/users/[id]/comprobantes/importar-dgii/extraer/route";

function serie(tipo, cantidad) {
  return normalizarFilaExtraida({
    tipoComprobante: tipo,
    numeroDesde: `E${tipo}0000000001`,
    numeroHasta: `E${tipo}${String(cantidad).padStart(10, "0")}`,
    cantidadAprobada: cantidad,
    noSolicitud: "6010089871",
    noAutorizacion: "6005658196",
  });
}

function peticion(nombres) {
  const fd = new FormData();
  for (const n of nombres) fd.append("images", new File([`contenido ${n}`], n, { type: "image/jpeg" }));
  return new Request("http://localhost/api", { method: "POST", body: fd });
}

const params = { params: Promise.resolve({ id: "empresa1" }) };

describe("POST importar-dgii/extraer con varias imágenes", () => {
  beforeEach(() => {
    extraer.mockReset();
    fallo.activo = false;
  });

  it("devuelve las series de todas las imágenes aunque compartan solicitud y autorización", async () => {
    extraer.mockResolvedValueOnce([serie("31", 1000)]).mockResolvedValueOnce([serie("32", 500)]);
    const res = await POST(peticion(["e31.jpg", "e32.jpg"]), params);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(extraer).toHaveBeenCalledTimes(2);
    expect(json.filas.map((f) => f.tipo_comprobante)).toEqual(["31", "32"]);
    expect(json.porArchivo).toEqual([
      { nombre: "e31.jpg", series: 1 },
      { nombre: "e32.jpg", series: 1 },
    ]);
  });

  it("si la IA falla con un archivo, devuelve los demás e indica cuál falló", async () => {
    extraer.mockResolvedValueOnce([serie("31", 1000)]).mockRejectedValueOnce(new Error("timeout"));
    const res = await POST(peticion(["bien.jpg", "mal.jpg"]), params);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.filas).toHaveLength(1);
    expect(json.porArchivo[1]).toMatchObject({ nombre: "mal.jpg", series: 0, error: expect.any(String) });
  });

  it("si fallan todos los archivos, responde error", async () => {
    fallo.activo = true;
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(peticion(["a.jpg", "b.jpg"]), params);
    expect(res.status).toBe(500);
    consola.mockRestore();
  });
});
