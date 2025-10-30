// src/engine/planner.ts
import { fmtDateISO } from "../utils/date";
import { ALGO_ROLE_IDS } from "./compat";
import { scoreCandidate, ScoreCfg } from "./score";

// ----- Types internes -----
type Grids = Record<string, Record<string, Record<string, string>>>; // mr -> dateISO -> roleId -> state
type MrSettings = Record<string, any>;

type Assign = Record<string, Record<string, string>>; // dateISO -> role -> "Nom" ou "Nom A & Nom B"

type AdminCfg = ScoreCfg & {
  includeDrafts: boolean;
  fridayBonus?: number;   // non utilisés mais on les tolère
  weekdayBonus?: number;
  seed?: number;
};

// ----- Utils -----
function isWeekend(d: Date) {
  const day = d.getDay(); // 0=dim, 6=sam
  return day === 0 || day === 6;
}
function addDays(d: Date, n: number) {
  const x = new Date(d); x.setDate(x.getDate() + n); return x;
}
function weekKey(d: Date) {
  const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (tmp.getUTCDay() + 6) % 7;
  tmp.setUTCDate(tmp.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((tmp.getTime() - firstThursday.getTime()) / 86400000 - 3) / 7);
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// PRNG xorshift simple pour tie-breaks reproductibles
function xorshift(seed: number) {
  let x = seed || 1;
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return ((x >>> 0) % 100000) / 100000;
  }
}

// ----- Mapping caps hebdo par rôle -----
function weeklyCapKeyForRole(role: string): keyof any | null {
  if (role === 'G_HCMC' || role === 'G_AV') return 'gardesMax';
  if (role === 'R_HCMC') return 'renfortH';
  if (role === 'R_AV') return 'renfortAV';
  if (role === 'T_HCMC') return 'tardifMax';
  return null; // G_OHB / G_PIT pas de cap hebdo
}

// rôles “lourds” (impact repos/anti-bloc)
function isHeavyRole(role: string) {
  return role === 'G_HCMC' || role === 'G_AV' || role === 'R_HCMC' || role === 'R_AV' || role === 'T_HCMC';
}

// compat strictes par calendrier (R* seulement WE, T* seulement semaine)
function roleAllowedThatDay(role: string, d: Date) {
  if (role === 'R_HCMC' || role === 'R_AV') return isWeekend(d); // renfort uniquement WE
  if (role === 'T_HCMC') return !isWeekend(d);                   // tardif uniquement semaine
  return true; // gardes site, OHB, PIT tout le temps
}

// nombre de postes par rôle/jour
function slotsWantedForRole(role: string): number {
  if (role === 'G_HCMC') return 2; // 2 médecins à HCMC
  return 1;
}

// ----- État d’avancement accumulé pendant l’assign -----
type LiveCounters = {
  perDoctorTotal: Record<string, number>;
  perDoctorRole: Record<string, Record<string, number>>;
  perDoctorWeek: Record<string, Record<string, number>>;
  lastHeavyByDoctor: Record<string, Date | null>;
};

function blankCounters(doctors: string[]): LiveCounters {
  const perDoctorTotal: Record<string, number> = {};
  const perDoctorRole: Record<string, Record<string, number>> = {};
  const perDoctorWeek: Record<string, Record<string, number>> = {};
  const lastHeavyByDoctor: Record<string, Date | null> = {};
  doctors.forEach(n => {
    perDoctorTotal[n] = 0;
    perDoctorRole[n] = {};
    perDoctorWeek[n] = {};
    lastHeavyByDoctor[n] = null;
  });
  return { perDoctorTotal, perDoctorRole, perDoctorWeek, lastHeavyByDoctor };
}

// aide desiderata
function desiderataOf(grids: Grids, doctor: string, dateISO: string, role: string): 'WANT'|'IFNEEDED'|'UNAVAILABLE'|'VACATION'|undefined {
  return grids?.[doctor]?.[dateISO]?.[role] as any;
}

