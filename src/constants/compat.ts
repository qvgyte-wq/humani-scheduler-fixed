// Rôles Urgences (exclusifs entre eux le même jour)
export const EXCLUSIVE_URGENCES = new Set<string>([
  'G_HCMC','G_AV',
  'R_HCMC','R_AV',
  'T_HCMC',
]);

export function isUrgences(roleId: string): boolean {
  return EXCLUSIVE_URGENCES.has(roleId);
}

/**
 * Compatibilités "même jour"
 * - Deux postes Urgences (G/R/T) : jamais ensemble pour un même médecin
 * - OHB : compatible UNIQUEMENT avec R_AV et G_PIT (le même jour)
 * - PIT : compatible avec TOUT
 */
export function canCoexistSameDay(a: string, b: string): boolean {
  if (isUrgences(a) && isUrgences(b)) return false;

  if (a === 'G_OHB' || b === 'G_OHB') {
    const other = a === 'G_OHB' ? b : a;
    return other === 'R_AV' || other === 'G_PIT';
  }

  // PIT est compatible avec tout
  return true;
}
