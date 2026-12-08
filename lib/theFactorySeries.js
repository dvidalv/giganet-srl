/**
 * Serie The Factory por tipo de e-CF. La primera secuencia de cada tipo usa la 0001;
 * cada rango nuevo del mismo tipo va en la siguiente (FC0001 → FC0002 …), porque
 * ActualizarSerie sobre una serie existente reemplaza su rango.
 * @see https://felwiki.thefactoryhka.com.do/doku.php?id=restapicrearseries
 */
export const TF_SERIE_BASE_BY_TIPO = {
  "31": "FE0001", // Crédito fiscal electrónico
  "32": "FC0001", // Factura de consumo electrónica
  "33": "ND0001", // Nota de débito electrónica
  "34": "NC0001", // Nota de crédito electrónica
  "41": "CE0001", // Compras electrónicas
  "43": "GM0001", // Gastos menores electrónico
  "44": "RE0001", // Regímenes especiales electrónico
  "45": "GE0001", // Gubernamental electrónico
};

export function baseSerieForTipo(tipoComprobante) {
  const tipo = String(tipoComprobante ?? "").trim();
  return TF_SERIE_BASE_BY_TIPO[tipo] || `AUT${tipo}001`;
}

/**
 * Siguiente serie libre del tipo.
 * @param {Array<{ serie?: string, tipoDocumento?: string, tipo_documento?: string, tipo_comprobante?: string }>} rows
 *   Series ya usadas (secuencias de Giganet y/o listado de The Factory).
 */
export function nextSerieForTipo(rows, tipoComprobante) {
  const tipo = String(tipoComprobante ?? "").trim();
  const base = baseSerieForTipo(tipo);
  const baseMatch = /^([A-Z]+)(\d+)$/.exec(base);
  const prefix = baseMatch ? baseMatch[1] : base;
  const width = baseMatch ? baseMatch[2].length : 4;
  const taken = new Set();
  let max = 0;
  for (const row of Array.isArray(rows) ? rows : []) {
    const name = String(row?.serie ?? row?.tf_serie ?? "").trim();
    if (!name) continue;
    taken.add(name);
    const td = String(
      row.tipoDocumento ?? row.tipo_documento ?? row.tipo_comprobante ?? "",
    ).trim();
    const m = /^([A-Z]+)(\d+)$/.exec(name);
    if (td === tipo && m && m[1] === prefix) max = Math.max(max, Number(m[2]));
  }
  if (max === 0 && !taken.has(base)) return base;
  let n = max + 1;
  let candidate = `${prefix}${String(n).padStart(width, "0")}`;
  while (taken.has(candidate)) {
    n += 1;
    candidate = `${prefix}${String(n).padStart(width, "0")}`;
  }
  return candidate;
}