// Hard constraints de (dés)éligibilité
function isEligibleDoctorFor(
  d: Date,
  role: string,
  dateISO: string,
  doctor: string,
  mrSettings: MrSettings,
  grids: Grids,
  assign: Assign,
  counters: LiveCounters,
  reasons: string[]
): boolean {
  const s = mrSettings[doctor] || {};
  // docteur actif + rôle activé
  if (s.isActive === false) { reasons.push('inactif'); return false; }
  const rolesDefault: string[] = Array.isArray(s.rolesDefault) ? s.rolesDefault : [];
  if (!rolesDefault.includes(role)) { reasons.push('rôle inactif'); return false; }

  // disponibilité (UNAVAILABLE/CHIMAY) — PIT autorisé sur CHIMAY
  const cell = desiderataOf(grids, doctor, dateISO, role);
  if (cell === 'UNAVAILABLE') { reasons.push('indisponible'); return false; }
  if (cell === 'VACATION' && role !== 'G_PIT') { reasons.push('chimay'); return false; }

  // règles calendrier par rôle
  if (!roleAllowedThatDay(role, d)) { reasons.push('rôle pas actif ce jour'); return false; }

  // incompatibilités “même jour” avec ce qui est déjà posé
  const dayRow = assign[dateISO] || {};
  const incompatibleSameDay: Record<string, string[]> = {
    'G_HCMC': ['G_AV','R_HCMC','R_AV','T_HCMC','G_OHB'],
    'G_AV'  : ['G_HCMC','R_HCMC','R_AV','T_HCMC','G_OHB'],
    'R_HCMC': ['G_HCMC','G_AV','T_HCMC','R_AV'],
    'R_AV'  : ['G_HCMC','G_AV','T_HCMC','R_HCMC'],
    'T_HCMC': ['G_HCMC','G_AV','R_HCMC','R_AV','G_OHB'],
    'G_OHB' : ['G_HCMC','G_AV','T_HCMC','R_HCMC'],
    'G_PIT' : []
  };
  for (const k of incompatibleSameDay[role] || []) {
    const val = dayRow[k];
    if (val && (typeof val === 'string') && val.includes(doctor)) { reasons.push('incompatible même jour'); return false; }
  }

  // repos J+1 après une garde site (G_HCMC/G_AV)
  const prevISO = fmtDateISO(addDays(d, -1));
  const prevRow = assign[prevISO] || {};
  const hadGuardYesterday =
    (prevRow['G_HCMC'] && prevRow['G_HCMC'].includes(doctor)) ||
    (prevRow['G_AV']   && prevRow['G_AV'].includes(doctor));
  if (hadGuardYesterday) {
    if (role === 'G_PIT' && s?.allowPITafterGuard) {
      // ok
    } else if (role === 'G_OHB' && s?.allowOHBafterGuard) {
      // ok si autres compat respectées
    } else {
      reasons.push('repos J+1');
      return false;
    }
  }

  // plafond hebdo
  const capKey = weeklyCapKeyForRole(role);
  if (capKey) {
    const cap = Number(s?.weeklyCaps?.[capKey] ?? 1);
    const wk = weekKey(d);
    const used = Number(counters.perDoctorWeek[doctor]?.[`${capKey}:${wk}`] ?? 0);
    if (used >= cap) { reasons.push('plafond hebdo atteint'); return false; }
  }
  return true;
}

// ajoute une attribution (met à jour tous les compteurs)
function commitAssign(
  assign: Assign,
  dateISO: string,
  role: string,
  doctor: string,
  counters: LiveCounters
) {
  const current = assign[dateISO] ||= {};
  if (!current[role]) current[role] = doctor;
  else current[role] = `${current[role]} & ${doctor}`;

  counters.perDoctorTotal[doctor] = (counters.perDoctorTotal[doctor] ?? 0) + 1;
  const rc = counters.perDoctorRole[doctor];
  rc[role] = (rc[role] ?? 0) + 1;

  const wk = weekKey(new Date(dateISO));
  const capKey = weeklyCapKeyForRole(role);
  if (capKey) {
    const map = counters.perDoctorWeek[doctor];
    const key = `${capKey}:${wk}`;
    map[key] = (map[key] ?? 0) + 1;
  }
  if (isHeavyRole(role)) counters.lastHeavyByDoctor[doctor] = new Date(dateISO);
}

// Helpers “cellule multi-noms”
function splitCell(v?: string): string[] {
  return v
    ? v.split("&").map(s => s.replace(/\s+/g, " ").trim())
        .filter(Boolean).join(" & ").split(" & ").filter(Boolean)
    : [];
}
function joinCell(arr: string[]): string { return arr.join(" & "); }

