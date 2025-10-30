import React from 'react'
import { ROLES, DISPLAY_ROLE_IDS } from '../constants/roles'
import { isAdminSession } from '../utils/auth'

type Props = {
  activeMR: string
  mrSettings: any
  setMrSettings: (updater: (prev: any) => any) => void
}

export function RolePicker({ activeMR, mrSettings, setMrSettings }: Props) {
  const s = mrSettings[activeMR] || {}
  const isAdmin = isAdminSession()

  // ---- Rôles cochables (activés par défaut pour ce médecin)
  const toggleRole = (rid: string, checked: boolean) => {
    setMrSettings((prev: any) => {
      const cur = prev[activeMR] || {}
      const base = new Set(cur.rolesDefault || [])
      if (checked) base.add(rid)
      else base.delete(rid)
      return { ...prev, [activeMR]: { ...cur, rolesDefault: Array.from(base) } }
    })
  }

  // ---- Quotas par période (le médecin ne peut PAS descendre sous le min admin)
  const setQuotaPeriod = (rid: string, val: number) => {
    setMrSettings(prev => {
      const cur = prev[activeMR] || {}
      const baseMin = Math.max(0, Number(cur?.periodQuotasBase?.[rid] ?? 0))
      const v = Math.max(baseMin, Math.floor(Number(val) || 0))
      return {
        ...prev,
        [activeMR]: {
          ...cur,
          periodQuotas: { ...(cur.periodQuotas || {}), [rid]: v },
        },
      }
    })
  }

  // ---- Minima admin par période (modifiable SEULEMENT côté admin)
  const setBaseMin = (rid: string, val: number) => {
    if (!isAdmin) return
    setMrSettings(prev => {
      const cur = prev[activeMR] || {}
      const m = Math.max(0, Math.floor(Number(val) || 0))
      const newBase = { ...(cur.periodQuotasBase || {}), [rid]: m }
      // Ajuste aussi la valeur côté médecin si elle devient < baseMin
      const currentUserVal = Math.max(m, (cur.periodQuotas?.[rid] ?? m))
      return {
        ...prev,
        [activeMR]: {
          ...cur,
          periodQuotasBase: newBase,
          periodQuotas: { ...(cur.periodQuotas || {}), [rid]: currentUserVal },
        },
      }
    })
  }

  // ---- Plafonds hebdo (bornés, démarrent à 1)
  const setWeekly = (
    key: 'gardesMax' | 'renfortH' | 'renfortAV' | 'tardifMax',
    val: number
  ) => {
    const ranges = {
      gardesMax: [1, 4],
      renfortH: [1, 2],
      renfortAV: [1, 2],
      // Renfort C supprimé du produit, on ne l’expose plus ici
      tardifMax: [1, 5],
    } as const
    const [min, max] = ranges[key]
    const v = Math.min(max, Math.max(min, Math.floor(Number(val) || min)))
    setMrSettings(prev => ({
      ...prev,
      [activeMR]: {
        ...(prev[activeMR] || {}),
        weeklyCaps: {
          ...((prev[activeMR] || {}).weeklyCaps || {}),
          [key]: v,
        },
      },
    }))
  }

  return (
    <div className="space-y-4">
      {/* Rôles activés */}
      <div>
        <div className="font-medium mb-1">Rôles activés</div>
        <div className="grid grid-cols-1 gap-1 text-sm">
          {DISPLAY_ROLE_IDS.map(rid => (
            <label key={rid} className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-blue-600"
                checked={!!(s.rolesDefault || []).includes(rid)}
                onChange={e => toggleRole(rid, e.target.checked)}
              />
              {ROLES[rid].label /* ex: "Garde Marie Curie (G HCMC)" */}
            </label>
          ))}
        </div>
      </div>

      {/* Quotas par période */}
      <div>
        <div className="font-medium mb-1">Quotas par période</div>
        <div className="grid grid-cols-1 gap-2">
          {DISPLAY_ROLE_IDS.map(rid => {
            const baseMin = s.periodQuotasBase?.[rid] ?? 0
            const val = s.periodQuotas?.[rid] ?? baseMin
            return (
              <div key={rid} className="flex items-center justify-between gap-3">
                <div className="text-sm w-64">{ROLES[rid].label}</div>

                {isAdmin && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Min admin</span>
                    <input
                      type="number"
                      min={0}
                      className="w-20 border rounded px-2 py-1"
                      value={baseMin}
                      onChange={e => setBaseMin(rid, Number(e.target.value))}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Médecin</span>
                  <input
                    type="number"
                    min={baseMin}
                    className="w-20 border rounded px-2 py-1"
                    value={val}
                    onChange={e => setQuotaPeriod(rid, Number(e.target.value))}
                  />
                  <span className="text-slate-400">(min {baseMin})</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Plafonds hebdomadaires */}
      <div>
        <div className="font-medium mb-1">Plafonds hebdomadaires</div>
        <div className="grid grid-cols-1 gap-2 text-sm">
          <Range
            label="Gardes (1–4)"
            value={s.weeklyCaps?.gardesMax ?? 1}
            min={1}
            max={4}
            onChange={v => setWeekly('gardesMax', v)}
          />
          <Range
            label="Renfort Marie Curie (1–2)"
            value={s.weeklyCaps?.renfortH ?? 1}
            min={1}
            max={2}
            onChange={v => setWeekly('renfortH', v)}
          />
          <Range
            label="Renfort Vésale (1–2)"
            value={s.weeklyCaps?.renfortAV ?? 1}
            min={1}
            max={2}
            onChange={v => setWeekly('renfortAV', v)}
          />
          <Range
            label="Tardif Marie Curie (1–5)"
            value={s.weeklyCaps?.tardifMax ?? 1}
            min={1}
            max={5}
            onChange={v => setWeekly('tardifMax', v)}
          />
        </div>
      </div>
    </div>
  )
}

function Range({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="text-sm">{label}</div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-slate-500 w-5 text-right">{min}</span>
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="w-40"
        />
        <span className="text-[11px] text-slate-500 w-5">{max}</span>
        <div className="px-2 py-1 rounded border text-sm w-10 text-center">{value}</div>
      </div>
    </div>
  )
}
