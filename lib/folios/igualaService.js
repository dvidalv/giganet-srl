import mongoose from "mongoose";
import User from "@/app/models/user";
import FolioIgualaPago from "@/app/models/folioIgualaPago";
import FolioAuditoria from "@/app/models/folioAuditoria";
import { asegurarConexionFolios } from "./conexion";
import { registrarAuditoria } from "./auditoria";
import { FoliosError } from "./errores";
import { esDiaValido, hoyRD } from "./fechasRD";
import {
  DIAS_GRACIA_IGUALA,
  DIAS_GRACIA_MAX,
  DIAS_GRACIA_MIN,
  IGUALA_DIA_MAX,
  IGUALA_DIA_MIN,
  diasGraciaValidos,
  esPeriodoValido,
  estadoIguala,
  primerPeriodoCobrable,
  igualaEmpresa,
} from "./iguala";

const SELECT_IGUALA =
  "empresa.nombre empresa.razonSocial empresa.rnc empresa.theFactoryAmbiente empresa.folios";
const ACCIONES_IGUALA = [
  "IGUALA_CONFIGURADA",
  "IGUALA_ACTIVADA",
  "IGUALA_DESACTIVADA",
  "IGUALA_PAGO_REGISTRADO",
  "IGUALA_PAGO_ANULADO",
];

function exigirId(id) {
  if (!mongoose.isValidObjectId(id)) throw new FoliosError("Identificador inválido", 400);
}

function valorOpcional(valor) {
  return valor !== undefined && valor !== null && valor !== "";
}

function parseMonto(valor, campo) {
  const n = typeof valor === "string" ? Number(valor.replace(/,/g, "").trim()) : Number(valor);
  if (!Number.isFinite(n) || n < 0) {
    throw new FoliosError(`${campo} debe ser un número mayor o igual a 0`);
  }
  return Math.round(n * 100) / 100;
}

function parseDiaVencimiento(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < IGUALA_DIA_MIN || n > IGUALA_DIA_MAX) {
    throw new FoliosError(
      `El día de vencimiento debe ser un entero entre ${IGUALA_DIA_MIN} y ${IGUALA_DIA_MAX}`,
    );
  }
  return n;
}

function parseDiasGracia(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < DIAS_GRACIA_MIN || n > DIAS_GRACIA_MAX) {
    throw new FoliosError(
      `Los días de gracia deben ser un entero entre ${DIAS_GRACIA_MIN} y ${DIAS_GRACIA_MAX}`,
    );
  }
  return n;
}

function validarPeriodo(valor, campo) {
  if (!esPeriodoValido(valor)) throw new FoliosError(`${campo} no es un mes válido (AAAA-MM)`);
  return valor;
}

async function obtenerEmpresa(empresaId) {
  exigirId(empresaId);
  await asegurarConexionFolios();
  const user = await User.findById(empresaId).select(SELECT_IGUALA).lean();
  if (!user) throw new FoliosError("Empresa no encontrada", 404);
  return user;
}

async function periodosPagados(empresaId) {
  const pagos = await FolioIgualaPago.find({ empresa: empresaId, estado: "registrado" })
    .select("periodo")
    .lean();
  return pagos.map((p) => p.periodo);
}

function configGuardada(empresa) {
  const i = empresa?.folios?.iguala || {};
  return {
    activa: !!i.activa,
    monto: typeof i.monto === "number" ? i.monto : null,
    diaVencimiento: typeof i.diaVencimiento === "number" ? i.diaVencimiento : null,
    diasGracia: diasGraciaValidos(i.diasGracia),
    periodoInicio: i.periodoInicio || null,
    actualizadoEn: i.actualizadoEn ?? null,
  };
}

function serializarPago(p) {
  return {
    id: String(p._id),
    periodo: p.periodo,
    monto: p.monto,
    fechaPago: p.fechaPago,
    metodo: p.metodo || "",
    referencia: p.referencia || "",
    observaciones: p.observaciones || "",
    estado: p.estado,
    motivoAnulacion: p.motivoAnulacion || "",
    anuladoEn: p.anuladoEn ?? null,
    adminEmail: p.adminEmail || "",
    createdAt: p.createdAt ?? null,
  };
}

// ---------------------------------------------------------------------------
// Emisión
// ---------------------------------------------------------------------------

/**
 * Motivo de bloqueo de emisión por iguala impaga, o null si puede emitir.
 * `empresa` es el subdocumento `user.empresa` ya cargado (con `folios`).
 */
export async function motivoBloqueoIguala(userId, empresa, hoy) {
  const config = igualaEmpresa(empresa);
  if (!config) return null;
  await asegurarConexionFolios();
  const estado = estadoIguala(config, await periodosPagados(userId), hoy);
  return estado.estado === "BLOQUEADO" ? "FOLIOS_IGUALA_PENDIENTE" : null;
}

