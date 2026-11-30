/**
 * Las respuestas que Giganet devuelve al cliente nunca deben mencionar a The Factory:
 * todo error o mensaje se atribuye a Giganet SRL.
 * No toca identificadores internos (CREDENCIALES_THEFACTORY_*, theFactoryAmbiente)
 * ni dominios (thefactoryhka.com.do), que el código compara literalmente.
 */
const MARCA_FACTORY = /(?<![\w.])The\s*Factory(?:\s*HKA)?(?!\w|\.\w)/gi;

export const NOMBRE_EMISOR_CLIENTE = "Giganet SRL";

/** @param {unknown} texto */
export function textoSinMarcaFactory(texto) {
  if (typeof texto !== "string") return texto;
  return texto
    .replace(MARCA_FACTORY, NOMBRE_EMISOR_CLIENTE)
    .replace(/\bde\s+factory\b/gi, `de ${NOMBRE_EMISOR_CLIENTE}`);
}

/** @param {unknown} valor */
export function datosSinMarcaFactory(valor) {
  if (typeof valor === "string") return textoSinMarcaFactory(valor);
  if (Array.isArray(valor)) return valor.map(datosSinMarcaFactory);
  if (valor && typeof valor === "object" && !(valor instanceof Date)) {
    const out = {};
    for (const [clave, hijo] of Object.entries(valor)) {
      out[clave] = datosSinMarcaFactory(hijo);
    }
    return out;
  }
  return valor;
}

/** @param {{ status: number, data: unknown } | null | undefined} resultado */
export function respuestaClienteSinMarcaFactory(resultado) {
  if (!resultado || typeof resultado !== "object") return resultado;
  return { ...resultado, data: datosSinMarcaFactory(resultado.data) };
}
