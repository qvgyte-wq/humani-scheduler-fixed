import React, { useMemo, useState, useEffect } from "react";
import { AdminLogin } from './components/AdminLogin';
import { Login } from './components/Login';
import { getSession, startSession, endSession, isAdminSession, endAdminSession } from './utils/auth';

import { GridView } from './components/GridView';
import { AdminView } from './components/admin/AdminView';

import { addDays, fmtDateISO, fmtDateFR, classNames } from './utils/date';
import { useDebouncedSave } from './utils/hooks';
import { ROLE_IDS, ROLES } from './constants/roles';
import { getShiftHours } from './utils/shifts';
import * as XLSX from 'xlsx';
import { labelForState } from './components/Pill';

// --- Démo: 50 médecins -----------------------------------------------------
const DEMO_MRS_BASE = [
  'Dr Alex Dupont','Dr Sarah Martin','Dr Hugo Lefevre','Dr Zoé Laurent','Dr Quentin Vangyte',
  'Dr Emma Bernard','Dr Romain Henry','Dr Inès Robert','Dr Victor Rousseau','Dr Maëlle Laurent',
  'Dr Nicolas Renard','Dr Océane Petit',
];
const DEMO_MRS: string[] = [...DEMO_MRS_BASE];
while (DEMO_MRS.length < 50) DEMO_MRS.push(`Dr Médecin ${DEMO_MRS.length+1}`);

// --- Fabrique de settings par défaut pour 1 MR -----------------------------
function makeDefaultMrSettings() {
  return {
    // 👉 Tous les rôles actifs par défaut
    rolesDefault: ['G_HCMC','G_AV','R_HCMC','R_AV','T_HCMC','G_OHB','G_PIT'],
    rolesOverride: [] as string[],
    splitWE: { HCMC:false, AV:false },
    buddiesHCMC: [] as string[],

    // Minima période (inchangé si tu avais déjà)
    periodQuotasBase: {
      G_HCMC:3, G_AV:3,
      R_HCMC:1, R_AV:1,
      T_HCMC:2, G_OHB:3, G_PIT:3
    },
    periodQuotas: {
      G_HCMC:3, G_AV:3,
      R_HCMC:1, R_AV:1,
      T_HCMC:2, G_OHB:3, G_PIT:3
    },

    // 👉 Plafonds hebdo au MINIMUM par défaut
    weeklyCaps: { gardesMax:1, renfortH:1, renfortAV:1, renfortC:1, tardifMax:1 },

    isActive: true,
    status: 'draft' as 'draft'|'submitted',
    submittedAt: null as string | null,
  };
}

