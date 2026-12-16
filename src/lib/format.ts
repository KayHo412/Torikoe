const nf = new Intl.NumberFormat('fi-FI')
export const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '—' : nf.format(Math.round(n)))
export const fmt1 = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(n)
export const pct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(Math.round(n))} %`
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${nf.format(Math.abs(Math.round(n)))}`

export function formatDate(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Helsinki' })
}

export const addMinutes = (ts: string, mins: number) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(ts.trim())
  if (!match) return `T+${mins}m`
  const t = Number(match[1]) * 60 + Number(match[2]) + mins
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

export const isCorridor = (a: { mapSlot: string }) => a.mapSlot !== 'ambient'

export const SEVERITY_RANK = { high: 0, medium: 1, info: 2 } as const

// 8-colour corridor palette, assigned in API order so new CSV corridors get distinct lines.
export const PALETTE = ['#1f5a43', '#2f6f9f', '#b07a2a', '#7a5c8e', '#c2573f', '#3f8f8a', '#5f6f6a', '#8a9a3c']
export const corridorColors = (areas: Array<{ id: string; mapSlot: string }>) =>
  Object.fromEntries(areas.filter(isCorridor).map((a, i) => [a.id, PALETTE[i % PALETTE.length]]))
