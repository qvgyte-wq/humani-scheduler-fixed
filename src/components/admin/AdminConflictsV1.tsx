import React, { useState } from "react";
import { fmtDateISO } from "../../utils/date";
import { planSchedule } from "../../engine/planner";
import { ALGO_ROLE_IDS } from "../../engine/compat";
import { ROLES } from "../../constants/roles";

export function AdminConflictsV1({
  dates, mrSettings, gridsByMR, assignDraft, setAssignDraft, adminCfg
}:{
  dates: Date[];
  mrSettings:any;
  gridsByMR:any;
  assignDraft:any;
  setAssignDraft:(v:any)=>void;
  adminCfg:any;
}){
  const [report, setReport] = useState<any>(null);

  function runPlanner(){
    const res = planSchedule(dates, mrSettings, gridsByMR, adminCfg);
    setAssignDraft(res.assign);
    setReport(res.report);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={runPlanner} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white">
          Attribuer (toute période)
        </button>
      </div>

      {/* === RAPPORT DÉTAILLÉ === */}
      {report && (
        <div className="p-4 border rounded-2xl bg-white space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm text-slate-600">
              <span className="font-semibold">Seed:</span> {report.seed}
            </div>
            <div className="text-sm text-slate-600">
              <span className="font-semibold">Swaps:</span> {report.swapsDone ?? 0}
            </div>
          </div>

          {/* Contexte part équitable */}
          <details open className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">Contexte — Part équitable par rôle</summary>
            <div className="mt-2 overflow-auto">
              <table className="min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="px-2 py-1 border-b">Rôle</th>
                    <th className="px-2 py-1 border-b">Slots totaux</th>
                    <th className="px-2 py-1 border-b">Actifs</th>
                    <th className="px-2 py-1 border-b">Fair share (ceil)</th>
                  </tr>
                </thead>
                <tbody>
                  {ALGO_ROLE_IDS.map(r => (
                    <tr key={r}>
                      <td className="px-2 py-1 border-b">{ROLES[r]?.label || r}</td>
                      <td className="px-2 py-1 border-b">{report.perRoleTotalSlots?.[r] ?? "-"}</td>
                      <td className="px-2 py-1 border-b">{report.perRoleActiveCount?.[r] ?? "-"}</td>
                      <td className="px-2 py-1 border-b">{report.fairShareCeil?.[r] ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          {/* WANT non servis */}
          <details className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">
              WANT non servis ({report.wantNotServed?.length || 0})
            </summary>
            {(report.wantNotServed?.length || 0) === 0 ? (
              <div className="mt-2 text-sm text-slate-500">Aucun.</div>
            ) : (
              <ul className="mt-2 list-disc ml-5 text-sm">
                {report.wantNotServed.map((x:any, i:number)=>(
                  <li key={i}>
                    <span className="font-medium">{x.doctor}</span> — {x.dateISO} — {ROLES[x.role]?.label || x.role}
                    {x.reason ? <> : <span className="text-slate-500">{x.reason}</span></> : null}
                  </li>
                ))}
              </ul>
            )}
          </details>

          {/* Slots non pourvus */}
          <details className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">
              Slots non pourvus ({report.unfilled?.length || 0})
            </summary>
            {(report.unfilled?.length || 0) === 0 ? (
              <div className="mt-2 text-sm text-slate-500">Aucun.</div>
            ) : (
              <div className="mt-2 space-y-2">
                {report.unfilled.map((x:any, i:number)=>(
                  <div key={i} className="text-sm">
                    <div>
                      <span className="font-medium">{x.dateISO}</span> — {ROLES[x.role]?.label || x.role}
                    </div>
                    <div className="text-slate-600">Raison : {x.reason}</div>
                    {x.tried && x.tried.length > 0 && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-slate-500">Détails des tentatives</summary>
                        <ul className="list-disc ml-5">
                          {x.tried.map((t:string, j:number)=><li key={j}>{t}</li>)}
                        </ul>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            )}
          </details>

          {/* Minima non atteints */}
          <details className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">
              Minima non atteints ({report.unmetMin?.length || 0})
            </summary>
            {(report.unmetMin?.length || 0) === 0 ? (
              <div className="mt-2 text-sm text-slate-500">Aucun.</div>
            ) : (
              <ul className="mt-2 list-disc ml-5 text-sm">
                {report.unmetMin.map((x:any, i:number)=>(
                  <li key={i}>{x.doctor} — {ROLES[x.role]?.label || x.role} : manque {x.need}</li>
                ))}
              </ul>
            )}
          </details>

          {/* Swaps réalisés */}
          <details className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">
              Swaps effectués ({report.swaps?.length || 0})
            </summary>
            {(report.swaps?.length || 0) === 0 ? (
              <div className="mt-2 text-sm text-slate-500">Aucun.</div>
            ) : (
              <ul className="mt-2 list-disc ml-5 text-sm">
                {report.swaps.map((s:any, i:number)=>(
                  <li key={i}>
                    {s.iso} — {ROLES[s.role]?.label || s.role} : {s.from} ➜ <span className="font-medium">{s.to}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>

          {/* Timeline des décisions */}
          <details className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">
              Timeline des décisions ({report.logs?.length || 0})
            </summary>
            {(report.logs?.length || 0) === 0 ? (
              <div className="mt-2 text-sm text-slate-500">Aucune entrée.</div>
            ) : (
              <div className="mt-2 overflow-auto">
                <table className="min-w-[700px] text-sm">
                  <thead>
                    <tr className="text-left">
                      <th className="px-2 py-1 border-b">Étape</th>
                      <th className="px-2 py-1 border-b">Date</th>
                      <th className="px-2 py-1 border-b">Rôle</th>
                      <th className="px-2 py-1 border-b">Candidats (score / tier)</th>
                      <th className="px-2 py-1 border-b">Choisi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.logs.map((l:any, i:number)=>(
                      <tr key={i}>
                        <td className="px-2 py-1 border-b">{l.stage}</td>
                        <td className="px-2 py-1 border-b">{l.dateISO}</td>
                        <td className="px-2 py-1 border-b">{ROLES[l.role]?.label || l.role}</td>
                        <td className="px-2 py-1 border-b">
                          <div className="space-y-1">
                            {(l.considered||[]).map((c:any, j:number)=>(
                              <div key={j}>
                                {c.doctor} — <span className="tabular-nums">{Math.round(c.score*100)/100}</span> <span className="text-slate-500">({c.tier})</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-2 py-1 border-b font-medium">{l.picked || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>

          {/* Totaux par médecin (par rôle) */}
          <details className="rounded-lg border p-3 bg-slate-50">
            <summary className="cursor-pointer font-semibold">Totaux par médecin (par rôle)</summary>
            <div className="mt-2 overflow-auto">
              <table className="min-w-[700px] text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="px-2 py-1 border-b">Médecin</th>
                    {ALGO_ROLE_IDS.map(r=>(
                      <th key={r} className="px-2 py-1 border-b">{ROLES[r]?.abbr || r}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(report.totalsByDoctor||{}).map((name)=>(
                    <tr key={name}>
                      <td className="px-2 py-1 border-b font-medium">{name}</td>
                      {ALGO_ROLE_IDS.map(r=>(
                        <td key={r} className="px-2 py-1 border-b">
                          {report.totalsByDoctor?.[name]?.[r] ?? 0}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}

      {/* === APERÇU BROUILLON === */}
      {assignDraft && (
        <div className="overflow-auto border rounded-2xl bg-white">
          <table className="min-w-full text-sm">
            <thead>
              <tr>
                <th className="px-2 py-1 text-left">Date</th>
                {ALGO_ROLE_IDS.map(r => <th key={r} className="px-2 py-1 text-left">{ROLES[r].abbr}</th>)}
              </tr>
            </thead>
            <tbody>
              {dates.map(d=>{
                const iso = fmtDateISO(d);
                const row = assignDraft?.[iso]||{};
                return (
                  <tr key={iso}>
                    <td className="px-2 py-1 border-t">{iso}</td>
                    {ALGO_ROLE_IDS.map(r=>(
                      <td key={r} className="px-2 py-1 border-t">{row[r]||''}</td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