// ---------------------------------------------------------------------------
// Consulta
// ---------------------------------------------------------------------------

/** Configuración, estado y pagos de iguala de una empresa (panel de administración). */
export async function obtenerIgualaEmpresa(empresaId, { ahora = new Date(), limitePagos = 36 } = {}) {
  const user = await obtenerEmpresa(empresaId);
  const hoy = hoyRD(ahora);
  const [pagos, auditoria] = await Promise.all([
    FolioIgualaPago.find({ empresa: empresaId })
      .sort({ periodo: -1, createdAt: -1 })
      .limit(limitePagos)
      .lean(),
    FolioAuditoria.find({ empresa: empresaId, accion: { $in: ACCIONES_IGUALA } })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
  ]);
  const config = igualaEmpresa(user.empresa);
  const pagados = config ? await periodosPagados(empresaId) : [];
  return {
    empresa: {
      id: String(user._id),
      nombre: user.empresa?.razonSocial || user.empresa?.nombre || "",
      rnc: user.empresa?.rnc || "",
      ambiente: user.empresa?.theFactoryAmbiente === "demo" ? "demo" : "production",
    },
    hoy,
    diasGracia: configGuardada(user.empresa).diasGracia,
    diasGraciaDefecto: DIAS_GRACIA_IGUALA,
    configuracion: configGuardada(user.empresa),
    ...estadoIguala(config, pagados, hoy),
    pagos: pagos.map(serializarPago),
    auditoria: auditoria.map((a) => ({
      id: String(a._id),
      accion: a.accion,
      adminEmail: a.adminEmail || "",
      antes: a.antes ?? null,
      despues: a.despues ?? null,
      motivo: a.motivo || "",
      createdAt: a.createdAt ?? null,
    })),
  };
}

/**
 * Estado de iguala de varias empresas a la vez (panel global).
 * @returns {Promise<Map<string, { estado: string, pendientes: number }>>}
 */
export async function estadosIgualaEmpresas(usuarios, hoy) {
  const conIguala = usuarios
    .map((u) => ({ id: String(u._id), config: igualaEmpresa(u.empresa) }))
    .filter((u) => u.config);
  const resultado = new Map();
  if (!conIguala.length) return resultado;
  const pagos = await FolioIgualaPago.find({
    empresa: { $in: conIguala.map((u) => u.id) },
    estado: "registrado",
  })
    .select("empresa periodo")
    .lean();
  const pagadosPor = new Map();
  for (const p of pagos) {
    const k = String(p.empresa);
    if (!pagadosPor.has(k)) pagadosPor.set(k, []);
    pagadosPor.get(k).push(p.periodo);
  }
  for (const { id, config } of conIguala) {
    const e = estadoIguala(config, pagadosPor.get(id) ?? [], hoy);
    resultado.set(id, {
      estado: e.estado,
      pendientes: e.pendientes.filter((p) => p.situacion !== "POR_VENCER").length,
      bloqueaDesde: e.bloqueaDesde,
    });
  }
  return resultado;
}

// ---------------------------------------------------------------------------
// Administración
// ---------------------------------------------------------------------------

/**
 * Activa, desactiva o cambia la iguala de una empresa.
 * Para activarla se requiere `diaVencimiento` (el monto es informativo). Si no se indica
 * `periodoInicio`, se cobra desde el primer mes cuyo pago todavía no venció.
 */
export async function configurarIguala({ empresaId, cambios = {}, admin, motivo = "", ahora = new Date() }) {
  const user = await obtenerEmpresa(empresaId);
  const actual = configGuardada(user.empresa);
  const nuevo = { ...actual };

  if (cambios.activa !== undefined) nuevo.activa = cambios.activa === true || cambios.activa === "true";
  if (cambios.monto !== undefined) {
    nuevo.monto = valorOpcional(cambios.monto) ? parseMonto(cambios.monto, "El monto de la iguala") : null;
  }
  if (cambios.diaVencimiento !== undefined) {
    nuevo.diaVencimiento = parseDiaVencimiento(cambios.diaVencimiento);
  }
  if (cambios.diasGracia !== undefined) {
    nuevo.diasGracia = valorOpcional(cambios.diasGracia)
      ? parseDiasGracia(cambios.diasGracia)
      : DIAS_GRACIA_IGUALA;
  }
  if (cambios.periodoInicio !== undefined) {
    nuevo.periodoInicio = validarPeriodo(cambios.periodoInicio, "El primer mes cobrado");
  }

  if (nuevo.activa) {
    if (nuevo.diaVencimiento === null) throw new FoliosError("Indique el día de vencimiento del pago");
    if (!nuevo.periodoInicio) {
      nuevo.periodoInicio = primerPeriodoCobrable(nuevo.diaVencimiento, hoyRD(ahora));
    }
  }

  const campos = ["activa", "monto", "diaVencimiento", "diasGracia", "periodoInicio"];
  const cambiados = campos.filter((k) => nuevo[k] !== actual[k]);
  if (!cambiados.length) throw new FoliosError("No hay cambios para guardar");

  const set = {
    "empresa.folios.iguala.actualizadoEn": ahora,
    "empresa.folios.iguala.actualizadoPor": admin?.id ?? null,
  };
  for (const k of campos) set[`empresa.folios.iguala.${k}`] = nuevo[k];
  await User.findByIdAndUpdate(empresaId, { $set: set }, { runValidators: true });

  let accion = "IGUALA_CONFIGURADA";
  if (nuevo.activa !== actual.activa) accion = nuevo.activa ? "IGUALA_ACTIVADA" : "IGUALA_DESACTIVADA";
  await registrarAuditoria({
    accion,
    empresa: empresaId,
    admin,
    antes: Object.fromEntries(cambiados.map((k) => [k, actual[k]])),
    despues: Object.fromEntries(cambiados.map((k) => [k, nuevo[k]])),
    motivo,
  });
  return obtenerIgualaEmpresa(empresaId, { ahora });
}

