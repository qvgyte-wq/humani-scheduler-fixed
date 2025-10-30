import React from 'react'
import { ROLE_IDS, ROLES } from '../../constants/roles'

type Caps = { gardesMax:number; renfortH:number; renfortAV:number; renfortC:number; tardifMax:number }
type PeriodQuotas = Record<string, {min?:number; max?:number}>

type Props = {
  name: string
  initial: any // mrSettings[name]
  onClose: () => void
  onSave: (patch: {rolesAdminBase:string[]; caps:Caps; periodQuotas:PeriodQuotas; isActive:boolean; applyBaseToCurrent:boolean}) => void
}

function abbr(rid:string){
  switch(rid){
    case 'G_HCMC': return 'G HCMC'
    case 'G_AV':   return 'G AV'
    case 'G_C':    return 'G C'
    case 'R_HCMC': return 'R HCMC'
    case 'R_AV':   return 'R AV'
    case 'R_C':    return 'R C'
    case 'T_HCMC': return 'T HCMC'
    case 'G_OHB':  return 'G OHB'
    case 'G_PIT':  return 'G PIT'
    case 'G_HCMC_WE_J': return 'G HCMC (J)'
    case 'G_HCMC_WE_N': return 'G HCMC (N)'
    case 'G_AV_WE_J':   return 'G AV (J)'
    case 'G_AV_WE_N':   return 'G AV (N)'
    default: return rid
  }
}

const PERIOD_QUOTA_ROLES = ['G_HCMC','G_AV','G_C','R_HCMC','R_AV','R_C','T_HCMC'] as const

