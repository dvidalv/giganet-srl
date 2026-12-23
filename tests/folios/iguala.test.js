import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api-mail_brevo", () => ({ sendEmail: vi.fn().mockResolvedValue({ success: true }) }));

import FolioAuditoria from "@/app/models/folioAuditoria";
import {
  bloqueoPeriodo,
  estadoIguala,
  igualaEmpresa,
  primerPeriodoCobrable,
  sumarMeses,
  vencimientoPeriodo,
} from "@/lib/folios/iguala";
import {
  anularPagoIguala,
  configurarIguala,
  obtenerIgualaEmpresa,
  registrarPagoIguala,
} from "@/lib/folios/igualaService";
import {
  crearContrato,
  listarPanelFolios,
  obtenerResumenEmpresa,
  reservarFolio,
} from "@/lib/folios/foliosService";
import {
  ADMIN,
  crearEmpresa,
  crearEmpresaLegada,
  detenerMongo,
  horaRD,
  iniciarMongo,
  limpiarColecciones,
} from "./helpers";

const CONFIG = { activa: true, monto: 5000, diaVencimiento: 5, periodoInicio: "2026-01" };

describe("iguala: reglas de fechas", () => {
  it("suma meses cruzando años", () => {
    expect(sumarMeses("2026-12", 1)).toBe("2027-01");
    expect(sumarMeses("2026-01", -1)).toBe("2025-12");
    expect(sumarMeses("2026-03", 13)).toBe("2027-04");
  });

  it("limita el vencimiento al último día del mes", () => {
    expect(vencimientoPeriodo("2026-02", 31)).toBe("2026-02-28");
    expect(vencimientoPeriodo("2028-02", 30)).toBe("2028-02-29");
    expect(vencimientoPeriodo("2026-04", 31)).toBe("2026-04-30");
  });

  it("bloquea 5 días después del vencimiento", () => {
    expect(bloqueoPeriodo("2026-03", 5)).toBe("2026-03-10");
    expect(bloqueoPeriodo("2026-12", 30)).toBe("2027-01-04");
  });

  it("solo normaliza igualas activas y completas", () => {
    expect(igualaEmpresa({})).toBeNull();
    expect(igualaEmpresa({ folios: { iguala: { ...CONFIG, activa: false } } })).toBeNull();
    expect(igualaEmpresa({ folios: { iguala: { ...CONFIG, periodoInicio: null } } })).toBeNull();
    expect(igualaEmpresa({ folios: { iguala: CONFIG } })).toMatchObject({ diaVencimiento: 5 });
  });

  it("pasa de al día a vencido y a bloqueado según la fecha", () => {
    const pagados = ["2026-01", "2026-02"];
    expect(estadoIguala(CONFIG, pagados, "2026-03-05").estado).toBe("AL_DIA");
    expect(estadoIguala(CONFIG, pagados, "2026-03-06").estado).toBe("VENCIDO");
    expect(estadoIguala(CONFIG, pagados, "2026-03-09").estado).toBe("VENCIDO");
    const bloqueado = estadoIguala(CONFIG, pagados, "2026-03-10");
    expect(bloqueado.estado).toBe("BLOQUEADO");
    expect(bloqueado.bloqueaDesde).toBe("2026-03-10");
  });

  it("un mes antiguo impago bloquea aunque los recientes estén pagados", () => {
    const e = estadoIguala(CONFIG, ["2026-01", "2026-03", "2026-04"], "2026-04-20");
    expect(e.estado).toBe("BLOQUEADO");
    expect(e.pendientes.map((p) => p.periodo)).toEqual(["2026-02"]);
  });

  it("no exige meses anteriores al primer mes cobrado", () => {
    const e = estadoIguala({ ...CONFIG, periodoInicio: "2026-06" }, [], "2026-05-28");
    expect(e.estado).toBe("AL_DIA");
    expect(e.pendientes).toEqual([]);
    expect(e.proximoVencimiento).toEqual({ periodo: "2026-06", vencimiento: "2026-06-05", bloqueo: "2026-06-10" });
  });

  it("con todo pagado, el próximo vencimiento es el primer mes sin pago", () => {
    const e = estadoIguala(CONFIG, ["2026-01", "2026-02", "2026-03", "2026-04"], "2026-03-20");
    expect(e.estado).toBe("AL_DIA");
    expect(e.proximoVencimiento.periodo).toBe("2026-05");
  });

  it("NO_APLICA sin iguala", () => {
    expect(estadoIguala(null, [], "2026-03-20").estado).toBe("NO_APLICA");
  });
});

