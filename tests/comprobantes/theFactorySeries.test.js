import { describe, it, expect } from "vitest";
import { baseSerieForTipo, nextSerieForTipo } from "@/lib/theFactorySeries";

describe("nextSerieForTipo", () => {
  it("usa la 0001 del mapeo cuando el tipo no tiene series", () => {
    expect(nextSerieForTipo([], "32")).toBe("FC0001");
    expect(nextSerieForTipo([], "31")).toBe("FE0001");
    expect(nextSerieForTipo([], "41")).toBe("CE0001");
    expect(baseSerieForTipo("99")).toBe("AUT99001");
  });

  it("asigna la siguiente serie del tipo a un rango nuevo", () => {
    const giganet = [
      { tipo_comprobante: "32", tf_serie: "FC0001" },
      { tipo_comprobante: "32", tf_serie: "FC0002" },
      { tipo_comprobante: "31", tf_serie: "FE0001" },
    ];
    expect(nextSerieForTipo(giganet, "32")).toBe("FC0003");
    expect(nextSerieForTipo(giganet, "31")).toBe("FE0002");
  });

  it("acepta el listado de The Factory", () => {
    const tf = [{ serie: "FC0001", tipoDocumento: "32" }];
    expect(nextSerieForTipo(tf, "32")).toBe("FC0002");
  });

  it("ignora secuencias sin serie asignada", () => {
    expect(nextSerieForTipo([{ tipo_comprobante: "32", tf_serie: "" }], "32")).toBe("FC0001");
  });
});
