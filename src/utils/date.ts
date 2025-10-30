
export const isWeekend = (d: Date) => {
  const wd = d.getDay()
  return wd === 6 || wd === 0
}
export const addDays = (date: Date, days: number) => {
  const d = new Date(date); d.setDate(d.getDate()+days); return d
}
export const fmtDateISO = (d: Date) => d.toISOString().slice(0,10)
export const fmtDateFR = (d: Date) => {
  const dd = String(d.getDate()).padStart(2,'0')
  const mm = String(d.getMonth()+1).padStart(2,'0')
  const yyyy = d.getFullYear()
  return `${dd}-${mm}-${yyyy}`
}
export const classNames = (...xs: Array<string|false|undefined>) => xs.filter(Boolean).join(' ')