describe("iguala: servicio y emisión", () => {
  beforeAll(iniciarMongo);
  afterAll(detenerMongo);
  beforeEach(limpiarColecciones);

  const MARZO_10 = horaRD("2026-03-10", "00:00");
  const MARZO_9 = horaRD("2026-03-09", "23:59");

  async function empresaConIguala({ modalidad } = {}) {
    const empresaId = await crearEmpresa({ modalidad });
    await configurarIguala({
      empresaId,
      cambios: { activa: true, monto: "5,000", diaVencimiento: 5, periodoInicio: "2026-02" },
      admin: ADMIN,
      ahora: horaRD("2026-02-01"),
    });
    return empresaId;
  }

  it("bloquea a un cliente ILIMITADO con iguala impaga desde el día 10", async () => {
    const empresaId = await empresaConIguala();
    await registrarPagoIguala({ empresaId, periodo: "2026-02", admin: ADMIN, ahora: horaRD("2026-02-03") });

    const antes = await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora: MARZO_9 });
    expect(antes).toMatchObject({ permitido: true, omitido: true });

    const bloqueado = await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora: MARZO_10 });
    expect(bloqueado).toMatchObject({
      permitido: false,
      codigo: "FOLIOS_IGUALA_PENDIENTE",
      httpStatus: 403,
    });

    await registrarPagoIguala({
      empresaId,
      periodo: "2026-03",
      fechaPago: "2026-03-10",
      referencia: "TRF-123",
      admin: ADMIN,
      ahora: MARZO_10,
    });
    const desbloqueado = await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora: MARZO_10 });
    expect(desbloqueado.permitido).toBe(true);
  });

  it("bloquea a un cliente CONTROLADO con saldo antes de reservar folios", async () => {
    const empresaId = await empresaConIguala({ modalidad: "CONTROLADO" });
    await crearContrato({
      empresaId,
      cantidadContratada: 100,
      fechaInicio: "2026-01-15",
      fechaVencimiento: "2027-01-15",
      asignacionInicial: 100,
      admin: ADMIN,
      ahora: horaRD("2026-01-15"),
    });
    const r = await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora: horaRD("2026-02-12") });
    expect(r.codigo).toBe("FOLIOS_IGUALA_PENDIENTE");

    const resumen = await obtenerResumenEmpresa(empresaId, { ahora: horaRD("2026-02-12") });
    expect(resumen.contratoActual.reservados).toBe(0);
    expect(resumen.bloqueoEmision.codigo).toBe("FOLIOS_IGUALA_PENDIENTE");
    expect(resumen.iguala).toMatchObject({ activa: true, estado: "BLOQUEADO", bloqueaDesde: "2026-02-10" });
  });

  it("no bloquea en ambiente de pruebas ni a clientes sin iguala", async () => {
    const empresaId = await empresaConIguala();
    const demo = await reservarFolio({
      userId: empresaId,
      ncf: "E320000000001",
      ambienteKey: "demo",
      ahora: horaRD("2026-06-01"),
    });
    expect(demo).toMatchObject({ permitido: true, omitido: true });

    const legada = await crearEmpresaLegada();
    const r = await reservarFolio({ userId: legada, ncf: "E320000000001", ahora: horaRD("2026-06-01") });
    expect(r).toMatchObject({ permitido: true, omitido: true });
  });

  it("desactivar la iguala levanta el bloqueo y queda auditado", async () => {
    const empresaId = await empresaConIguala();
    const ahora = horaRD("2026-03-15");
    expect((await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora })).permitido).toBe(false);

    await configurarIguala({ empresaId, cambios: { activa: false }, motivo: "Pasa a pago completo", admin: ADMIN, ahora });
    expect((await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora })).permitido).toBe(true);

    const acciones = (await FolioAuditoria.find({ empresa: empresaId }).lean()).map((a) => a.accion);
    expect(acciones).toEqual(expect.arrayContaining(["IGUALA_ACTIVADA", "IGUALA_DESACTIVADA"]));
  });

  it("valida la configuración", async () => {
    const empresaId = await crearEmpresa();
    await expect(configurarIguala({ empresaId, cambios: { activa: true }, admin: ADMIN })).rejects.toThrow(
      /día de vencimiento/,
    );
    await expect(
      configurarIguala({ empresaId, cambios: { activa: true, diaVencimiento: 32, periodoInicio: "2026-01" }, admin: ADMIN }),
    ).rejects.toThrow(/entre 1 y 31/);
    await expect(
      configurarIguala({ empresaId, cambios: { activa: true, diaVencimiento: 5, periodoInicio: "2026-13" }, admin: ADMIN }),
    ).rejects.toThrow(/mes válido/);
  });

  it("no permite dos pagos del mismo mes, pero sí después de anular", async () => {
    const empresaId = await empresaConIguala();
    const ahora = horaRD("2026-02-20");
    const { pago, iguala } = await registrarPagoIguala({ empresaId, periodo: "2026-02", admin: ADMIN, ahora });
    expect(pago.monto).toBe(5000);
    expect(iguala.estado).toBe("AL_DIA");

    await expect(
      registrarPagoIguala({ empresaId, periodo: "2026-02", monto: 5000, admin: ADMIN, ahora }),
    ).rejects.toMatchObject({ status: 409 });

    await expect(anularPagoIguala({ empresaId, pagoId: pago.id, admin: ADMIN, ahora })).rejects.toThrow(/motivo/);
    const anulado = await anularPagoIguala({ empresaId, pagoId: pago.id, motivo: "Registrado por error", admin: ADMIN, ahora });
    expect(anulado.pago.estado).toBe("anulado");
    expect(anulado.iguala.estado).toBe("BLOQUEADO");

    await registrarPagoIguala({ empresaId, periodo: "2026-02", admin: ADMIN, ahora });
    const estado = await obtenerIgualaEmpresa(empresaId, { ahora });
    expect(estado.estado).toBe("AL_DIA");
    expect(estado.pagos.map((p) => p.estado)).toEqual(["registrado", "anulado"]);
  });

  it("guarda el banco solo en las transferencias", async () => {
    const empresaId = await empresaConIguala();
    const ahora = horaRD("2026-03-03");
    const transferencia = await registrarPagoIguala({
      empresaId, periodo: "2026-02", metodo: "Transferencia", banco: "Banreservas", admin: ADMIN, ahora,
    });
    expect(transferencia.iguala.pagos[0]).toMatchObject({ metodo: "Transferencia", banco: "Banreservas" });
    const efectivo = await registrarPagoIguala({
      empresaId, periodo: "2026-03", metodo: "Efectivo", banco: "Banreservas", admin: ADMIN, ahora,
    });
    expect(efectivo.pago).toMatchObject({ metodo: "Efectivo", banco: "" });
  });

  it("rechaza pagos fuera de rango", async () => {
    const empresaId = await empresaConIguala();
    const ahora = horaRD("2026-02-20");
    await expect(registrarPagoIguala({ empresaId, periodo: "2026-01", admin: ADMIN, ahora })).rejects.toThrow(
      /anterior al primer mes/,
    );
    await expect(
      registrarPagoIguala({ empresaId, periodo: "2026-02", fechaPago: "2026-02-21", admin: ADMIN, ahora }),
    ).rejects.toThrow(/futura/);
    const sinIguala = await crearEmpresa();
    await expect(registrarPagoIguala({ empresaId: sinIguala, periodo: "2026-02", admin: ADMIN, ahora })).rejects.toThrow(
      /no tiene iguala activa/,
    );
  });

  it("el panel global muestra y filtra el estado de iguala", async () => {
    const bloqueada = await empresaConIguala();
    const alDia = await empresaConIguala();
    await crearEmpresa();
    const ahora = horaRD("2026-02-12");
    await registrarPagoIguala({ empresaId: alDia, periodo: "2026-02", admin: ADMIN, ahora });

    const panel = await listarPanelFolios({ ahora });
    expect(panel.totales).toMatchObject({ conIguala: 2, igualaBloqueada: 1, igualaVencida: 0 });
    const filtrado = await listarPanelFolios({ iguala: "BLOQUEADO", ahora });
    expect(filtrado.items.map((f) => f.id)).toEqual([bloqueada]);
    expect(filtrado.items[0].iguala).toMatchObject({ estado: "BLOQUEADO", pendientes: 1 });
  });
});

