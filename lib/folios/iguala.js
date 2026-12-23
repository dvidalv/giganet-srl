import { diasEntre, sumarDias } from "./fechasRD";

/**
 * Iguala: pago mensual fijo que algunos clientes hacen a Giganet. Es independiente de la
 * modalidad de folios (ILIMITADO/CONTROLADO): un cliente con iguala que no tiene registrado el
 * pago de un mes queda bloqueado para emitir desde `diasGracia` días después del vencimiento de
 * ese mes (ej.: vence el 05 con 5 días de gracia, se bloquea desde las 00:00 del 10, hora RD).
 * Los días de gracia se configuran por cliente; sin valor guardado se usa DIAS_GRACIA_IGUALA.
 *
 * Los períodos son meses "YYYY-MM". Cada período vence el `diaVencimiento` de ese mismo mes
 * (si el mes tiene menos días, el último día del mes). Se exigen todos los períodos desde
 * `periodoInicio` (el primer mes cobrado) hasta el mes en curso.
 */

export const DIAS_GRACIA_IGUALA = 5;
/** Con 1 día de gracia, un mes sin pago bloquea desde el día siguiente a su vencimiento. */
export const DIAS_GRACIA_MIN = 1;
export const DIAS_GRACIA_MAX = 60;
export const IGUALA_DIA_MIN = 1;
export const IGUALA_DIA_MAX = 31;

/** Días antes del vencimiento desde los que se avisa al cliente en su punto de venta. */
export const DIAS_AVISO_PREVIO_IGUALA = 5;

export const METODO_TRANSFERENCIA = "Transferencia";
export const METODOS_PAGO_IGUALA = [METODO_TRANSFERENCIA, "Depósito", "Efectivo", "Cheque", "Tarjeta", "Otro"];

/** Los 5 bancos principales del país, más "Otro" para transferencias desde cualquier otro. */
export const BANCOS_IGUALA = [
  "Banreservas",
  "Banco Popular",
  "Banco BHD",
  "Scotiabank",
  "Banco Santa Cruz",
  "Otro",
];

const PERIODO_REGEX = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function esPeriodoValido(valor) {
  return PERIODO_REGEX.test(String(valor ?? ""));
}

/** "2026-12-20" -> "2026-12" */
export function periodoDeDia(dia) {
  return String(dia).slice(0, 7);
}

/** Período `n` meses después de `periodo` (antes si `n` es negativo). */
export function sumarMeses(periodo, n) {
  const [, y, m] = PERIODO_REGEX.exec(periodo).map(Number);
  const total = y * 12 + (m - 1) + n;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  return `${anio}-${String(mes).padStart(2, "0")}`;
}

