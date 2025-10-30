// src/engine/compat.ts
import { isWeekend, addDays, fmtDateISO } from "../utils/date";
import { ROLES } from "../constants/roles";

/** Rôles pilotés par l’algo (mêmes clés que tes colonnes admin) */
export const ALGO_ROLE_IDS = [
  "G_HCMC", // capacité 2 (gérée dans planner)
  "G_AV",
  "R_HCMC",
  "R_AV",
  "T_HCMC",
  "G_OHB",
  "G_PIT",
] as const;
export type AlgoRole = typeof ALGO_ROLE_IDS[number];

type Ctx = {
  dates: Date[];
  mrSettings: Record<string, any>;
  gridsByMR: Record<string, any>;
};

/** Règles calendaires “rôle actif ce jour” */
export function roleEnabledByCalendar(role: AlgoRole, d: Date): boolean {
  const we = isWeekend(d);
  if (role === "R_HCMC" || role === "R_AV") {
    return we; // Renfort uniquement WE
  }
  if (role === "T_HCMC") {
    return !we; // Tardif uniquement semaine
  }
  return true; // Garde site + OHB/PIT tous jours
}

/** Compatibilités de cohabitation le MÊME JOUR (entre rôles) */
function conflictsSameDay(a: AlgoRole, b: AlgoRole): boolean {
  // Garde site incompatible avec (presque) tout, sauf PIT le même jour
  const isGardeSite = (r: AlgoRole) => r === "G_HCMC" || r === "G_AV";
  if (isGardeSite(a) || isGardeSite(b)) {
    const other = isGardeSite(a) ? b : a;
    return other !== "G_PIT"; // seul PIT est compatible le même jour
  }
  // Renfort AV/HCMC incompatibles avec Tardif le même jour
  if ((a === "R_AV" || a === "R_HCMC") && b === "T_HCMC") return true;
  if ((b === "R_AV" || b === "R_HCMC") && a === "T_HCMC") return true;

  // OHB:
  // - compatible avec R_AV (WE) et R_C (supprimé du produit), incompatible avec R_HCMC.
  if (a === "G_OHB" && b === "R_HCMC") return true;
  if (b === "G_OHB" && a === "R_HCMC") return true;

  // Tardif incompatible OHB (consigne)
  if ((a === "T_HCMC" && b === "G_OHB") || (b === "T_HCMC" && a === "G_OHB"))
    return true;

  // PIT compatible avec tout le reste (déjà géré plus haut pour garde site)
  return false;
}

/** Repos le lendemain d’une garde sur site, avec exceptions PIT/OHB selon flags */
function violatesNextDayRest(mr: any, role: AlgoRole, d: Date, assignedToday: AlgoRole[]): boolean {
  // si aujourd’hui il a une garde site → demain repos strict, sauf PIT/OHB selon flags
  const hadGardeSite = assignedToday.some(r => r === "G_HCMC" || r === "G_AV");
  if (!hadGardeSite) return false;

  // Demain : par défaut rien, sauf si flag autorise
  if (role === "G_PIT") return !mr?.allowPITafterGuard ? true : false;
  if (role === "G_OHB") return !mr?.allowOHBafterGuard ? true : false;

  // Toute autre activité interdite le lendemain
  return true;
}

/** Cellule interdite par désidérata (UNAVAILABLE/CHIMAY) */
function cellForbidden(gridsByMR: any, doctor: string, dateISO: string, role: AlgoRole): boolean {
  const row = gridsByMR?.[doctor]?.[dateISO] || {};
  const st = row[role];
  if (st === "UNAVAILABLE") return true;
  if (st === "VACATION") {
    // “Chimay” : tout interdit SAUF PIT
    return role !== "G_PIT";
  }
  return false;
}

/** MR actif sur ce rôle ? */
function roleActiveForMR(mr: any, role: AlgoRole): boolean {
  const set = new Set([...(mr?.rolesDefault || []), ...(mr?.rolesOverride || [])]);
  return set.has(role);
}

/** Plafond hebdo (on vérifie en amont dans planner le cumul hebdo) : compat.ne s’en occupe pas ici */

/** Vérification globale et **dure** – à appeler AVANT tout placement */
export function canAssignHard(ctx: Ctx, date: Date, role: AlgoRole, doctor: string, dayAssignmentsForDoctor: AlgoRole[]): boolean {
  const dateISO = fmtDateISO(date);
  const mr = ctx.mrSettings[doctor];

  // Rôle actif côté médecin
  if (!roleActiveForMR(mr, role)) return false;

  // Rôle autorisé par calendrier (WE vs semaine)
  if (!roleEnabledByCalendar(role, date)) return false;

  // Cellule interdite par désidérata
  if (cellForbidden(ctx.gridsByMR, doctor, dateISO, role)) return false;

  // Conflits avec ce qu’il a déjà le MÊME JOUR
  for (const r of dayAssignmentsForDoctor) {
    if (conflictsSameDay(role, r)) return false;
  }

  // Repos le lendemain d’une garde site (contrainte “lendemain” checkée au moment où on place “demain”)
  // Ici on vérifie “demain” en considérant ce que la personne a AUJOURD’HUI :
  if (violatesNextDayRest(mr, role, date, dayAssignmentsForDoctor)) return false;

  return true;
}
