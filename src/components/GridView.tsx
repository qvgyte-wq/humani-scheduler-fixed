import React from 'react'
import { Pill, CellState } from './Pill'
import { HelpPanel } from './HelpPanel'
import { RolePicker } from './RolePicker'
import { isRoleEnabledOnDate } from '../constants/availability'
import { ROLES, SPLIT_SUB } from '../constants/roles'
import { isWeekend, fmtDateFR, fmtDateISO } from '../utils/date'

export function GridView({
  dates, activeMR, mrSettings, setMrSettings,
  grid, setCell, setCellSplit, resetDate,
  chosenRoles,
  exportDesiderataExcel, exportSauvegarde, importSauvegarde,
  onSaveDraft, onSubmit,
  setRow,
  isAdmin
}:{
  dates: Date[];
  activeMR: string;
  mrSettings: any;
  setMrSettings: Function;
  grid: Record<string, Record<string, CellState>>;
  setCell: Function;
  setCellSplit: Function;
  resetDate: Function;
  chosenRoles: string[];
  exportDesiderataExcel: Function;
  exportSauvegarde: Function;
  importSauvegarde: Function;
  onSaveDraft: Function;
  onSubmit: Function;
  setRow: Function;
}){

  const fileInputRef = React.useRef<HTMLInputElement|null>(null)
  const status = mrSettings[activeMR]?.status || 'draft'
  const submittedAt = mrSettings[activeMR]?.submittedAt
// Toast (3s) en bas à droite
const [toast, setToast] = React.useState<{msg:string; tone:'draft'|'submit'|null}>({ msg:'', tone:null })
const toastTimer = React.useRef<any>(null)

function showToast(message:string, tone:'draft'|'submit'){
  if (toastTimer.current) clearTimeout(toastTimer.current)
  setToast({ msg: message, tone })
  toastTimer.current = setTimeout(() => setToast({ msg:'', tone:null }), 3000)
}

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">
      {/* Encart explicatif */}
      <HelpPanel/>

      {/* Paramètres personnels — AU-DESSUS de la grille */}
      <div className="p-4 border rounded-2xl shadow-sm bg-slate-50/60">
        <div className="font-semibold mb-2">
          Paramètres personnels — <span className="text-indigo-700">{activeMR}</span>
        </div>
        <div className="text-xs mb-2">
          Statut : {status === 'submitted' ? <span className="text-emerald-700">Soumis</span> : <span className="text-slate-500">Brouillon</span>}
          {submittedAt && <span className="text-slate-400"> — {submittedAt}</span>}
        </div>

        <RolePicker
          activeMR={activeMR}
          mrSettings={mrSettings}
          setMrSettings={setMrSettings}
        />

        {/* Divers */}
        <div className="mt-4">
          <div className="font-medium mb-1">Divers</div>

          {/* Diviser mes gardes WE */}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={!!mrSettings[activeMR]?.splitWE?.HCMC}
              onChange={e=>setMrSettings((s:any)=>({
                ...s,[activeMR]:{
                  ...s[activeMR],
                  splitWE:{...s[activeMR].splitWE, HCMC:e.target.checked}
                }
              }))}
            />
            Diviser mes gardes WE <strong>HCMC</strong>
          </label>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={!!mrSettings[activeMR]?.splitWE?.AV}
              onChange={e=>setMrSettings((s:any)=>({
                ...s,[activeMR]:{
                  ...s[activeMR],
                  splitWE:{...s[activeMR].splitWE, AV:e.target.checked}
                }
              }))}
            />
            Diviser mes gardes WE <strong>AV</strong>
          </label>

          {/* Acceptations lendemain de garde */}
          <label className="flex items-center gap-2 mt-2">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={!!mrSettings[activeMR]?.allowPITafterGuard}
              onChange={e=>setMrSettings((s:any)=>({
                ...s,[activeMR]:{
                  ...s[activeMR],
                  allowPITafterGuard: e.target.checked
                }
              }))}
            />
            Accepter <strong>Garde PIT</strong> le lendemain d’une garde sur site
          </label>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={!!mrSettings[activeMR]?.allowOHBafterGuard}
              onChange={e=>setMrSettings((s:any)=>({
                ...s,[activeMR]:{
                  ...s[activeMR],
                  allowOHBafterGuard: e.target.checked
                }
              }))}
            />
            Accepter <strong>Garde OHB</strong> le lendemain d’une garde sur site
          </label>
        </div>
      </div>

      {/* GRILLE desiderata */}
      <div className="relative overflow-auto border rounded-2xl max-h-[70vh]">
        <table className="min-w-full text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-30 bg-white px-3 py-2 text-left w-56">
                Date
              </th>
              {chosenRoles.map(r => (
                <th
                  key={r}
                  className="sticky top-0 z-20 bg-white px-3 py-2 text-left border-l whitespace-nowrap"
                >
                  {ROLES[r].abbr}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dates.map((d) => {
              const iso = fmtDateISO(d); const weekend = isWeekend(d); const row = grid[iso] || {} as Record<string, CellState>
              return (
                <tr key={iso} className={weekend?"bg-slate-50":"bg-white"}>
                  {/* Colonne Date + 3 boutons */}
                  <td className={"sticky left-0 z-[5] px-3 py-2 border-t "+(weekend?"bg-slate-50":"bg-white")}>
                    <div className="flex items-center gap-2">
                      <div className="w-24 font-medium">{fmtDateFR(d)}</div>
                      {weekend && (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-indigo-100 text-indigo-700">
                          WE
                        </span>
                      )}
                      <div className="flex gap-1 ml-2">
                        <button
                          onClick={()=>resetDate(iso)}
                          className="px-2 py-0.5 rounded border text-xs hover:bg-slate-50"
                        >
                          Réinitialiser
                        </button>

                        <button
                          onClick={()=>setRow(iso, (oldRow:any)=>{
                            const r2 = {...(oldRow||{})}
                            for (const k of Object.keys(r2)) r2[k] = 'UNAVAILABLE'
                            return r2
                          })}
                          className="px-2 py-0.5 rounded border text-xs hover:bg-slate-50"
                        >
                          Indispo
                        </button>

                        <button
                          onClick={()=>setRow(iso, (oldRow:any)=>{
                            const r2 = {...(oldRow||{})}
                            for (const k of Object.keys(r2)) {
                              if (k !== 'G_PIT') r2[k] = 'VACATION' // Chimay (sauf PIT)
                            }
                            return r2
                          })}
                          className="px-2 py-0.5 rounded border text-xs hover:bg-slate-50 text-red-600"
                        >
                          Chimay
                        </button>
                      </div>
                    </div>
                  </td>

                  {chosenRoles.map((rid) => {
                    const role = ROLES[rid];
                    const weekendSplit = weekend && (rid === 'G_HCMC' || rid === 'G_AV') && mrSettings[activeMR]?.splitWE?.[role.site]

                    // Cas split (Jour/Nuit)
                    if (weekendSplit){
                      const s = SPLIT_SUB[rid]!;
                      const dState = (row[s.day]||'IFNEEDED') as CellState;
                      const nState = (row[s.night]||'IFNEEDED') as CellState;
                      const enabled = isRoleEnabledOnDate(d, rid);

                      if (!enabled){
                        return <td key={rid} className="px-3 py-2 border-t border-l"></td>
                      }
                      return (
                        <td key={rid} className="px-3 py-2 border-t border-l">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-slate-500">Jour</span>
                              <div
                                className="transition-transform active:scale-95"
                                onClick={()=>setCellSplit(iso, rid, 'day')}
                              >
                                <Pill state={dState}/>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-slate-500">Nuit</span>
                              <div
                                className="transition-transform active:scale-95"
                                onClick={()=>setCellSplit(iso, rid, 'night')}
                              >
                                <Pill state={nState}/>
                              </div>
                            </div>
                          </div>
                        </td>
                      )
                    }

                    // Cas simple
                    const state = (row[rid]||'IFNEEDED') as CellState
                    const enabled = isRoleEnabledOnDate(d, rid)

                    if (!enabled){
                      return <td key={rid} className="px-3 py-2 border-t border-l"></td>
                    }

                    return (
                      <td key={rid} className="px-3 py-2 border-t border-l">
                        <div className="inline-flex items-center gap-2 select-none">
                          <div
                            className="transition-transform active:scale-95"
                            onClick={() => setCell(iso, rid)}
                          >
                            <Pill state={state}/>
                          </div>
                        </div>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Boutons d’actions sous la grille */}
      <div className="flex flex-wrap gap-2 text-sm">
        <button onClick={()=>exportDesiderataExcel()} className="px-3 py-1.5 rounded-lg border hover:bg-slate-50">Exporter Excel</button>
{isAdmin && ( 
        <button onClick={()=>exportSauvegarde()} className="px-3 py-1.5 rounded-lg border hover:bg-slate-50">Sauvegarder (.json)</button>
)}
        <label className="px-3 py-1.5 rounded-lg border hover:bg-slate-50 cursor-pointer">Importer…
          <input ref={fileInputRef} type="file" accept="application/json" onChange={importSauvegarde as any} className="hidden"/>
        </label>
        <span className="mx-2 opacity-30">|</span>
        <button
  onClick={()=>{ onSaveDraft(); showToast('Brouillon enregistré', 'draft') }}
  className="px-3 py-1.5 rounded-lg border hover:bg-slate-50"
>
  Enregistrer le brouillon
</button>

<button
  onClick={()=>{ onSubmit(); showToast('Desiderata soumis', 'submit') }}
  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
>
  Soumettre
</button>

      </div>
{/* Toast en bas à droite */}
{toast.tone && (
  <div
    role="status"
    aria-live="polite"
    className={
      "fixed bottom-4 right-4 z-50 rounded-lg shadow-lg px-3 py-2 text-sm " +
      (toast.tone === 'submit'
        ? "bg-emerald-600 text-white"
        : "bg-emerald-500 text-white")
    }
  >
    {toast.msg}
  </div>
)}

    </div>
  )
}

