/** Actual weight/spacing preferences, not a promise to control OS rasterisation. */
export function textReadability(value: unknown, bold = false) {
  const comfortable = value === 'legible'
  return { mode: comfortable ? 'legible' as const : 'balanced' as const,
    weight: bold ? 700 : comfortable ? 500 : 400,
    letterSpacing: comfortable ? '0.01em' : 'normal',
    rendering: comfortable ? 'optimizeLegibility' as const : 'auto' as const }
}
