// Integer helpers for money maths. Money is whole paise, weights are whole milligrams,
// percentages are basis points (1% = 100). No floating point anywhere.

/** a × b ÷ c, rounded half away from zero (₹0.50 goes up). Works for very large values. */
export function mulDivRound(a: number, b: number, c: number): number {
  for (const n of [a, b, c]) {
    if (!Number.isSafeInteger(n)) throw new RangeError(`Not a whole number: ${n}`);
  }
  if (c === 0) throw new RangeError("Division by zero");
  const zero = BigInt(0);
  const two = BigInt(2);
  const num = BigInt(a) * BigInt(b);
  const den = BigInt(c);
  const neg = num < zero !== den < zero;
  const absNum = num < zero ? -num : num;
  const absDen = den < zero ? -den : den;
  const q = (absNum * two + absDen) / (absDen * two);
  const result = Number(neg ? -q : q);
  if (!Number.isSafeInteger(result)) throw new RangeError("Amount is too large");
  return result;
}

export function assertNonNegativeInt(n: number, label: string): void {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(`${label} must be a whole number of 0 or more`);
}