describe("iguala: días de gracia por cliente", () => {
  beforeAll(iniciarMongo);
  afterAll(detenerMongo);
  beforeEach(limpiarColecciones);

  it("usa 5 días por defecto y respeta los configurados", () => {
    expect(igualaEmpresa({ folios: { iguala: CONFIG } }).diasGracia).toBe(5);
    const diez = { ...CONFIG, diasGracia: 10 };
    expect(igualaEmpresa({ folios: { iguala: diez } }).diasGracia).toBe(10);
    expect(bloqueoPeriodo("2026-03", 5, 10)).toBe("2026-03-15");
    expect(bloqueoPeriodo("2026-03", 5, 1)).toBe("2026-03-06");
    const cfg = igualaEmpresa({ folios: { iguala: diez } });
    expect(estadoIguala(cfg, ["2026-01", "2026-02"], "2026-03-14").estado).toBe("VENCIDO");
    expect(estadoIguala(cfg, ["2026-01", "2026-02"], "2026-03-15").estado).toBe("BLOQUEADO");
  });

  it("aplica los días de gracia de cada cliente al emitir", async () => {
    const ahora = horaRD("2026-02-12");
    const config = { activa: true, diaVencimiento: 5, periodoInicio: "2026-02" };
    const estricta = await crearEmpresa();
    const flexible = await crearEmpresa();
    await configurarIguala({ empresaId: estricta, cambios: { ...config, diasGracia: 2 }, admin: ADMIN, ahora });
    await configurarIguala({ empresaId: flexible, cambios: { ...config, diasGracia: 15 }, admin: ADMIN, ahora });

    expect((await reservarFolio({ userId: estricta, ncf: "E320000000001", ahora })).codigo).toBe(
      "FOLIOS_IGUALA_PENDIENTE",
    );
    expect((await reservarFolio({ userId: flexible, ncf: "E320000000001", ahora })).permitido).toBe(true);

    const estado = await obtenerIgualaEmpresa(flexible, { ahora });
    expect(estado).toMatchObject({ diasGracia: 15, estado: "VENCIDO" });
    expect(estado.pendientes[0].bloqueo).toBe("2026-02-20");
  });

  it("valida el rango y vuelve al valor por defecto si se deja vacío", async () => {
    const empresaId = await crearEmpresa();
    const base = { activa: true, diaVencimiento: 5, periodoInicio: "2026-02" };
    await expect(configurarIguala({ empresaId, cambios: { ...base, diasGracia: 0 }, admin: ADMIN })).rejects.toThrow(
      /entre 1 y 60/,
    );
    await expect(configurarIguala({ empresaId, cambios: { ...base, diasGracia: 61 }, admin: ADMIN })).rejects.toThrow(
      /entre 1 y 60/,
    );
    const r = await configurarIguala({ empresaId, cambios: { ...base, diasGracia: 8 }, admin: ADMIN });
    expect(r.configuracion.diasGracia).toBe(8);
    const vacio = await configurarIguala({ empresaId, cambios: { diasGracia: "" }, admin: ADMIN });
    expect(vacio.configuracion.diasGracia).toBe(5);
  });
});

