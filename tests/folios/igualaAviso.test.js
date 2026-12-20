import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const correo = vi.hoisted(() => ({ falla: false, enviados: [] }));
vi.mock("@/api-mail_brevo", () => ({
  sendEmail: async (mensaje) => {
    if (correo.falla) throw new Error("Brevo caído");
    correo.enviados.push(mensaje);
    return { success: true };
  },
}));

import FolioAuditoria from "@/app/models/folioAuditoria";
import FolioIgualaAviso from "@/app/models/folioIgualaAviso";
import {
  configurarIguala,
  evaluarBloqueosIguala,
  registrarPagoIguala,
} from "@/lib/folios/igualaService";
import { reservarFolio } from "@/lib/folios/foliosService";
import { construirEmailIgualaBloqueada } from "@/lib/folios/notificaciones";
import {
  ADMIN,
  crearEmpresa,
  detenerMongo,
  horaRD,
  iniciarMongo,
  limpiarColecciones,
} from "./helpers";

const MARZO_9 = horaRD("2026-03-09", "23:59");
const MARZO_10 = horaRD("2026-03-10", "00:00");
const MARZO_11 = horaRD("2026-03-11");

async function empresaConIguala({ ambiente } = {}) {
  const empresaId = await crearEmpresa({ ambiente });
  await configurarIguala({
    empresaId,
    cambios: { activa: true, monto: 5000, diaVencimiento: 5, periodoInicio: "2026-02" },
    admin: ADMIN,
    ahora: horaRD("2026-02-01"),
  });
  // Febrero pagado: el bloqueo de marzo empieza el 10 (vence el 5 + 5 días de gracia).
  await registrarPagoIguala({ empresaId, periodo: "2026-02", admin: ADMIN, ahora: horaRD("2026-02-03") });
  return empresaId;
}

const emitir = (userId, ahora) => reservarFolio({ userId, ncf: "E320000000001", ahora });

