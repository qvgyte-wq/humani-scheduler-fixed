import React, { useEffect, useState } from 'react'
import { AdminConflictsV1 } from './AdminConflictsV1'
import { AdminSurveillance } from './AdminSurveillance'

type Props = {
  mrSettings:any
  setMrSettings:(updater:(prev:any)=>any)=>void
  gridsByMR:any
  dates:Date[]
  // optionnels : si le parent ne les fournit pas, on gère un état interne persistant
  assignDraft?: Record<string, Record<string, string[]>>
  setAssignDraft?: (v:any)=>void
  adminCfg?: any
}

const DEFAULT_CFG = {
  includeDrafts: true,       // inclure les médecins en "brouillon" parmi les candidats
  weightWant: 50,            // poids "Je veux"
  weightIfNeeded: 15,        // poids "Si besoin"
  weekendBonus: 15,          // bonus weekend
  fridayBonus: 0,            // bonus vendredi
  weekdayBonus: 0,           // bonus jours semaine (lun-jeu)
  windowDays: 14,            // fenêtre anti-bloc (répartition sur ~2 semaines)
  antiBlockPenaltyPer: 12,   // pénalité par garde autour pour lisser
}

export function AdminView(props:Props){
  const [tab, setTab] = useState<'conflicts'|'surv'>('surv')

  // Fallback interne si le parent n’injecte pas assignDraft/setAssignDraft
  const [internalAssignDraft, setInternalAssignDraft] = useState<Record<string, Record<string, string[]>>>(() => {
    try {
      const s = localStorage.getItem('humani-assign-draft')
      if (s) return JSON.parse(s)
    } catch {}
    return {}
  })
  useEffect(() => {
    // On ne persiste en localStorage que si on utilise l’état interne
    if (!props.assignDraft) {
      try { localStorage.setItem('humani-assign-draft', JSON.stringify(internalAssignDraft)) } catch {}
    }
  }, [internalAssignDraft, props.assignDraft])

  const assignDraft = props.assignDraft ?? internalAssignDraft
  const setAssignDraft = props.setAssignDraft ?? setInternalAssignDraft

  const adminCfg = { ...DEFAULT_CFG, ...(props.adminCfg || {}) }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={()=>setTab('conflicts')}
          className={'px-3 py-1.5 rounded-lg border ' + (tab==='conflicts'?'bg-slate-900 text-white border-slate-900':'bg-white hover:bg-slate-50')}
        >
          Conflits & Attribution
        </button>
        <button
          onClick={()=>setTab('surv')}
          className={'px-3 py-1.5 rounded-lg border ' + (tab==='surv'?'bg-slate-900 text-white border-slate-900':'bg-white hover:bg-slate-50')}
        >
          Surveillance
        </button>
      </div>

      {tab==='conflicts'
        ? (
          <AdminConflictsV1
            mrSettings={props.mrSettings}
            gridsByMR={props.gridsByMR}
            dates={props.dates}
            assignDraft={assignDraft}
            setAssignDraft={setAssignDraft}
            adminCfg={adminCfg}
          />
        )
        : (
          <AdminSurveillance
            mrSettings={props.mrSettings}
            gridsByMR={props.gridsByMR}
            dates={props.dates}
            setMrSettings={props.setMrSettings}
          />
        )
      }
    </div>
  )
}

