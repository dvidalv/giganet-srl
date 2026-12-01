/**
 * Textos de ayuda cuando TheFactory/DGII solo devuelve un código corto
 * y el detalle (p. ej. postulación) aparece en el portal pero no en el JSON.
 */

export const MENSAJE_EN_PROCESO_DGII =
  "e-CF en proceso, a la espera de respuesta de la DGII";

const CODIGO_AVISO_SECUENCIA = "7777";

/**
 * Sin "rechazó": normalizarEstadoFactura trata como rechazo cualquier
 * observación que diga "RECHAZ", y el 7777 no lo es por sí solo.
 * @type {Record<string, string>}
 */
const MENSAJES_OBS_POR_CODIGO = {
  [CODIGO_AVISO_SECUENCIA]:
    "Secuencia reutilizable: el RNC emisor no tiene postulación activa o el rango e-NCF no es válido en este ambiente; revise postulación y secuencia antes de pedir otro número.",
};

/**
 * The Factory código 99 / "SIN RESPUESTA DGII": la DGII aún no contesta.
 * @param {Record<string, unknown> | null | undefined} datosEstatus
 */
export function esSinRespuestaDgii(datosEstatus) {
  if (!datosEstatus || typeof datosEstatus !== "object") return false;
  if (Number(datosEstatus.codigo) === 99) return true;
  const texto = `${datosEstatus.estado ?? ""} ${datosEstatus.mensaje ?? ""}`;
  return /sin respuesta/i.test(texto);
}

/**
 * Código 99 con el aviso 7777: The Factory adjunta "secuencia reutilizable"
 * mientras la DGII no responde; no es un rechazo.
 * @param {Record<string, unknown> | null | undefined} datosEstatus
 */
export function esEnProcesoConAvisoSecuencia(datosEstatus) {
  if (!esSinRespuestaDgii(datosEstatus)) return false;
  const obs = datosEstatus.observaciones;
  return (
    Array.isArray(obs) &&
    obs.some((row) => String(row?.codigo ?? "").trim() === CODIGO_AVISO_SECUENCIA)
  );
}

/**
 * @param {unknown} codigo
 * @param {unknown} mensajeApi
 * @returns {string}
 */
export function mensajeObservacionEcfUi(codigo, mensajeApi) {
  const cod = String(codigo ?? "").trim();
  const msg = String(mensajeApi ?? "").trim();
  const interpretado = MENSAJES_OBS_POR_CODIGO[cod];
  if (!interpretado) return msg;
  if (/postulaci/i.test(msg)) return msg;
  return interpretado;
}

/**
 * Enriquece `observaciones` dentro de un bloque de estatus TheFactory/DGII.
 * @param {Record<string, unknown> | null | undefined} datosEstatus
 * @returns {Record<string, unknown> | null | undefined}
 */
export function enriquecerDatosEstatusObservaciones(datosEstatus) {
  if (!datosEstatus || typeof datosEstatus !== "object") return datosEstatus;
  const obs = datosEstatus.observaciones;
  if (!Array.isArray(obs) || obs.length === 0) return datosEstatus;
  const enProceso = esSinRespuestaDgii(datosEstatus);

  return {
    ...datosEstatus,
    observaciones: obs.map((row) => {
      if (!row || typeof row !== "object") return row;
      const o = /** @type {Record<string, unknown>} */ (row);
      if (enProceso && String(o.codigo ?? "").trim() === CODIGO_AVISO_SECUENCIA) {
        return { ...o, mensaje: MENSAJE_EN_PROCESO_DGII };
      }
      return {
        ...o,
        mensaje: mensajeObservacionEcfUi(o.codigo, o.mensaje),
      };
    }),
  };
}
