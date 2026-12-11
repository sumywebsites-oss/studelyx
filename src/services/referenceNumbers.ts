export const numberBases = [2, 8, 10, 16] as const
export type NumberBase = typeof numberBases[number]
export type NumberConversion = { ok: true; input: string; value: bigint; values: Record<NumberBase, string>; terms: { digit: number; power: number; value: string }[] }
  | { ok: false; error: 'empty' | 'length' | 'digit' | 'base' }

/** Whole non-negative integers only. BigInt keeps all digits, including >2^53. */
export function convertReferenceNumber(raw: string, base: number): NumberConversion {
  if (!numberBases.includes(base as NumberBase)) return { ok: false, error: 'base' }
  const input = raw.trim().toUpperCase()
  if (!input) return { ok: false, error: 'empty' }
  if (input.length > 64) return { ok: false, error: 'length' }
  if (!/^[0-9A-F]+$/.test(input)) return { ok: false, error: 'digit' }
  const digits = [...input].map(char => '0123456789ABCDEF'.indexOf(char))
  if (digits.some(digit => digit >= base)) return { ok: false, error: 'digit' }
  const value = digits.reduce((total, digit) => total * BigInt(base) + BigInt(digit), 0n)
  const values = Object.fromEntries(numberBases.map(radix => [radix, value.toString(radix).toUpperCase()])) as Record<NumberBase, string>
  const terms = digits.map((digit, index) => ({ digit, power: digits.length - index - 1, value: (BigInt(digit) * BigInt(base) ** BigInt(digits.length - index - 1)).toString() }))
  return { ok: true, input, value, values, terms }
}
