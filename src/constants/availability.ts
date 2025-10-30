import { isWeekend } from '../utils/date'

// Renvoie true si le rôle est autorisé ce jour-là
export function isRoleEnabledOnDate(date: Date, roleId: string): boolean {
  const weekend = isWeekend(date)

  // Renfort AV/HCMC uniquement le week-end
  if (roleId === 'R_AV' || roleId === 'R_HCMC') return weekend

  // Tardif uniquement en semaine
  if (roleId === 'T_HCMC') return !weekend

  // Le reste (G_HCMC, G_AV, G_OHB, G_PIT, …) : toujours autorisé
  return true
}
