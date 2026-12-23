/** Texto escrito o pegado -> valor crudo sin comas y con hasta 2 decimales: "RD$ 5,000.505" -> "5000.50". */
export function parseMoneyInput(texto) {
  const limpio = String(texto ?? "").replace(/[^\d.]/g, "");
  const punto = limpio.indexOf(".");
  const enteros = (punto === -1 ? limpio : limpio.slice(0, punto)).replace(/^0+(?=\d)/, "");
  if (punto === -1) return enteros;
  return `${enteros}.${limpio.slice(punto + 1).replace(/\./g, "").slice(0, 2)}`;
}

/** Valor crudo -> lo que se ve en el campo: "5000.5" -> "5,000.5" (conserva el punto a medio escribir). */
export function formatMoneyInput(valor) {
  const [enteros, decimales] = parseMoneyInput(valor).split(".");
  const conMiles = enteros.replace(/\B(?=(\d{3})+$)/g, ",");
  return decimales === undefined ? conMiles : `${conMiles}.${decimales}`;
}

/** Posición del cursor después de los primeros `n` dígitos o punto decimal, sin contar las comas. */
export function posicionCursorMonto(texto, n) {
  if (n <= 0) return 0;
  let vistos = 0;
  for (let i = 0; i < texto.length; i += 1) {
    if (texto[i] !== ",") vistos += 1;
    if (vistos === n) return i + 1;
  }
  return texto.length;
}
