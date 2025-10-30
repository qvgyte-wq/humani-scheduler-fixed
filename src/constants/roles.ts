// src/constants/roles.ts

// ⚠️ Liste officielle des rôles affichés (sans Chimay, sans sous-rôles jour/nuit)
export const DISPLAY_ROLE_IDS = [
  'G_HCMC',
  'G_AV',
  'R_HCMC',
  'R_AV',
  'T_HCMC',
  'G_OHB',
  'G_PIT',
] as const

export type RoleId = typeof DISPLAY_ROLE_IDS[number]

// Certaines parties du code utilisent aussi ROLE_IDS
export const ROLE_IDS: RoleId[] = [...DISPLAY_ROLE_IDS]

// IDs techniques (non affichés) pour le split WE — NE PAS AJOUTER À DISPLAY_ROLE_IDS
export const SPLIT_SUB: Record<string, { day: string; night: string } | undefined> = {
  // Garde Vésale & Garde Marie Curie : demi-guardes possibles le weekend
  G_HCMC: { day: 'G_HCMC_WE_J', night: 'G_HCMC_WE_N' },
  G_AV:   { day: 'G_AV_WE_J',   night: 'G_AV_WE_N'   },
}

// Petite utilité locale pour éviter un import croisé
function isWeekend(d: Date) {
  const dow = d.getDay()
  return dow === 0 || dow === 6
}
function isWeekday(d: Date) {
  return !isWeekend(d)
}

/**
 * ROLES
 * - labelFull : nom complet lisible (utilisé en Admin/Surveillance)
 * - abbr      : abréviation standard (G HCMC, R AV, …)
 * - label     : full + abbr (utile si besoin)
 * - type      : 'GARDE' | 'RENFORT' | 'TARDIF' | 'APPEL'
 * - site      : HCMC | AV | OHB | PIT
 * - weekendSplit : true si demi-guardes activables le WE
 * - slots(date) : nombre de postes pour ce rôle à cette date
 */
export const ROLES: Record<RoleId, {
  labelFull: string
  abbr: string
  label: string
  type: 'GARDE' | 'RENFORT' | 'TARDIF' | 'APPEL'
  site: 'HCMC' | 'AV' | 'OHB' | 'PIT'
  weekendSplit?: boolean
  slots: (date: Date) => number
}> = {
  // Garde de 24h — 2 postes HCMC, 1 poste AV — tous les jours
  G_HCMC: {
    labelFull: 'Garde Marie Curie',
    abbr: 'G HCMC',
    label: 'Garde Marie Curie (G HCMC)',
    type: 'GARDE',
    site: 'HCMC',
    weekendSplit: true, // demi-guardes le WE (Jour/Nuit)
    slots: (_d) => 2,
  },
  G_AV: {
    labelFull: 'Garde Vésale',
    abbr: 'G AV',
    label: 'Garde Vésale (G AV)',
    type: 'GARDE',
    site: 'AV',
    weekendSplit: true, // demi-guardes le WE (Jour/Nuit)
    slots: (_d) => 1,
  },

  // Renfort uniquement le WE pour HCMC/AV (1 poste), aucun renfort en semaine sur ces sites
  R_HCMC: {
    labelFull: 'Renfort Marie Curie',
    abbr: 'R HCMC',
    label: 'Renfort Marie Curie (R HCMC)',
    type: 'RENFORT',
    site: 'HCMC',
    slots: (d) => (isWeekend(d) ? 1 : 0),
  },
  R_AV: {
    labelFull: 'Renfort Vésale',
    abbr: 'R AV',
    label: 'Renfort Vésale (R AV)',
    type: 'RENFORT',
    site: 'AV',
    slots: (d) => (isWeekend(d) ? 1 : 0),
  },

  // Tardif HCMC en semaine uniquement (1 poste)
  T_HCMC: {
    labelFull: 'Tardif Marie Curie',
    abbr: 'T HCMC',
    label: 'Tardif Marie Curie (T HCMC)',
    type: 'TARDIF',
    site: 'HCMC',
    slots: (d) => (isWeekday(d) ? 1 : 0),
  },

  // Gardes appelables — tous les jours (1 poste)
  G_OHB: {
    labelFull: 'Garde OHB (appelable)',
    abbr: 'G OHB',
    label: 'Garde OHB (G OHB)',
    type: 'APPEL',
    site: 'OHB',
    slots: (_d) => 1,
  },
  G_PIT: {
    labelFull: 'Garde PIT (appelable)',
    abbr: 'G PIT',
    label: 'Garde PIT (G PIT)',
    type: 'APPEL',
    site: 'PIT',
    slots: (_d) => 1,
  },
}
