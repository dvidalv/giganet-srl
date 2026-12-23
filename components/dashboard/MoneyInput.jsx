"use client";

import { formatMoneyInput, parseMoneyInput, posicionCursorMonto } from "@/lib/moneda";

/**
 * Monto con separador de miles y hasta 2 decimales ("5,000.50").
 * Entrega a `onValueChange` el valor crudo, sin comas ("5000.50").
 */
export default function MoneyInput({ value, onValueChange, ...props }) {
  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={formatMoneyInput(value)}
      onChange={(e) => {
        const input = e.target;
        const crudo = parseMoneyInput(input.value);
        const antes = parseMoneyInput(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
        onValueChange(crudo);
        requestAnimationFrame(() => {
          if (document.activeElement !== input) return;
          const pos = posicionCursorMonto(input.value, antes);
          input.setSelectionRange(pos, pos);
        });
      }}
    />
  );
}