// Retire un médecin d’une cellule assignée et décrémente les compteurs
function unassignOne(
  assign: Assign,
  dateISO: string,
  role: string,
  doctor: string,
  counters: LiveCounters
): boolean {
  const cell = assign[dateISO]?.[role];
  if (!cell) return false;
  const arr = splitCell(cell);
  const idx = arr.indexOf(doctor);
  if (idx < 0) return false;

  arr.splice(idx, 1);
  if (arr.length) assign[dateISO][role] = joinCell(arr);
  else delete assign[dateISO][role];

  counters.perDoctorTotal[doctor] = Math.max(0, (counters.perDoctorTotal[doctor] ?? 0) - 1);
  const rc = counters.perDoctorRole[doctor] || (counters.perDoctorRole[doctor] = {});
  rc[role] = Math.max(0, (rc[role] ?? 0) - 1);

  const wk = weekKey(new Date(dateISO));
  const capKey = weeklyCapKeyForRole(role);
  if (capKey) {
    const map = counters.perDoctorWeek[doctor] || (counters.perDoctorWeek[doctor] = {});
    const key = `${capKey}:${wk}`;
    map[key] = Math.max(0, (map[key] ?? 0) - 1);
  }

  if (isHeavyRole(role)) {
    let last: Date | null = null;
    for (const iso of Object.keys(assign)) {
      const row = assign[iso] || {};
      for (const r of ALGO_ROLE_IDS) {
        if (!isHeavyRole(r)) continue;
        const a = row[r]; if (!a) continue;
        if (splitCell(a).includes(doctor)) {
          const dt = new Date(iso);
          if (!last || dt > last) last = dt;
        }
      }
    }
    counters.lastHeavyByDoctor[doctor] = last;
  }
  return true;
}

// ----- Slot builder -----
type Slot = { date: Date; iso: string; role: string; multiplicity: number };

function buildSlots(dates: Date[]): Slot[] {
  const arr: Slot[] = [];
  for (const d of dates) {
    const iso = fmtDateISO(d);
    for (const role of ALGO_ROLE_IDS) {
      if (!roleAllowedThatDay(role, d)) continue;
      arr.push({ date: d, iso, role, multiplicity: slotsWantedForRole(role) });
    }
  }
  return arr;
}

