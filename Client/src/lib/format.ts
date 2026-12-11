const integer = new Intl.NumberFormat('az-AZ')
const date = new Intl.DateTimeFormat('az-AZ', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
export const numeric = (value: bigint | number) => integer.format(value)
export function dateTime(value: string) {
  const parts = Object.fromEntries(date.formatToParts(new Date(value)).map(({ type, value }) => [type, value]))
  return `${parts.day}.${parts.month}.${parts.year}, ${parts.hour}:${parts.minute}`
}

export function money(minor: bigint, currency = 'AZN') {
  const magnitude = minor < 0n ? -minor : minor
  return `${minor < 0n ? '−' : ''}${integer.format(magnitude / 100n)},${String(magnitude % 100n).padStart(2, '0')} ${currency}`
}
