import { describe, expect, it } from "vitest";

import { formatMoneyInput, parseMoney } from "@/lib/money";

describe("parseMoney", () => {
  it.each([
    ["80", 80],
    ["80,5", 80.5],
    ["1.234,56", 1234.56],
    ["1234,56", 1234.56],
    ["1234.56", 1234.56],
    ["R$ 1.234,56", 1234.56],
    ["1.234", 1234],
    ["12.345.678,90", 12345678.9],
    [" 2,999 ", 3],
  ])("%s → %s", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  it.each(["", "abc", "1,2,3", "R$", "12a"])("rejeita %j", (input) => {
    expect(parseMoney(input)).toBeNull();
  });
});

describe("formatMoneyInput", () => {
  it("usa o padrão brasileiro", () => {
    expect(formatMoneyInput(1234.5)).toBe("1.234,50");
  });
});
