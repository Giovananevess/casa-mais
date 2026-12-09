/**
 * Converte o que a pessoa digita num campo de valor para número.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 80" e "80".
 * Retorna `null` quando não é um valor válido.
 */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[R$\s]/g, "").trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  if (lastComma > -1) {
    // Formato brasileiro: pontos são milhar, vírgula é decimal.
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (
    lastDot > -1 &&
    cleaned.length - lastDot - 1 === 3 &&
    /^\d{1,3}(\.\d{3})+$/.test(cleaned)
  ) {
    // "1.234" sem vírgula: ponto como separador de milhar.
    normalized = cleaned.replace(/\./g, "");
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;

  const value = Math.round(Number(normalized) * 100) / 100;
  return Number.isFinite(value) ? value : null;
}

/** Formata um número para exibir num campo de edição ("1234,5" → "1.234,50"). */
export function formatMoneyInput(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
