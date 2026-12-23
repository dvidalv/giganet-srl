import { describe, expect, it } from "vitest";
import { formatMoneyInput, parseMoneyInput, posicionCursorMonto } from "@/lib/moneda";

describe("campo de monto", () => {
  it.each([
    ["", ""],
    ["999", "999"],
    ["5000", "5,000"],
    ["1234567.5", "1,234,567.5"],
    ["5000.", "5,000."],
    ["5000.00", "5,000.00"],
    ["0.50", "0.50"],
  ])("muestra %s como %s", (crudo, visto) => {
    expect(formatMoneyInput(crudo)).toBe(visto);
    expect(parseMoneyInput(visto)).toBe(crudo);
  });

  it("limpia lo pegado y limita a 2 decimales", () => {
    expect(parseMoneyInput("RD$ 5,000.509")).toBe("5000.50");
    expect(parseMoneyInput("007")).toBe("7");
    expect(parseMoneyInput("1.2.3")).toBe("1.23");
  });

  it("ubica el cursor sin contar las comas", () => {
    expect(posicionCursorMonto("5,000", 0)).toBe(0);
    expect(posicionCursorMonto("5,000", 1)).toBe(1);
    expect(posicionCursorMonto("5,000", 2)).toBe(3);
    expect(posicionCursorMonto("5,000", 4)).toBe(5);
  });
});