export function AdminEditPanel({ name, initial, onClose, onSave }: Props){
  const startBase = (initial?.rolesAdminBase ?? initial?.rolesDefault ?? []) as string[]
  const [rolesAdminBase, setRolesAdminBase] = React.useState<string[]>([...new Set(startBase)])
  const [isActive, setIsActive] = React.useState<boolean>(initial?.isActive !== false)
  const [applyBaseToCurrent, setApplyBaseToCurrent] = React.useState<boolean>(false)

  const caps0: Caps = { gardesMax:4, renfortH:2, renfortAV:2, renfortC:7, tardifMax:5 }
  const [caps, setCaps] = React.useState<Caps>({ ...caps0, ...(initial?.caps||{}) })

  const [periodQuotasAdmin, setPeriodQuotasAdmin] = React.useState<Record<string, {min:number}>>(()=>{
  const legacy = initial?.periodQuotas || {}
  const admin = initial?.periodQuotasAdmin || {}
  const out: Record<string, {min:number}> = {}
  ;['G_HCMC','G_AV','G_C','R_HCMC','R_AV','R_C','T_HCMC'].forEach(rid=>{
    const minLegacy = legacy?.[rid]?.min
    const minAdmin  = admin?.[rid]?.min
    out[rid] = { min: (minAdmin ?? minLegacy ?? 3) }
  })
  return out
})

  const toggleRole = (rid:string, checked:boolean) => {
    setRolesAdminBase(prev=>{
      const s = new Set(prev)
      if (checked) s.add(rid); else s.delete(rid)
      return Array.from(s)
    })
  }

  const setCap = (key: keyof Caps, v:number) => {
    let min=1, max=999
    if (key==='gardesMax') { min=1; max=4 }
    if (key==='renfortH')  { min=1; max=2 }
    if (key==='renfortAV') { min=1; max=2 }
    if (key==='renfortC')  { min=1; max=7 }
    if (key==='tardifMax') { min=1; max=5 }
    const val = Math.max(min, Math.min(max, Math.floor(v||0)))
    setCaps(prev => ({...prev, [key]: val}))
  }

  const setQuota = (rid:string, field:'min'|'max', v:number) => {
    setPeriodQuotas(prev=>{
      const q = { ...(prev[rid]||{}) }
      const val = Math.max(0, Math.floor(v||0))
      q[field] = val
      // règle: min par défaut 3 pour G/R/T, max >= min
      const minDef = 3
      const mm = q.min ?? minDef
      const mx = q.max ?? Math.max(mm, 12)
      if (field==='min' && (q.max ?? mx) < val) q.max = val
      if (field==='max' && val < (q.min ?? mm)) q.min = val
      return { ...prev, [rid]: q }
    })
  }

return (
  <div className="fixed inset-0 z-50 flex">
    {/* overlay derrière */}
    <div className="absolute inset-0 bg-black/30 z-10" onClick={onClose} />

    {/* panneau au-dessus de l’overlay */}
    <div
      className="relative z-20 ml-auto h-full w-full max-w-3xl bg-white shadow-xl border-l overflow-auto"
      onClick={(e)=>e.stopPropagation()}
    >
      <div className="p-4 border-b sticky top-0 bg-white z-10 flex items-center justify-between">
        <div className="font-semibold">Éditer — <span className="text-indigo-700">{name}</span></div>
        <button onClick={onClose} className="px-2 py-1 rounded-lg border hover:bg-slate-50">Fermer</button>
      </div>

        <div className="p-4 space-y-6">
          {/* Activation */}
          <div className="p-3 border rounded-2xl">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" className="accent-blue-600" checked={isActive} onChange={e=>setIsActive(e.target.checked)} />
              Actif sur la période
            </label>
          </div>

          {/* Rôles base admin */}
          <div className="p-3 border rounded-2xl">
            <div className="font-medium mb-2">Rôles (base admin)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm">
              {ROLE_IDS.map(rid=>(
                <label key={rid} title={ROLES[rid]?.label || rid} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="accent-blue-600"
                    checked={rolesAdminBase.includes(rid)}
                    onChange={e=>toggleRole(rid, e.target.checked)}
                  />
                  {abbr(rid)}
                </label>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 mt-3">
              <input type="checkbox" className="accent-blue-600" checked={applyBaseToCurrent} onChange={e=>setApplyBaseToCurrent(e.target.checked)} />
              Appliquer aussi ces rôles comme <strong>actuels</strong> (remplace les rôles du médecin)
            </label>
          </div>

          {/* Plafonds hebdo */}
          <div className="p-3 border rounded-2xl">
            <div className="font-medium mb-2">Plafonds hebdomadaires</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <FieldCap label="Gardes (1–4)" value={caps.gardesMax} onChange={v=>setCap('gardesMax',v)} />
              <FieldCap label="Renfort HCMC (1–2)" value={caps.renfortH} onChange={v=>setCap('renfortH',v)} />
              <FieldCap label="Renfort AV (1–2)" value={caps.renfortAV} onChange={v=>setCap('renfortAV',v)} />
              <FieldCap label="Renfort C (1–7)" value={caps.renfortC} onChange={v=>setCap('renfortC',v)} />
              <FieldCap label="Tardif HCMC (1–5)" value={caps.tardifMax} onChange={v=>setCap('tardifMax',v)} />
            </div>
          </div>

         {/* Quotas période (min admin) */}
<div className="p-3 border rounded-2xl">
  <div className="font-medium mb-2">Quotas période — <span className="text-slate-600">minimum admin par rôle</span></div>
  <div className="grid grid-cols-1 gap-2 text-sm">
    {['G_HCMC','G_AV','G_C','R_HCMC','R_AV','R_C','T_HCMC'].map(rid=>{
      const q = periodQuotasAdmin[rid] || {min:3}
      return (
        <div key={rid} className="flex items-center justify-between gap-3">
          <div title={ROLES[rid]?.label}>{abbr(rid)}</div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Min admin</span>
            <input
              type="number"
              className="w-16 border rounded px-2 py-1"
              min={0}
              value={q.min}
              onChange={e=>{
                const v = Math.max(0, Math.floor(Number(e.target.value)||0))
                setPeriodQuotasAdmin(prev=>({ ...prev, [rid]: { min: v } }))
              }}
            />
          </div>
        </div>
      )
    })}
  </div>
  <div className="text-xs text-slate-500 mt-1">
    * Le médecin ne pourra pas descendre en dessous de ce minimum. Pas de “max” période, les plafonds se font à la semaine.
  </div>
</div>


          <div className="flex items-center gap-2">
            <button
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={()=> onSave({ rolesAdminBase, caps, periodQuotas: periodQuotasAdmin, isActive, applyBaseToCurrent })}
            >
              Enregistrer
            </button>
            <button className="px-3 py-1.5 rounded-lg border hover:bg-slate-50" onClick={onClose}>Annuler</button>
          </div>
        </div>
      </div>
    </div>
  )
}

function FieldCap({label, value, onChange}:{label:string; value:number; onChange:(v:number)=>void}){
  return (
    <label className="flex items-center justify-between gap-2">
      <span>{label}</span>
      <input type="number" className="w-16 border rounded px-2 py-1" value={value} onChange={e=>onChange(Number(e.target.value))}/>
    </label>
  )
}
