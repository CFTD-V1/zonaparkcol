import { describe, expect, it } from "vitest";

import { LAUNCH_PRICE_COP, formatCop } from "@/lib/money";

describe("formatCop", () => {
  it("formatea el precio de lanzamiento por sede sin decimales ni espacio duro", () => {
    expect(LAUNCH_PRICE_COP).toBe(79_999);
    expect(formatCop(LAUNCH_PRICE_COP)).toBe("$79.999");
  });

  it("usa separadores de miles colombianos en montos enteros", () => {
    expect(formatCop(0)).toBe("$0");
    expect(formatCop(5_000)).toBe("$5.000");
    expect(formatCop(1_599_980)).toBe("$1.599.980");
  });

  it("mantiene el signo en montos negativos (ajustes y diferencias de arqueo)", () => {
    expect(formatCop(-5_000)).toBe("-$5.000");
  });

  it.each([12.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rechaza montos que no son enteros seguros en COP: %s",
    (amount) => {
      expect(() => formatCop(amount)).toThrow(RangeError);
    },
  );
});
