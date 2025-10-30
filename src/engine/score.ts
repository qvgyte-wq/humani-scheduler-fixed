// src/engine/score.ts
// Scoring pur pour une (date, rôle, médecin)

export type ScoreCfg = {
  weightWant: number;
  weightIfNeeded: number;
  weekendBonus: number;
  windowDays: number;
  antiBlockPenaltyPer: number;
};

export type ScoreCtx = {
  isWeekend: boolean;
  desiderata: 'WANT' | 'IFNEEDED' | 'UNAVAILABLE' | 'VACATION' | undefined;
  // progression du médecin
  roleCountSoFar: number;          // nb déjà attribués pour ce rôle
  roleMinTarget: number;           // quota période demandé (>= min admin)
  totalAssignedSoFar: number;      // tous rôles confondus
  globalMeanAssigned: number;      // moyenne globale (équité)
  daysSinceLastHeavy: number | null; // jours depuis dernière garde/renfort/tardif (null si jamais)
  wantsPitPaired?: boolean;        // petit bonus PIT si docteur veut associer à une garde le même jour
  pairedWithGuardToday?: boolean;  // vrai si le même jour on lui met déjà une garde site
};

export function scoreCandidate(cfg: ScoreCfg, ctx: ScoreCtx): number {
  let s = 0;

  if (ctx.desiderata === 'WANT') s += cfg.weightWant;
  else if (ctx.desiderata === 'IFNEEDED' || ctx.desiderata == null) s += cfg.weightIfNeeded;

  if (ctx.isWeekend) s += cfg.weekendBonus;

  // Bonus de rattrapage vers le quota période (plus on est éloigné, plus c’est gros)
  const manque = Math.max(0, ctx.roleMinTarget - ctx.roleCountSoFar);
  if (manque > 0) s += manque * 6; // intensité raisonnable

  // Bonus d’équité globale (favorise ceux qui ont moins reçu)
  const diff = Math.max(0, ctx.globalMeanAssigned - ctx.totalAssignedSoFar);
  s += diff * 3;

  // Anti-bloc (pénalité si trop rapproché des dernières grosses gardes)
  if (ctx.daysSinceLastHeavy != null) {
    const d = ctx.daysSinceLastHeavy;
    if (d < cfg.windowDays) {
      s -= (cfg.windowDays - d) * cfg.antiBlockPenaltyPer;
    }
  }

  // Petit bonus de pairage PIT↔garde si demandé (optionnel)
  if (ctx.wantsPitPaired && ctx.pairedWithGuardToday) s += 8;

  return s;
}