export default function App(){
  // --- Sélection d’écran & session MR --------------------------------------
  const [screen, setScreen] = useState<'grid'|'admin'|'adminLogin'>('grid');
  const [activeMR, setActiveMR] = useState<string>(() => getSession() || 'Dr Quentin Vangyte');

  // Si une session existe déjà, on aligne activeMR au montage
  useEffect(() => {
    const s = getSession();
    if (s && s !== activeMR) setActiveMR(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Période : du ... au ... ---------------------------------------------
  const [periodStart, setPeriodStart] = useState<Date>(new Date());
  const [periodEnd,   setPeriodEnd]   = useState<Date>(addDays(new Date(), 89)); // ≈ 3 mois

  function toInputDate(d: Date) {
    const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return z.toISOString().slice(0, 10);
  }
  function fromInputDate(s: string) {
    return new Date(s + "T00:00:00");
  }
  function datesBetweenInclusive(start: Date, end: Date) {
    const a: Date[] = [];
    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12);
    const last = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12);
    while (cur <= last) { a.push(new Date(cur)); cur.setDate(cur.getDate() + 1); }
    return a;
  }
  const dates = useMemo(() => {
    const start = periodStart <= periodEnd ? periodStart : periodEnd;
    const end   = periodEnd   >= periodStart ? periodEnd   : periodStart;
    return datesBetweenInclusive(start, end);
  }, [periodStart, periodEnd]);

  // --- Réglages par médecin -------------------------------------------------
  const [mrSettings, setMrSettings] = useState<Record<string, any>>(()=>{
    try{
      const s = localStorage.getItem('humani-mrSettings');
      if(s) return JSON.parse(s);
    }catch{}
    const base: Record<string, any> = {};
    DEMO_MRS.forEach(n=>{ base[n] = makeDefaultMrSettings(); });
    return base;
  });
  useDebouncedSave('humani-mrSettings', mrSettings);
// --- MIGRATION mrSettings: complète/normalise les champs manquants
useEffect(()=>{
  setMrSettings(prev=>{
    const next = {...prev}
    for (const name of Object.keys(next)) {
      const s = next[name] || {}

      // rôles cochables
     s.rolesDefault = ['G_HCMC','G_AV','R_HCMC','R_AV','T_HCMC','G_OHB','G_PIT'];
if (!Array.isArray(s.rolesOverride)) s.rolesOverride = [];

      // quotas période — MIN admin = 3 partout (G*, R*, T*), OHB/PIT = 3 aussi (selon ta consigne "partout")
      const baseDefault = {
        G_HCMC:3, G_AV:3,
        R_HCMC:1, R_AV:1,
        T_HCMC:2,
        G_OHB:3, G_PIT:3
      }
      if (!s.periodQuotasBase) s.periodQuotasBase = {...baseDefault}
      else s.periodQuotasBase = { ...baseDefault, ...s.periodQuotasBase }

      if (!s.periodQuotas) s.periodQuotas = { ...s.periodQuotasBase }
      else {
        // garantit que la valeur médecin >= min admin
        for (const k of Object.keys(s.periodQuotasBase)) {
          s.periodQuotas[k] = Math.max(Number(s.periodQuotas[k] ?? 0), Number(s.periodQuotasBase[k] ?? 0))
        }
      }

      // plafonds hebdo — démarrent AU MINIMUM (1)
      s.weeklyCaps = { gardesMax:1, renfortH:1, renfortAV:1, renfortC:1, tardifMax:1 };

      // divers
      if (!s.splitWE) s.splitWE = { HCMC:false, AV:false }
      if (!s.buddiesHCMC) s.buddiesHCMC = []
      if (s.isActive === undefined) s.isActive = true
      if (!s.status) s.status = 'draft'
      if (s.submittedAt === undefined) s.submittedAt = null

      next[name] = s
    }
    return next
  })
}, [])
  // ⚠️ Filet de sécurité : s’il manque l’entrée du MR actif, on la crée
  useEffect(() => {
    if (!mrSettings[activeMR]) {
      setMrSettings(prev => ({ ...prev, [activeMR]: makeDefaultMrSettings() }));
    }
  }, [activeMR, mrSettings]);

  // Liste des noms connus (à jour)
  const mrNames = useMemo(() => Object.keys(mrSettings || {}), [mrSettings]);
  useEffect(() => {
    if (!mrNames.includes(activeMR) && mrNames.length) {
      setActiveMR(mrNames[0]);
    }
  }, [mrNames, activeMR]);

  // --- Grilles de desiderata par médecin -----------------------------------
  const [gridsByMR, setGridsByMR] = useState<Record<string, Record<string, Record<string,string>>>>(()=>{
    try{
      const s = localStorage.getItem('humani-grids-by-mr');
      if(s) return JSON.parse(s);
    }catch{}
    return {};
  });
  useDebouncedSave('humani-grids-by-mr', gridsByMR);

  // Initialise la grille du médecin actif pour toutes les dates/rôles
  useEffect(()=>{
    if (!activeMR) return;
    setGridsByMR(prev=>{
      const cur = prev[activeMR];
      const next: Record<string, Record<string,string>> = cur ? JSON.parse(JSON.stringify(cur)) : {};
      let changed = !cur;
      dates.forEach(d=>{
        const iso=fmtDateISO(d);
        if (!next[iso]) { next[iso] = {}; changed = true; }
        ROLE_IDS.forEach(r=> { if (next[iso][r] == null) { next[iso][r] = 'IFNEEDED'; changed = true; } });
      });
      return changed ? { ...prev, [activeMR]: next } : prev;
    });
  }, [activeMR, dates]);

  const grid = useMemo(()=> (activeMR ? (gridsByMR[activeMR] || {}) : {}), [gridsByMR, activeMR]);

  // --- Helpers d’édition de cellule ----------------------------------------
  function cycle(state?: string){
    if (state === 'IFNEEDED') return 'WANT';
    if (state === 'WANT') return 'UNAVAILABLE';
    if (state === 'UNAVAILABLE') return 'VACATION';
    return 'IFNEEDED';
  }
function countUnavailableForActiveMR(): number {
  let cnt = 0;
  dates.forEach(d=>{
    const iso = fmtDateISO(d);
    const row = grid[iso] || {};
    for (const rid of Object.keys(row)) {
      if (row[rid] === 'UNAVAILABLE') { cnt++; break; } // 1 par jour suffit
    }
  });
  return cnt;
}
// Remplacer la fonction setCell existante par celle-ci
function setCell(dateISO: string, roleId: string){
  setGridsByMR(prev => {
    const cur = prev[activeMR] || {};
    const row = { ...(cur[dateISO]||{}) };
    const current = row[roleId] ?? 'IFNEEDED';

    // cycle
    let next: string;
    if (current === 'IFNEEDED') next = 'WANT';
    else if (current === 'WANT') next = 'UNAVAILABLE';
    else if (current === 'UNAVAILABLE') next = 'VACATION'; // Shift Chimay (cellule seule)
    else next = 'IFNEEDED';

    // ✅ on conserve la limite 60 indispos
    if (next === 'UNAVAILABLE' && current !== 'UNAVAILABLE') {
      const already = countUnavailableForActiveMR();
      if (already >= 60) {
        alert('Limite d’indisponibilités atteinte (60 sur la période).');
        return prev;
      }
    }

    // ❌ plus aucune propagation "toute la ligne" ici
    row[roleId] = next;

    return { ...prev, [activeMR]: { ...cur, [dateISO]: row } };
  });
}

function setRow(dateISO: string, updater: (row: Record<string,string>) => Record<string,string>){
  setGridsByMR(prev => {
    const cur = prev[activeMR] || {};
    const row = { ...(cur[dateISO] || {}) };
    const nextRow = updater(row);
    return { ...prev, [activeMR]: { ...cur, [dateISO]: nextRow } };
  });
}

  function setCellSplit(dateISO: string, roleId: string, part: 'day'|'night'){
    const sub = { G_HCMC: {day:'G_HCMC_WE_J', night:'G_HCMC_WE_N'}, G_AV:{day:'G_AV_WE_J', night:'G_AV_WE_N'} } as any;
    const key = part === 'day' ? sub[roleId]?.day : sub[roleId]?.night;
    if (!key) return;
    setGridsByMR(prev => {
      const cur = prev[activeMR] || {}; const row = { ...(cur[dateISO]||{}) };
      const current = row[key] ?? 'IFNEEDED'; const next = cycle(current);
      if (next === 'VACATION') {
  Object.keys(row).forEach(r => {
    if (r !== 'G_PIT') row[r] = 'VACATION'
  })
} else if (current === 'VACATION' && next !== 'VACATION') {
  Object.keys(row).forEach(r => {
    if (r !== 'G_PIT' && row[r] === 'VACATION') row[r] = 'IFNEEDED'
  })
  row[key] = next
}
 else { row[key] = next; }
      return { ...prev, [activeMR]: { ...cur, [dateISO]: row } };
    });
  }
  function resetDate(dateISO: string){
    setGridsByMR(prev => {
      const cur = prev[activeMR] || {}; const row = { ...(cur[dateISO]||{}) };
      Object.keys(row).forEach(k => { row[k] = 'IFNEEDED'; });
      return { ...prev, [activeMR]: { ...cur, [dateISO]: row } };
    });
  }
// Nouvelle API : appliquer une modif à toute la ligne (une date)
function setRow(
  dateISO: string,
  transform: (row: Record<string,string>) => Record<string,string>
){
  setGridsByMR(prev => {
    const cur = prev[activeMR] || {};
    const row = { ...(cur[dateISO] || {}) };
    const newRow = transform(row);
    return { ...prev, [activeMR]: { ...cur, [dateISO]: newRow } };
  });
}

  // --- Indicateurs à droite -------------------------------------------------
  const indicators = useMemo(()=>{
    let heuresUrgences = 0, ohbCount = 0, pitCount = 0;
    dates.forEach(d=>{
      const iso = fmtDateISO(d); const row = grid[iso] || {};
      ROLE_IDS.forEach(rid => {
        const st = row[rid];
        if (st === 'WANT'){
          if (rid==='G_OHB') ohbCount += 1;
          else if (rid==='G_PIT') pitCount += 1;
          else heuresUrgences += getShiftHours(rid, d);
        }
      });
    });
    return { heuresUrgences, ohbCount, pitCount, roleCounts: {} };
  }, [grid, dates]);

  // --- Rôles visibles selon réglages médecin --------------------------------
const orderedRoleIds = ['G_HCMC','G_AV','R_HCMC','R_AV','T_HCMC','G_OHB','G_PIT']
  const chosenRoles = useMemo(()=>{
    const s = mrSettings[activeMR] || {};
    const base = Array.isArray(s.rolesDefault) ? s.rolesDefault : [];
    const over = Array.isArray(s.rolesOverride) ? s.rolesOverride : [];
    const r = new Set<string>([...base, ...over]);
    return orderedRoleIds.filter(id=> r.has(id));
  }, [mrSettings, activeMR]);

  // --- Brouillon d’attributions (admin) -------------------------------------
  const [assignDraft, setAssignDraft] = useState<Record<string, any>>(()=>{
    try{ const s = localStorage.getItem('humani_assign_draft'); if(s) return JSON.parse(s); }catch{}
    return {};
  });
  useEffect(()=>{ try{ localStorage.setItem('humani_assign_draft', JSON.stringify(assignDraft||{})); }catch{} }, [assignDraft]);

  // --- Poids de l’algo (admin) ----------------------------------------------
  const [adminCfg] = useState({
    includeDrafts: true,
    weightWant: 50,
    weightIfNeeded: 15,
    weekendBonus: 15,
    fridayBonus: 0,
    weekdayBonus: 0,
    windowDays: 14,
    antiBlockPenaltyPer: 12,
  });

  // --- Exports / imports ----------------------------------------------------
  function exportSauvegarde(){
    const payload = {
      version: 8,
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
      mrSettings, gridsByMR, activeMR, assignDraft
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'humani_sauvegarde.json'; a.click(); URL.revokeObjectURL(url);
  }
  function importSauvegarde(ev: any){
    const file = ev.target.files?.[0]; if (!file) return;
    const fr = new FileReader();
    fr.onload = () => { try{
      const data = JSON.parse(String(fr.result||'{}'));
      if(data.mrSettings) setMrSettings(data.mrSettings);
      if(data.gridsByMR) setGridsByMR(data.gridsByMR);
      if(data.activeMR) setActiveMR(data.activeMR);
      if(data.periodStart) setPeriodStart(new Date(data.periodStart));
      if(data.periodEnd) setPeriodEnd(new Date(data.periodEnd));
      if(data.assignDraft) setAssignDraft(data.assignDraft);
    }catch{ alert('Fichier invalide'); } };
    fr.readAsText(file); ev.target.value='';
  }
  function exportDesiderataExcel(){
    const header = ['Date', ...chosenRoles.map(rid => ROLES[rid].label)];
    const rows: any[] = [header];
    dates.forEach(d => {
      const iso = fmtDateISO(d);
      const line = [
        fmtDateFR(d),
        ...chosenRoles.map(rid => labelForState((grid[iso]?.[rid] as any) || 'IFNEEDED'))
      ];
      rows.push(line);
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, `Desiderata_${activeMR.replace(/\s+/g,'_')}`);
    XLSX.writeFile(wb, `Desiderata_${activeMR.replace(/\s+/g,'_')}.xlsx`);
  }

  // --- Soumission / brouillon -----------------------------------------------
  function onSaveDraft(){
    setMrSettings(prev => ({...prev, [activeMR]: {...prev[activeMR], status:'draft'}}));
  }
  function onSubmit(){
    const ts = new Date().toISOString().slice(0,19).replace('T',' ');
    setMrSettings(prev => ({...prev, [activeMR]: {...prev[activeMR], status:'submitted', submittedAt: ts}}));
  }

  // --- Portes d’entrée (login / admin) --------------------------------------
  if (!getSession()) {
    return (
      <Login
        doctors={DEMO_MRS}
        onLogged={(name) => {
          setActiveMR(name);
          startSession(name);
        }}
      />
    );
  }
  if (screen === 'adminLogin' && !isAdminSession()) {
    return <AdminLogin onSuccess={()=>setScreen('admin')} onCancel={()=>setScreen('grid')} />;
  }

  // --- Rendu principal -------------------------------------------------------
  return (
    <div className='min-h-screen bg-slate-100 text-slate-900'>
      {/* Topbar */}
      <div className='sticky top-0 z-10 border-b bg-white/80 backdrop-blur'>
        <div className='max-w-7xl mx-auto px-4 py-3 flex items-center gap-3'>
          <div className='font-bold text-slate-900 text-lg'>HUMANI</div>
          <div className='text-slate-400'>— Gestion des Gardes MR</div>
          <div className='ml-auto flex items-center gap-3'>

            <div className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-sm">
              {activeMR}
            </div>

            <button
              onClick={()=>setScreen('grid')}
              className={classNames('px-3 py-1.5 rounded-lg text-sm border', screen==='grid'?'bg-slate-900 text-white border-slate-900':'bg-white hover:bg-slate-50')}
            >
              Desiderata
            </button>

            {isAdminSession() ? (
              <button
                onClick={()=>setScreen('admin')}
                className={classNames('px-3 py-1.5 rounded-lg text-sm border', screen==='admin'?'bg-slate-900 text-white border-slate-900':'bg-white hover:bg-slate-50')}
              >
                Admin
              </button>
            ) : (
              <button
                onClick={()=>setScreen('adminLogin')}
                className="px-3 py-1.5 rounded-lg border hover:bg-slate-50 text-sm"
              >
                Accès admin
              </button>
            )}

            <button
              onClick={() => { endAdminSession(); endSession(); location.reload(); }}
              className="px-3 py-1.5 rounded-lg border hover:bg-slate-50 text-sm"
            >
              Déconnexion
            </button>
          </div>
        </div>

        {/* Période — du ... au ... */}
        <div className="max-w-7xl mx-auto px-4 pb-3 flex items-center gap-2 text-sm">
          <label className="text-slate-600">Du</label>
          <input
            type="date"
            className="border rounded-lg px-2 py-1"
            value={toInputDate(periodStart)}
            onChange={(e) => setPeriodStart(fromInputDate(e.target.value))}
          />
          <label className="text-slate-600">au</label>
          <input
            type="date"
            className="border rounded-lg px-2 py-1"
            value={toInputDate(periodEnd)}
            min={toInputDate(periodStart)}
            onChange={(e) => setPeriodEnd(fromInputDate(e.target.value))}
          />
        </div>
      </div>

      {/* Contenu */}
      {screen==='grid' ? (
        <GridView
  {...{
    dates, activeMR, mrSettings, setMrSettings,
    grid, setCell, setCellSplit, resetDate,
    chosenRoles, indicators,
    exportDesiderataExcel, exportSauvegarde, importSauvegarde,
    onSaveDraft, onSubmit,
    setRow    // ⬅️ AJOUT
  }}
isAdmin={isAdminSession()}
/>


      ) : (
        <AdminView
          {...{
            mrSettings, setMrSettings, gridsByMR, dates,
            assignDraft, setAssignDraft, adminCfg
          }}
        />
      )}

      {/* Footer */}
      <div className='max-w-7xl mx-auto px-4'>
        <div className='mt-8 text-center text-xs text-slate-500'>© Vangyte Quentin</div>
      </div>
    </div>
  );
}