function diasDelMes(periodo) {
  const [, y, m] = PERIODO_REGEX.exec(periodo).map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Día en que vence el pago del período (el día configurado, limitado al último día del mes). */
export function vencimientoPeriodo(periodo, diaVencimiento) {
  const dia = Math.min(diaVencimiento, diasDelMes(periodo));
  return `${periodo}-${String(dia).padStart(2, "0")}`;
}

/** Primer día en que la empresa queda bloqueada si el período sigue sin pago. */
export function bloqueoPeriodo(periodo, diaVencimiento, diasGracia = DIAS_GRACIA_IGUALA) {
  return sumarDias(vencimientoPeriodo(periodo, diaVencimiento), diasGracia);
}

/**
 * Primer mes que conviene cobrar al activar la iguala hoy: el mes en curso si su pago todavía no
 * vence; si ya venció (ej.: hoy 20, vence el 18), el mes siguiente.
 */
export function primerPeriodoCobrable(diaVencimiento, hoy) {
  const actual = periodoDeDia(hoy);
  return vencimientoPeriodo(actual, diaVencimiento) >= hoy ? actual : sumarMeses(actual, 1);
}

/** Días de gracia guardados si son válidos; si no, el valor por defecto. */
export function diasGraciaValidos(valor) {
  return Number.isInteger(valor) && valor >= DIAS_GRACIA_MIN && valor <= DIAS_GRACIA_MAX
    ? valor
    : DIAS_GRACIA_IGUALA;
}

/** Configuración de iguala normalizada de la empresa, o null si no tiene iguala activa. */
export function igualaEmpresa(empresa) {
  const i = empresa?.folios?.iguala;
  if (!i?.activa) return null;
  if (!esPeriodoValido(i.periodoInicio)) return null;
  const dia = Number(i.diaVencimiento);
  if (!Number.isInteger(dia) || dia < IGUALA_DIA_MIN || dia > IGUALA_DIA_MAX) return null;
  return {
    activa: true,
    monto: typeof i.monto === "number" ? i.monto : null,
    diaVencimiento: dia,
    diasGracia: diasGraciaValidos(i.diasGracia),
    periodoInicio: i.periodoInicio,
  };
}

/** Períodos exigibles hasta hoy: desde `periodoInicio` hasta el mes en curso (inclusive). */
export function periodosExigibles(config, hoy) {
  const fin = periodoDeDia(hoy);
  const periodos = [];
  for (let p = config.periodoInicio; p <= fin; p = sumarMeses(p, 1)) {
    periodos.push(p);
  }
  return periodos;
}

/**
 * Estado de la iguala hoy.
 * - NO_APLICA: la empresa no tiene iguala activa.
 * - AL_DIA: ningún período vencido sin pago (el del mes en curso puede estar por vencer).
 * - VENCIDO: hay un período vencido sin pago, todavía dentro de los días de gracia.
 * - BLOQUEADO: hay un período sin pago con los días de gracia agotados; no puede emitir.
 * @param {ReturnType<typeof igualaEmpresa>} config
 * @param {Iterable<string>} periodosPagados
 * @param {string} hoy YYYY-MM-DD (RD)
 */
export function estadoIguala(config, periodosPagados, hoy) {
  if (!config) {
    return { estado: "NO_APLICA", pendientes: [], proximoVencimiento: null, bloqueaDesde: null };
  }
  const pagados = new Set(periodosPagados);
  const pendientes = periodosExigibles(config, hoy)
    .filter((p) => !pagados.has(p))
    .map((periodo) => {
      const vencimiento = vencimientoPeriodo(periodo, config.diaVencimiento);
      const bloqueo = bloqueoPeriodo(periodo, config.diaVencimiento, config.diasGracia);
      let situacion = "POR_VENCER";
      if (hoy >= bloqueo) situacion = "BLOQUEA";
      else if (hoy > vencimiento) situacion = "VENCIDO";
      return {
        periodo,
        vencimiento,
        bloqueo,
        situacion,
        diasParaBloqueo: diasEntre(hoy, bloqueo),
      };
    });

  let estado = "AL_DIA";
  if (pendientes.some((p) => p.situacion === "BLOQUEA")) estado = "BLOQUEADO";
  else if (pendientes.some((p) => p.situacion === "VENCIDO")) estado = "VENCIDO";

  // Próximo pago a vencer: el primer período sin pago, o el mes siguiente si todo está pagado.
  let proximo = pendientes[0]?.periodo ?? null;
  if (!proximo) {
    proximo = sumarMeses(periodoDeDia(hoy), 1);
    if (proximo < config.periodoInicio) proximo = config.periodoInicio;
    while (pagados.has(proximo)) proximo = sumarMeses(proximo, 1);
  }
  const conBloqueo = pendientes.filter((p) => p.situacion !== "POR_VENCER");
  return {
    estado,
    pendientes,
    proximoVencimiento: {
      periodo: proximo,
      vencimiento: vencimientoPeriodo(proximo, config.diaVencimiento),
      bloqueo: bloqueoPeriodo(proximo, config.diaVencimiento, config.diasGracia),
    },
    // Fecha desde la que se bloquea (o se bloqueó) por el período impago más antiguo vencido.
    bloqueaDesde: conBloqueo[0]?.bloqueo ?? null,
  };
}

/**
 * Aviso de iguala para mostrar al cliente en su sistema, o null si no hay nada que avisar.
 * Se refiere siempre al mes impago más antiguo (el que primero bloquea).
 * - POR_VENCER: faltan `DIAS_AVISO_PREVIO_IGUALA` días o menos para el vencimiento (0 = vence hoy).
 * - VENCIDO: venció y corren los días de gracia; `bloqueo` es el primer día sin emisión.
 * - BLOQUEADO: la emisión ya está suspendida.
 * No incluye el monto: lo ve cualquier usuario del punto de venta.
 */
export function avisoIguala(config, periodosPagados, hoy) {
  const { estado, proximoVencimiento } = estadoIguala(config, periodosPagados, hoy);
  if (!proximoVencimiento) return null;
  const { periodo, vencimiento, bloqueo } = proximoVencimiento;
  const diasParaVencer = diasEntre(hoy, vencimiento);
  if (estado === "AL_DIA" && diasParaVencer > DIAS_AVISO_PREVIO_IGUALA) return null;
  return {
    estado: estado === "AL_DIA" ? "POR_VENCER" : estado,
    periodo,
    vencimiento,
    bloqueo,
    diasParaVencer,
    diasParaBloqueo: diasEntre(hoy, bloqueo),
  };
}