describe("iguala: aviso al administrador cuando un cliente queda bloqueado", () => {
  beforeAll(async () => {
    process.env.FOLIOS_ALERTAS_TO_EMAIL = "admin@giganet.test";
    await iniciarMongo();
  });
  afterAll(detenerMongo);
  beforeEach(async () => {
    correo.falla = false;
    correo.enviados = [];
    await limpiarColecciones();
  });

  it("avisa una sola vez aunque el cliente intente emitir varias veces", async () => {
    const empresaId = await empresaConIguala();

    expect((await emitir(empresaId, MARZO_9)).permitido).toBe(true);
    expect(correo.enviados).toHaveLength(0);

    for (const ahora of [MARZO_10, MARZO_10, MARZO_11]) {
      expect((await emitir(empresaId, ahora)).codigo).toBe("FOLIOS_IGUALA_PENDIENTE");
    }
    await evaluarBloqueosIguala({ ahora: MARZO_11 });

    expect(correo.enviados).toHaveLength(1);
    const [email] = correo.enviados;
    expect(email.to).toBe("admin@giganet.test");
    expect(email.subject).toMatch(/^Cliente bloqueado por impago: Empresa \d+ SRL$/);
    expect(email.textContent).toContain("fue bloqueado por impago");
    expect(email.textContent).toContain("10/03/2026");

    const avisos = await FolioIgualaAviso.find({ empresa: empresaId }).lean();
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ periodo: "2026-03", bloqueaDesde: "2026-03-10", emailIntentos: 1 });
    expect(await FolioAuditoria.countDocuments({ empresa: empresaId, accion: "IGUALA_BLOQUEADA" })).toBe(1);
  });

  it("el cron avisa aunque el cliente no haya intentado emitir", async () => {
    await empresaConIguala();
    const alDia = await empresaConIguala(); // otra empresa que sí paga marzo
    await registrarPagoIguala({ empresaId: alDia, periodo: "2026-03", admin: ADMIN, ahora: horaRD("2026-03-04") });

    expect(await evaluarBloqueosIguala({ ahora: MARZO_9 })).toMatchObject({ bloqueadas: 0, avisosNuevos: 0 });
    expect(await evaluarBloqueosIguala({ ahora: MARZO_10 })).toMatchObject({
      empresas: 2,
      bloqueadas: 1,
      avisosNuevos: 1,
      emailsEnviados: 1,
    });
    expect(await evaluarBloqueosIguala({ ahora: MARZO_11 })).toMatchObject({ bloqueadas: 1, avisosNuevos: 0 });
    expect(correo.enviados).toHaveLength(1);
  });

  it("no avisa a clientes en ambiente de pruebas", async () => {
    await empresaConIguala({ ambiente: "demo" });
    expect(await evaluarBloqueosIguala({ ahora: MARZO_11 })).toMatchObject({ empresas: 0, bloqueadas: 0 });
    expect(correo.enviados).toHaveLength(0);
  });

  it("si el correo falla, el bloqueo sigue y el cron lo reintenta", async () => {
    const empresaId = await empresaConIguala();
    correo.falla = true;
    expect((await emitir(empresaId, MARZO_10)).codigo).toBe("FOLIOS_IGUALA_PENDIENTE");
    let aviso = await FolioIgualaAviso.findOne({ empresa: empresaId }).lean();
    expect(aviso).toMatchObject({ emailEnviadoEn: null, emailError: "Brevo caído", emailIntentos: 1 });

    correo.falla = false;
    await evaluarBloqueosIguala({ ahora: MARZO_11 });
    aviso = await FolioIgualaAviso.findOne({ empresa: empresaId }).lean();
    expect(aviso.emailEnviadoEn).not.toBeNull();
    expect(correo.enviados).toHaveLength(1);
    expect(await FolioAuditoria.countDocuments({ empresa: empresaId, accion: "IGUALA_BLOQUEADA" })).toBe(1);
  });

  it("vuelve a avisar si, tras pagar, el cliente se bloquea por otro mes", async () => {
    const empresaId = await empresaConIguala();
    await emitir(empresaId, MARZO_10);
    await registrarPagoIguala({ empresaId, periodo: "2026-03", admin: ADMIN, ahora: MARZO_11 });
    expect((await emitir(empresaId, MARZO_11)).permitido).toBe(true);

    expect((await emitir(empresaId, horaRD("2026-04-10", "08:00"))).codigo).toBe("FOLIOS_IGUALA_PENDIENTE");
    expect(correo.enviados).toHaveLength(2);
    const periodos = (await FolioIgualaAviso.find({ empresa: empresaId }).sort({ periodo: 1 }).lean()).map(
      (a) => a.periodo,
    );
    expect(periodos).toEqual(["2026-03", "2026-04"]);
  });
});

describe("iguala: contenido del aviso", () => {
  it("nombra al cliente, los meses impagos y escapa el HTML", () => {
    const email = construirEmailIgualaBloqueada({
      empresa: { id: "abc", nombre: "Ferretería <Pérez>", rnc: "130476896" },
      pendientes: [
        { periodo: "2026-03", vencimiento: "2026-03-05", bloqueo: "2026-03-10", situacion: "BLOQUEA" },
        { periodo: "2026-04", vencimiento: "2026-04-05", bloqueo: "2026-04-10", situacion: "POR_VENCER" },
      ],
      bloqueaDesde: "2026-03-10",
      monto: 5000,
    });
    expect(email.subject).toBe("Cliente bloqueado por impago: Ferretería <Pérez>");
    expect(email.textContent).toContain(
      "El cliente Ferretería <Pérez> fue bloqueado por impago de la iguala. Desde el 10/03/2026",
    );
    expect(email.textContent).toContain("Meses sin pagar: 03/2026");
    expect(email.textContent).not.toContain("04/2026");
    expect(email.htmlContent).toContain("Ferretería &lt;Pérez&gt;");
    expect(email.htmlContent).not.toContain("<Pérez>");
  });
});
