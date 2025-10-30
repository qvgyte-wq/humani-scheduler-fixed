import React from 'react'
import { Legend, Pill, labelForState, CellState } from './Pill'
import { HelpPanel } from './HelpPanel'
import { RolePicker } from './RolePicker'
import { BuddyPicker } from './BuddyPicker'
import { RoleCounters } from './RoleCounters'
import { ROLES, SPLIT_SUB } from '../constants/roles'
import { isWeekend, fmtDateFR, fmtDateISO } from '../utils/date'

export function GridView({dates, activeMR, mrSettings, setMrSettings, grid, setCell, setCellSplit, resetDate, chosenRoles, indicators, exportDesiderataExcel, exportSauvegarde, importSauvegarde, onSaveDraft, onSubmit}:{ 
  dates: Date[]; activeMR:string; mrSettings:any; setMrSettings:Function; grid:Record<string,Record<string,CellState>>; setCell:Function; setCellSplit:Function; resetDate:Function; chosenRoles:string[]; indicators:any; exportDesiderataExcel:Function; exportSauvegarde:Function; importSauvegarde:Function; onSaveDraft:Function; onSubmit:Function;
}){
  const fileInputRef = React.useRef<HTMLInputElement|null>(null)
  const status = mrSettings[activeMR]?.status || 'draft'
  const submittedAt = mrSettings[activeMR]?.submittedAt

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
      <div className="lg:col-span-3">
        <HelpPanel/>
<Legend/>
        <div className="overflow-auto border rounded-2xl">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left w-56">Date</th>
                {chosenRoles.map(r => (<th key={r} className="px-3 py-2 text-left border-l whitespace-nowrap">{ROLES[r].label}</th>))}
              </tr>
            </thead>
            <tbody>
              {dates.map((d) => {
                const iso = fmtDateISO(d); const weekend = isWeekend(d); const row = grid[iso] || {} as Record<string, CellState>
                return (
                  <tr key={iso} className={weekend?"bg-slate-50":"bg-white"}>
                    <td className={"sticky left-0 z-10 px-3 py-2 border-t "+(weekend?"bg-slate-50":"bg-white")}>
                      <div className="flex items-center gap-2">
                        <div className="w-24 font-medium">{fmtDateFR(d)}</div>
                        {weekend && <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-indigo-100 text-indigo-700">WE</span>}
                        <button onClick={()=>resetDate(iso)} className="ml-2 px-2 py-0.5 rounded border text-xs hover:bg-slate-50">Réinitialiser</button>
                      </div>
                    </td>
                    {chosenRoles.map((rid) => {
                      const role = ROLES[rid];
                      const weekendSplit = weekend && (rid === 'G_HCMC' || rid === 'G_AV') && mrSettings[activeMR]?.splitWE?.[role.site]
                      if (weekendSplit){
                        const s = SPLIT_SUB[rid]!; const dState = (row[s.day]||'IFNEEDED') as CellState; const nState = (row[s.night]||'IFNEEDED') as CellState
                        return (
                          <td key={rid} className="px-3 py-2 border-t border-l">
                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-1">
                                <span className="text-[11px] text-slate-500">Jour</span>
                                <div className="transition-transform active:scale-95" onClick={()=>setCellSplit(iso, rid, 'day')}><Pill state={dState}/></div>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-[11px] text-slate-500">Nuit</span>
                                <div className="transition-transform active:scale-95" onClick={()=>setCellSplit(iso, rid, 'night')}><Pill state={nState}/></div>
                              </div>
                            </div>
                          </td>
                        )
                      }
                      const state = (row[rid]||'IFNEEDED') as CellState
                      return (
                        <td key={rid} className="px-3 py-2 border-t border-l">
                          <div className="inline-flex items-center gap-2 select-none">
                            <div className="transition-transform active:scale-95" onClick={() => setCell(iso, rid)}><Pill state={state}/></div>
                            <span className="text-xs text-slate-500 min-w-[6ch]">{labelForState(state)}</span>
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

        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <button onClick={()=>exportDesiderataExcel()} className="px-3 py-1.5 rounded-lg border hover:bg-slate-50">Exporter Excel</button>
          <button onClick={()=>exportSauvegarde()} className="px-3 py-1.5 rounded-lg border hover:bg-slate-50">Sauvegarder (.json)</button>
          <label className="px-3 py-1.5 rounded-lg border hover:bg-slate-50 cursor-pointer">Importer…
            <input ref={fileInputRef} type="file" accept="application/json" onChange={importSauvegarde as any} className="hidden"/>
          </label>
          <span className="mx-2 opacity-30">|</span>
          <button onClick={()=>onSaveDraft()} className="px-3 py-1.5 rounded-lg border hover:bg-slate-50">Enregistrer le brouillon</button>
          <button onClick={()=>onSubmit()} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">Soumettre</button>
        </div>
      </div>

      <div className="lg:col-span-1 space-y-4">
        <div className="p-4 border rounded-2xl shadow-sm bg-slate-50/60">
          <div className="font-semibold mb-2">Paramètres personnels — <span className="text-indigo-700">{activeMR}</span></div>
          <div className="text-xs mb-2">
            Statut : {status === 'submitted' ? <span className="text-emerald-700">Soumis</span> : <span className="text-slate-500">Brouillon</span>}
            {submittedAt && <span className="text-slate-400"> — {submittedAt}</span>}
          </div>
          <RolePicker activeMR={activeMR} mrSettings={mrSettings} setMrSettings={setMrSettings} />
          <label className="flex items-center gap-2 mt-2"><input type="checkbox" className="accent-blue-600" checked={!!mrSettings[activeMR]?.splitWE?.HCMC} onChange={e=>setMrSettings((s:any)=>({...s,[activeMR]:{...s[activeMR], splitWE:{...s[activeMR].splitWE, HCMC:e.target.checked}}}))}/> Diviser mes gardes WE <strong>HCMC</strong></label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-blue-600" checked={!!mrSettings[activeMR]?.splitWE?.AV} onChange={e=>setMrSettings((s:any)=>({...s,[activeMR]:{...s[activeMR], splitWE:{...s[activeMR].splitWE, AV:e.target.checked}}}))}/> Diviser mes gardes WE <strong>AV</strong></label>
          <div className="mt-2">
            <div className="text-xs text-slate-500 mb-1">Co-garde HCMC (0–3)</div>
            <BuddyPicker activeMR={activeMR} mrSettings={mrSettings} setMrSettings={setMrSettings} />
          </div>
        </div>

        <div className="p-4 border rounded-2xl shadow-sm bg-slate-50/60">
          <div className="font-semibold mb-2">Mes indicateurs</div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between"><span>Heures Urgences</span><strong>{indicators.heuresUrgences} h</strong></div>
            <div className="flex items-center justify-between text-slate-600"><span>OHB (gardes)</span><span>{indicators.ohbCount}</span></div>
            <div className="flex items-center justify-between text-slate-600"><span>PIT (gardes)</span><span>{indicators.pitCount}</span></div>
          </div>
          <div className="mt-3">
            <div className="font-medium text-sm mb-1">Répartition par rôle/site</div>
            <RoleCounters indicators={indicators} />
          </div>
        </div>
      </div>
    </div>
  )
}