/** Registra el pago de un mes de iguala. Un mes solo puede tener un pago vigente. */
export async function registrarPagoIguala({
  empresaId,
  periodo,
  monto,
  fechaPago,
  metodo = "",
  referencia = "",
  observaciones = "",
  admin,
  ahora = new Date(),
}) {
  const user = await obtenerEmpresa(empresaId);
  const config = configGuardada(user.empresa);
  if (!config.activa) {
    throw new FoliosError("La empresa no tiene iguala activa");
  }
  validarPeriodo(periodo, "El mes pagado");
  const hoy = hoyRD(ahora);
  if (config.periodoInicio && periodo < config.periodoInicio) {
    throw new FoliosError("El mes pagado es anterior al primer mes cobrado de la iguala");
  }
  const dia = valorOpcional(fechaPago) ? fechaPago : hoy;
  if (!esDiaValido(dia)) throw new FoliosError("La fecha de pago no es una fecha válida (AAAA-MM-DD)");
  if (dia > hoy) throw new FoliosError("La fecha de pago no puede ser futura");
  const importe = valorOpcional(monto)
    ? parseMonto(monto, "El monto pagado")
    : config.monto;
  if (importe === null) throw new FoliosError("Indique el monto pagado");

  let pago;
  try {
    pago = await FolioIgualaPago.create({
      empresa: empresaId,
      periodo,
      monto: importe,
      fechaPago: dia,
      metodo: String(metodo || "").trim().slice(0, 60),
      referencia: String(referencia || "").trim().slice(0, 120),
      observaciones: String(observaciones || "").trim().slice(0, 500),
      admin: admin?.id ?? null,
      adminEmail: admin?.email ?? "",
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new FoliosError(`Ya hay un pago registrado para ${periodo}`, 409);
    }
    throw err;
  }

  await registrarAuditoria({
    accion: "IGUALA_PAGO_REGISTRADO",
    empresa: empresaId,
    admin,
    despues: { periodo, monto: importe, fechaPago: dia, referencia: pago.referencia },
    motivo: pago.observaciones,
  });
  return {
    pago: serializarPago(pago.toObject()),
    iguala: await obtenerIgualaEmpresa(empresaId, { ahora }),
  };
}

/** Anula un pago registrado por error; el mes vuelve a quedar sin pago. */
export async function anularPagoIguala({ empresaId, pagoId, motivo, admin, ahora = new Date() }) {
  exigirId(pagoId);
  await obtenerEmpresa(empresaId);
  const motivoLimpio = String(motivo || "").trim();
  if (!motivoLimpio) throw new FoliosError("Indique el motivo de la anulación");

  const pago = await FolioIgualaPago.findOneAndUpdate(
    { _id: pagoId, empresa: empresaId, estado: "registrado" },
    {
      $set: {
        estado: "anulado",
        motivoAnulacion: motivoLimpio.slice(0, 500),
        anuladoEn: ahora,
        anuladoPor: admin?.id ?? null,
      },
    },
    { returnDocument: "after" },
  ).lean();
  if (!pago) throw new FoliosError("Pago no encontrado o ya anulado", 404);

  await registrarAuditoria({
    accion: "IGUALA_PAGO_ANULADO",
    empresa: empresaId,
    admin,
    antes: { periodo: pago.periodo, monto: pago.monto, fechaPago: pago.fechaPago },
    motivo: motivoLimpio,
  });
  return {
    pago: serializarPago(pago),
    iguala: await obtenerIgualaEmpresa(empresaId, { ahora }),
  };
}

