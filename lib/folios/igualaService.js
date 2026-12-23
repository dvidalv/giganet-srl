import mongoose from "mongoose";
import User from "@/app/models/user";
import FolioIgualaPago from "@/app/models/folioIgualaPago";
import FolioIgualaAviso from "@/app/models/folioIgualaAviso";
import FolioAuditoria from "@/app/models/folioAuditoria";
import { asegurarConexionFolios } from "./conexion";
import { registrarAuditoria } from "./auditoria";
import { FoliosError } from "./errores";
import { enviarEmailIgualaBloqueada } from "./notificaciones";
import { esDiaValido, hoyRD } from "./fechasRD";
import {
  DIAS_GRACIA_IGUALA,
  DIAS_GRACIA_MAX,
  DIAS_GRACIA_MIN,
  IGUALA_DIA_MAX,
  IGUALA_DIA_MIN,
  METODO_TRANSFERENCIA,
  avisoIguala,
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
  "IGUALA_BLOQUEADA",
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
    banco: p.banco || "",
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
  if (estado.estado !== "BLOQUEADO") return null;
  await avisarBloqueoIguala(userId, config, estado);
  return "FOLIOS_IGUALA_PENDIENTE";
}

/**
 * Igual que `motivoBloqueoIguala`, cargando la empresa por id. El ambiente demo nunca se bloquea.
 */
export async function motivoBloqueoIgualaPorUsuario(userId, { ahora = new Date() } = {}) {
  const user = await obtenerEmpresa(userId);
  if (user.empresa?.theFactoryAmbiente === "demo") return null;
  return motivoBloqueoIguala(userId, user.empresa, hoyRD(ahora));
}

/** Aviso de iguala para el sistema del cliente (ver `avisoIguala`), o null. */
export async function obtenerAvisoIguala(userId, { ahora = new Date() } = {}) {
  const user = await obtenerEmpresa(userId);
  if (user.empresa?.theFactoryAmbiente === "demo") return null;
  const config = igualaEmpresa(user.empresa);
  if (!config) return null;
  return avisoIguala(config, await periodosPagados(userId), hoyRD(ahora));
}

// ---------------------------------------------------------------------------
// Aviso al administrador
// ---------------------------------------------------------------------------

export const EMAIL_AVISO_IGUALA_MAX_INTENTOS = 5;

function mensajeError(err) {
  return String(err?.error || err?.message || err || "Error desconocido").slice(0, 500);
}

/**
 * Envía el email de un aviso una sola vez: lo marca como enviado antes de llamar a Brevo
 * (evita duplicados en paralelo) y revierte la marca si falla. Nunca lanza.
 */
async function enviarAvisoIguala(avisoId, { userId, config, estado }) {
  const reclamado = await FolioIgualaAviso.findOneAndUpdate(
    { _id: avisoId, emailEnviadoEn: null, emailIntentos: { $lt: EMAIL_AVISO_IGUALA_MAX_INTENTOS } },
    { $set: { emailEnviadoEn: new Date(), emailError: "" }, $inc: { emailIntentos: 1 } },
    { returnDocument: "after" },
  ).lean();
  if (!reclamado) return false;
  try {
    const user = await User.findById(userId).select(SELECT_IGUALA).lean();
    await enviarEmailIgualaBloqueada({
      empresa: {
        id: String(userId),
        nombre: user?.empresa?.razonSocial || user?.empresa?.nombre || "Sin nombre",
        rnc: user?.empresa?.rnc || "",
      },
      pendientes: estado.pendientes,
      bloqueaDesde: estado.bloqueaDesde,
      monto: config.monto,
    });
    return true;
  } catch (err) {
    console.error("[folios] No se pudo enviar el aviso de iguala bloqueada:", mensajeError(err));
    await FolioIgualaAviso.updateOne(
      { _id: avisoId },
      { $set: { emailEnviadoEn: null, emailError: mensajeError(err) } },
    ).catch(() => {});
    return false;
  }
}

/**
 * Avisa al administrador (email y auditoría) de que la empresa está bloqueada por iguala impaga.
 * Un solo aviso por período impago: si ya se avisó, no hace nada; si el email falló, lo reintenta.
 * Nunca lanza: un fallo aquí no debe cambiar la respuesta de emisión.
 * @returns {Promise<{ creado: boolean, enviado: boolean }>}
 */
export async function avisarBloqueoIguala(userId, config, estado) {
  const sinCambios = { creado: false, enviado: false };
  const periodo = estado?.pendientes?.find((p) => p.situacion === "BLOQUEA")?.periodo;
  if (!periodo) return sinCambios;
  try {
    const r = await FolioIgualaAviso.findOneAndUpdate(
      { empresa: userId, periodo },
      {
        $setOnInsert: {
          bloqueaDesde: estado.bloqueaDesde || "",
          mensaje: `Bloqueado por impago de la iguala de ${periodo}`,
        },
      },
      { upsert: true, returnDocument: "after", includeResultMetadata: true },
    );
    const aviso = r?.value;
    if (!aviso) return sinCambios;
    const creado = !r.lastErrorObject?.updatedExisting;
    if (creado) {
      await registrarAuditoria({
        accion: "IGUALA_BLOQUEADA",
        empresa: userId,
        despues: {
          periodo,
          bloqueaDesde: estado.bloqueaDesde,
          mesesImpagos: estado.pendientes
            .filter((p) => p.situacion !== "POR_VENCER")
            .map((p) => p.periodo),
        },
        motivo: "Emisión bloqueada por iguala impaga",
      });
    }
    if (aviso.emailEnviadoEn || aviso.emailIntentos >= EMAIL_AVISO_IGUALA_MAX_INTENTOS) {
      return { creado, enviado: false };
    }
    return { creado, enviado: await enviarAvisoIguala(aviso._id, { userId, config, estado }) };
  } catch (err) {
    if (err?.code !== 11000) {
      console.error("[folios] No se pudo registrar el aviso de iguala bloqueada:", mensajeError(err));
    }
    return sinCambios;
  }
}

/**
 * Cron diario: avisa de las empresas que quedaron bloqueadas por iguala impaga aunque todavía
 * no hayan intentado emitir, y reintenta los emails que fallaron. Idempotente.
 */
export async function evaluarBloqueosIguala({ ahora = new Date() } = {}) {
  await asegurarConexionFolios();
  const hoy = hoyRD(ahora);
  const usuarios = await User.find({
    "empresa.folios.iguala.activa": true,
    "empresa.theFactoryAmbiente": { $ne: "demo" },
  })
    .select(SELECT_IGUALA)
    .lean();
  const stats = { empresas: usuarios.length, bloqueadas: 0, avisosNuevos: 0, emailsEnviados: 0 };
  for (const user of usuarios) {
    const config = igualaEmpresa(user.empresa);
    if (!config) continue;
    const estado = estadoIguala(config, await periodosPagados(user._id), hoy);
    if (estado.estado !== "BLOQUEADO") continue;
    stats.bloqueadas += 1;
    const r = await avisarBloqueoIguala(user._id, config, estado);
    if (r.creado) stats.avisosNuevos += 1;
    if (r.enviado) stats.emailsEnviados += 1;
  }
  return stats;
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
  banco = "",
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

  const metodoPago = String(metodo || "").trim().slice(0, 60);

  let pago;
  try {
    pago = await FolioIgualaPago.create({
      empresa: empresaId,
      periodo,
      monto: importe,
      fechaPago: dia,
      metodo: metodoPago,
      banco: metodoPago === METODO_TRANSFERENCIA ? String(banco || "").trim().slice(0, 60) : "",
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