describe("iguala: primer mes cobrado al activar", () => {
  beforeAll(iniciarMongo);
  afterAll(detenerMongo);
  beforeEach(limpiarColecciones);

  it("salta al mes siguiente si el vencimiento de este mes ya pasó", () => {
    expect(primerPeriodoCobrable(18, "2026-12-20")).toBe("2027-01");
    expect(primerPeriodoCobrable(18, "2026-12-18")).toBe("2026-12");
    expect(primerPeriodoCobrable(25, "2026-12-20")).toBe("2026-12");
    expect(primerPeriodoCobrable(31, "2026-02-28")).toBe("2026-02");
  });

  it("al activar sin primer mes, el próximo vencimiento es el del mes siguiente", async () => {
    const empresaId = await crearEmpresa();
    const ahora = horaRD("2026-12-20");
    const r = await configurarIguala({
      empresaId,
      cambios: { activa: true, diaVencimiento: 18, diasGracia: 5 },
      admin: ADMIN,
      ahora,
    });
    expect(r.configuracion.periodoInicio).toBe("2027-01");
    expect(r.estado).toBe("AL_DIA");
    expect(r.proximoVencimiento).toEqual({ periodo: "2027-01", vencimiento: "2027-01-18", bloqueo: "2027-01-23" });
    expect((await reservarFolio({ userId: empresaId, ncf: "E320000000001", ahora })).permitido).toBe(true);
  });
});
