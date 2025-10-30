
import { isWeekend } from './date'
export function getShiftHours(roleId: string, date: Date){
  const weekend = isWeekend(date)
  if (['G_HCMC','G_AV','G_C'].includes(roleId)) return weekend ? 24 : 14
  if (roleId === 'T_HCMC') return weekend ? 0 : 10
  if (['R_HCMC','R_AV'].includes(roleId)) return weekend ? 10 : 0
  if (roleId === 'R_C') return 10
  return 0
}