// ----- Planificateur principal -----
export function planSchedule(
  dates: Date[],
  mrSettings: MrSettings,
  gridsByMR: Grids,
  adminCfg: AdminCfg
): { assign: Assign; report: any } {

  const seed = (adminCfg?.seed ?? Number(fmtDateISO(dates[0]).replace(/-/g, "").slice(0,8))) || 1;
  const rand = xorshift(seed);

  const doctors = Object.keys(mrSettings || {}).filter(n => mrSettings[n]?.isActive !== false);
  const counters = blankCounters(doctors);

  const assign: Assign = {};
  const report: any = {
    seed,
    config: { weights: { ...adminCfg } },
    perRoleTotalSlots: {} as Record<string,number>,
    perRoleActiveCount: {} as Record<string,number>,
    fairShareCeil: {} as Record<string,number>,
    logs: [] as Array<any>,           // timeline des décisions
    wantNotServed: [] as Array<any>,  // WANT non servis (raison)
    unfilled: [] as Array<{dateISO:string; role:string; reason:string; tried:string[]}>,
    unmetMin: [] as Array<{doctor:string; role:string; need:number}>,
    extraDistribution: [] as Array<{doctor:string; total:number}>,
    swapsDone: 0,
    swaps: [] as Array<{iso:string; role:string; from:string; to:string}>,
    totalsByDoctor: {} as Record<string, any>,
    extraByRole: [] as Array<{role:string; doctor:string; count:number}>
  };

  // helper de log
  function log(stage: 'WANT'|'FILL'|'UNFILL'|'SWAP', slot: Slot, data: any) {
    report.logs.push({ stage, dateISO: slot.iso, role: slot.role, weekend: isWeekend(slot.date), ...data });
  }

  // Pré-calc quotas période cibles
  const roleTarget: Record<string, Record<string, number>> = {};
  for (const doc of doctors) {
    const s = mrSettings[doc] || {};
    const pq = s.periodQuotas || s.periodQuotasBase || {};
    roleTarget[doc] = {};
    for (const r of ALGO_ROLE_IDS) {
      roleTarget[doc][r] = Number(pq[r] ?? 0);
    }
  }

  // Slots + stats part équitable
  const allSlots = buildSlots(dates);

  const totalSlotsByRole: Record<string, number> = {};
  for (const r of ALGO_ROLE_IDS) totalSlotsByRole[r] = 0;
  for (const d of dates) {
    for (const r of ALGO_ROLE_IDS) {
      if (!roleAllowedThatDay(r, d)) continue;
      totalSlotsByRole[r] += slotsWantedForRole(r);
    }
  }
  const activeCountByRole: Record<string, number> = {};
  for (const r of ALGO_ROLE_IDS) {
    activeCountByRole[r] = doctors.filter(n => {
      const s = mrSettings[n] || {};
      const rolesDefault: string[] = Array.isArray(s.rolesDefault) ? s.rolesDefault : [];
      return s.isActive !== false && rolesDefault.includes(r);
    }).length || 1;
  }
  const fairShareCeil: Record<string, number> = {};
  for (const r of ALGO_ROLE_IDS) {
    fairShareCeil[r] = Math.ceil((totalSlotsByRole[r] || 0) / (activeCountByRole[r] || 1));
  }
  report.perRoleTotalSlots = totalSlotsByRole;
  report.perRoleActiveCount = activeCountByRole;
  report.fairShareCeil = fairShareCeil;

  // Utilitaire: éligibles (sans raisons) pour rareté
  function eligibleList(slot: Slot): string[] {
    const res: string[] = [];
    for (const doc of doctors) {
      const reasons: string[] = [];
      if (isEligibleDoctorFor(slot.date, slot.role, slot.iso, doc, mrSettings, gridsByMR, assign, counters, reasons)) {
        res.push(doc);
      }
    }
    return res;
  }

  // Ordonner par rareté puis WE d’abord
  const slotsOrdered = [...allSlots].sort((a, b)=>{
    const ea = eligibleList(a).length;
    const eb = eligibleList(b).length;
    if (ea !== eb) return ea - eb;
    const wa = isWeekend(a.date) ? 1 : 0;
    const wb = isWeekend(b.date) ? 1 : 0;
    return wb - wa;
  });

  // Score d’un candidat
  function scoreFor(doc: string, slot: Slot): number {
    const s = mrSettings[doc] || {};
    const role = slot.role;
    const di = slot.iso;
    const desiderata = gridsByMR?.[doc]?.[di]?.[role] as any;

    const rc = counters.perDoctorRole[doc][role] || 0;
    const target = roleTarget[doc][role] || 0;

    const totals = doctors.map(n=>counters.perDoctorTotal[n]||0);
    const total = counters.perDoctorTotal[doc] || 0;
    const mean = totals.length ? (totals.reduce((a,b)=>a+b,0) / totals.length) : 0;

    let daysSince: number | null = null;
    const last = counters.lastHeavyByDoctor[doc];
    if (last) {
      const delta = (new Date(slot.iso).getTime() - last.getTime()) / 86400000;
      daysSince = Math.floor(delta);
    }

    const wantsPitPaired = !!s?.prefPitWithGuard;
    const pairedToday =
      (assign[slot.iso]?.['G_HCMC'] && assign[slot.iso]['G_HCMC'].includes(doc)) ||
      (assign[slot.iso]?.['G_AV']   && assign[slot.iso]['G_AV'].includes(doc));

    const base = scoreCandidate(adminCfg, {
      isWeekend: isWeekend(slot.date),
      desiderata,
      roleCountSoFar: rc,
      roleMinTarget: target,
      totalAssignedSoFar: total,
      globalMeanAssigned: mean,
      daysSinceLastHeavy: daysSince,
      wantsPitPaired,
      pairedWithGuardToday: pairedToday
    });

    const over = Math.max(0, rc - fairShareCeil[role] + 1); // +1 si ce slot ferait dépasser
    const penaltyOverFair = over > 0 ? 1000 * over : 0;
    return base - penaltyOverFair;
  }

  // ---- PHASE 1 : WANT d'abord ----
  for (const slot of slotsOrdered) {
    let need = slot.multiplicity;
    const picks: string[] = [];

    const wantCandidates = Object.keys(mrSettings || {}).filter(doc => {
      const st = desiderataOf(gridsByMR as any, doc, slot.iso, slot.role);
      return st === 'WANT';
    });

    while (need > 0) {
      const eligibles: string[] = [];
      const wantButIneligible: Array<{doctor:string; reasons:string[]}> = [];

      for (const doc of wantCandidates) {
        if (picks.includes(doc)) continue;
        const reasons: string[] = [];
        const ok = isEligibleDoctorFor(
          slot.date, slot.role, slot.iso,
          doc, mrSettings, gridsByMR as any, assign, counters, reasons
        );
        if (ok) eligibles.push(doc);
        else wantButIneligible.push({ doctor: doc, reasons });
      }

      if (eligibles.length === 0) {
        for (const w of wantButIneligible) {
          report.wantNotServed.push({
            dateISO: slot.iso, role: slot.role, doctor: w.doctor,
            reason: w.reasons.join(', ') || 'inéligible (contrainte dure)'
          });
        }
        break;
      }

      const haveRole = (doc:string) => (counters.perDoctorRole[doc][slot.role] || 0);
      const tier1 = eligibles.filter(d => haveRole(d) <  fairShareCeil[slot.role]);
      const tier2 = eligibles.filter(d => haveRole(d) === fairShareCeil[slot.role]);
      const tier3 = eligibles.filter(d => haveRole(d) >  fairShareCeil[slot.role]);
      const pool = tier1.length ? tier1 : (tier2.length ? tier2 : tier3);

      const withScore = pool.map(n => ({ n, s: scoreFor(n, slot), r: rand() }));
      withScore.sort((a,b)=> (b.s - a.s) || (a.r - b.r));

      const pick = withScore[0]?.n;
      if (!pick) break;

      // log détaillé
      log('WANT', slot, {
        multiplicity: slot.multiplicity,
        considered: withScore.map(x => ({
          doctor: x.n,
          score: x.s,
          tier: haveRole(x.n) < fairShareCeil[slot.role] ? 'under-share'
               : haveRole(x.n) === fairShareCeil[slot.role] ? 'at-share'
               : 'over-share'
        })),
        picked: pick
      });

      // WANT non retenus (mais éligibles) -> moins bon score
      for (let i = 1; i < withScore.length; i++) {
        report.wantNotServed.push({
          dateISO: slot.iso, role: slot.role, doctor: withScore[i].n,
          reason: 'moins bon score parmi WANT'
        });
      }

      commitAssign(assign, slot.iso, slot.role, pick, counters);
      picks.push(pick);
      need -= 1;
    }
  }

  // ---- PHASE 2 : remplir le reste ----
  for (const slot of slotsOrdered) {
    const current = assign[slot.iso]?.[slot.role] || '';
    const already = current ? current.split('&').length : 0;
    let need = Math.max(0, slot.multiplicity - already);
    if (need <= 0) continue;

    const picks: string[] = current
      ? current.split('&').map(s => s.trim()).filter(Boolean)
      : [];

    while (need > 0) {
      const eligibles: string[] = [];
      const triedAll: string[] = [];

      for (const doc of Object.keys(mrSettings || {})) {
        if (picks.includes(doc)) continue;
        const reasons: string[] = [];
        const ok = isEligibleDoctorFor(
          slot.date, slot.role, slot.iso,
          doc, mrSettings, gridsByMR as any, assign, counters, reasons
        );
        if (ok) eligibles.push(doc);
        triedAll.push(`${doc}${ok?'':' (exclu)'}${ok?'':` [${reasons.join(', ')}]`}`);
      }

      if (eligibles.length === 0) {
        report.unfilled.push({
          dateISO: slot.iso, role: slot.role,
          reason: "aucun médecin éligible (voir caps/compat/repos/activité)",
          tried: triedAll
        });
        log('UNFILL', slot, { tried: triedAll });
        break;
      }

      const haveRole = (doc:string) => (counters.perDoctorRole[doc][slot.role] || 0);
      const tier1 = eligibles.filter(d => haveRole(d) <  fairShareCeil[slot.role]);
      const tier2 = eligibles.filter(d => haveRole(d) === fairShareCeil[slot.role]);
      const tier3 = eligibles.filter(d => haveRole(d) >  fairShareCeil[slot.role]);
      const pool = tier1.length ? tier1 : (tier2.length ? tier2 : tier3);

      const withScore = pool.map(n => ({ n, s: scoreFor(n, slot), r: rand() }));
      withScore.sort((a,b)=> (b.s - a.s) || (a.r - b.r));

      const pick = withScore[0]?.n;
      if (!pick) break;

      log('FILL', slot, {
        multiplicity: slot.multiplicity,
        already,
        considered: withScore.map(x => ({
          doctor: x.n,
          score: x.s,
          tier: haveRole(x.n) < fairShareCeil[slot.role] ? 'under-share'
               : haveRole(x.n) === fairShareCeil[slot.role] ? 'at-share'
               : 'over-share'
        })),
        picked: pick
      });

      commitAssign(assign, slot.iso, slot.role, pick, counters);
      picks.push(pick);
      need -= 1;
    }
  }

  // ---- Rapport minima non atteints ----
  for (const doc of doctors) {
    for (const role of ALGO_ROLE_IDS) {
      const target = roleTarget[doc][role] || 0;
      const have = counters.perDoctorRole[doc][role] || 0;
      if (have < target) {
        report.unmetMin.push({ doctor: doc, role, need: target - have });
      }
    }
  }

  // ---- Redistribution équitable par rôle (vers part moyenne) ----
  (function rebalanceTowardFairShare() {
    const MAX_SWAPS = 2000;
    let swaps = 0;

    function doctorIsosForRole(doc: string, role: string): string[] {
      const out: string[] = [];
      for (const iso of Object.keys(assign)) {
        const v = assign[iso]?.[role];
        if (!v) continue;
        if (splitCell(v).includes(doc)) out.push(iso);
      }
      return out;
    }

    const totalSlotsByRole2: Record<string, number> = {};
    for (const r of ALGO_ROLE_IDS) totalSlotsByRole2[r] = 0;
    for (const d of dates) {
      for (const r of ALGO_ROLE_IDS) {
        if (!roleAllowedThatDay(r, d)) continue;
        totalSlotsByRole2[r] += slotsWantedForRole(r);
      }
    }

    for (const role of ALGO_ROLE_IDS) {
      const actives = doctors.filter(n => {
        const s = mrSettings[n] || {};
        const rolesDefault: string[] = Array.isArray(s.rolesDefault) ? s.rolesDefault : [];
        return s.isActive !== false && rolesDefault.includes(role);
      });
      if (actives.length === 0) continue;

      const fairShare = Math.ceil((totalSlotsByRole2[role] || 0) / actives.length);

      const minByDoc: Record<string, number> = {};
      const haveByDoc = (): Record<string, number> => {
        const m: Record<string, number> = {};
        for (const n of actives) m[n] = counters.perDoctorRole[n][role] || 0;
        return m;
      };
      for (const n of actives) minByDoc[n] = Number(roleTarget[n][role] || 0);

      let progressed = true;
      while (progressed && swaps < MAX_SWAPS) {
        progressed = false;
        const have = haveByDoc();

        const receivers = actives.filter(n => have[n] < fairShare)
          .sort((a,b) => have[a] - have[b]);
        const donors = actives.filter(n => have[n] > fairShare)
          .sort((a,b) => have[b] - have[a]);

        if (receivers.length === 0 || donors.length === 0) break;

        for (const target of receivers) {
          if (swaps >= MAX_SWAPS) break;
          let gotOne = false;

          for (const donor of donors) {
            if (swaps >= MAX_SWAPS) break;
            if (donor === target) continue;
            if (have[donor] - 1 < minByDoc[donor]) continue;

            const dIsos = doctorIsosForRole(donor, role);
            dIsos.sort((a,b) => {
              const wa = isWeekend(new Date(a)) ? 1 : 0;
              const wb = isWeekend(new Date(b)) ? 1 : 0;
              return wb - wa;
            });

            for (const iso of dIsos) {
              if (swaps >= MAX_SWAPS) break;

              const ok = isEligibleDoctorFor(
                new Date(iso), role, iso, target,
                mrSettings, gridsByMR, assign, counters, []
              );
              if (!ok) continue;

              if (!unassignOne(assign, iso, role, donor, counters)) continue;
              commitAssign(assign, iso, role, target, counters);

              // log swap
              report.swaps.push({ iso, role, from: donor, to: target });

              have[donor] -= 1;
              have[target] += 1;

              swaps++;
              progressed = true;
              gotOne = true;
              break;
            }
            if (gotOne || swaps >= MAX_SWAPS) break;
          }
        }
      }
    }

    report.swapsDone = (report.swapsDone || 0) + swaps;

    // rapport détaillé par rôle (compte final)
    const byRole: Array<{role:string; doctor:string; count:number}> = [];
    for (const r of ALGO_ROLE_IDS) {
      for (const n of doctors) {
        byRole.push({ role: r, doctor: n, count: counters.perDoctorRole[n][r] || 0 });
      }
    }
    report.extraByRole = byRole;
  })();

  // ---- Distribution globale (info) ----
  for (const doc of doctors) {
    report.extraDistribution.push({ doctor: doc, total: counters.perDoctorTotal[doc] || 0 });
  }
  report.extraDistribution.sort((a,b)=> a.total - b.total);

  // ---- Résumé par médecin (par rôle) ----
  report.totalsByDoctor = {};
  for (const doc of doctors) {
    report.totalsByDoctor[doc] = { ...(counters.perDoctorRole[doc] || {}) };
  }

  return { assign, report };
}
