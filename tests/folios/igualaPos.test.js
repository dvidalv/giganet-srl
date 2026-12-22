import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api-mail_brevo", () => ({ sendEmail: vi.fn().mockResolvedValue({ success: true }) }));

import mongoose from "mongoose";
import User from "@/app/models/user";
import { POST as estadoIgualaPOST } from "@/app/api/comprobantes/estado-iguala/route";
import { POST as solicitarNumeroPOST } from "@/app/api/comprobantes/solicitar-numero/route";
import { getComprobanteModelForUserId } from "@/lib/comprobantesStore";
import { avisoIguala } from "@/lib/folios/iguala";
import { configurarIguala, registrarPagoIguala } from "@/lib/folios/igualaService";
import { BLOQUEOS_FOLIOS } from "@/lib/folios/mensajes";
import { hashApiKey } from "@/utils/apiKey";
import { ADMIN, crearEmpresa, detenerMongo, horaRD, iniciarMongo, limpiarColecciones } from "./helpers";

const RNC = "130476896";
const API_KEY = "clave-de-prueba";
const CONFIG = { activa: true, monto: 5000, diaVencimiento: 5, diasGracia: 5, periodoInicio: "2026-03" };

describe("avisoIguala", () => {
  it.each([
    ["2026-02-27", null],
    ["2026-02-28", { estado: "POR_VENCER", diasParaVencer: 5 }],
    ["2026-03-05", { estado: "POR_VENCER", diasParaVencer: 0, vencimiento: "2026-03-05" }],
    ["2026-03-06", { estado: "VENCIDO", diasParaBloqueo: 4, bloqueo: "2026-03-10" }],
    ["2026-03-09", { estado: "VENCIDO", diasParaBloqueo: 1 }],
    ["2026-03-10", { estado: "BLOQUEADO", periodo: "2026-03" }],
  ])("el %s", (hoy, esperado) => {
    const aviso = avisoIguala(CONFIG, [], hoy);
    if (esperado) expect(aviso).toMatchObject(esperado);
    else expect(aviso).toBeNull();
  });

  it("avisa del mes siguiente aunque el mes en curso esté pagado", () => {
    const aviso = avisoIguala({ ...CONFIG, diaVencimiento: 1 }, ["2026-03"], "2026-03-29");
    expect(aviso).toMatchObject({ estado: "POR_VENCER", vencimiento: "2026-04-01" });
  });

  it("sin iguala no hay aviso", () => {
    expect(avisoIguala(null, [], "2026-03-10")).toBeNull();
  });
});

describe("rutas para el punto de venta", () => {
  beforeAll(async () => {
    await iniciarMongo();
    process.env.MONGODB_URI_DEV = process.env.MONGODB_URI;
  });
  afterAll(detenerMongo);
  beforeEach(limpiarColecciones);
  afterEach(() => vi.useRealTimers());

  function peticion(body, apiKey = API_KEY) {
    return new Request("http://test.local/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body ?? {}),
    });
  }

  async function preparar({ ambiente = "production", hoy = "2026-03-10" } = {}) {
    vi.useFakeTimers({ toFake: ["Date"], now: horaRD(hoy) });
    const id = await crearEmpresa({ rnc: RNC, ambiente });
    await User.updateOne({ _id: id }, { $set: { apiKeyHash: hashApiKey(API_KEY) } });
    await configurarIguala({ empresaId: id, cambios: CONFIG, admin: ADMIN });
    const Comprobante = await getComprobanteModelForUserId(id);
    await Comprobante.collection.insertOne({
      usuario: new mongoose.Types.ObjectId(id),
      rnc: RNC,
      tipo_comprobante: "32",
      prefijo: "E",
      numero_inicial: 1,
      numero_final: 100,
      cantidad_numeros: 100,
      numeros_utilizados: 0,
      numeros_disponibles: 100,
      estado: "activo",
      fecha_vencimiento: null,
      fechaCreacion: new Date(),
    });
    const utilizados = async () => (await Comprobante.findOne({ rnc: RNC }).lean()).numeros_utilizados;
    return { id, utilizados };
  }

  const pedirNumero = () => solicitarNumeroPOST(peticion({ rnc: RNC, tipo_comprobante: "32" }));

  it("bloqueado: rechaza sin consumir número y se libera al registrar el pago", async () => {
    const { id, utilizados } = await preparar();
    const res = await pedirNumero();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({
      error: BLOQUEOS_FOLIOS.FOLIOS_IGUALA_PENDIENTE.message,
      errorType: "FOLIOS_IGUALA_PENDIENTE",
    });
    expect(await utilizados()).toBe(0);

    await registrarPagoIguala({ empresaId: id, periodo: "2026-03", admin: ADMIN });
    expect((await pedirNumero()).status).toBe(200);
    expect(await utilizados()).toBe(1);
  });

  it("en días de gracia sigue entregando números", async () => {
    const { utilizados } = await preparar({ hoy: "2026-03-09" });
    expect((await pedirNumero()).status).toBe(200);
    expect(await utilizados()).toBe(1);
  });

  it("en ambiente demo no bloquea ni avisa", async () => {
    await preparar({ ambiente: "demo" });
    expect((await pedirNumero()).status).toBe(200);
    expect((await (await estadoIgualaPOST(peticion())).json()).aviso).toBeNull();
  });

  it("estado-iguala devuelve el aviso sin el monto y exige API key", async () => {
    await preparar({ hoy: "2026-03-03" });
    const res = await estadoIgualaPOST(peticion());
    expect(await res.json()).toEqual({
      status: "success",
      aviso: {
        estado: "POR_VENCER",
        periodo: "2026-03",
        vencimiento: "2026-03-05",
        bloqueo: "2026-03-10",
        diasParaVencer: 2,
        diasParaBloqueo: 7,
      },
    });
    expect((await estadoIgualaPOST(peticion({}, "otra"))).status).toBe(401);
  });
});
