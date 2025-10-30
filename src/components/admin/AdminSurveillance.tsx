import React, { useMemo } from 'react'
import { DISPLAY_ROLE_IDS, ROLES } from '../../constants/roles'

type Props = {
  mrSettings: any
  setMrSettings: (updater: (prev: any) => any) => void
  gridsByMR: any
  dates: Date[]
}

/**
 * Helpers
 */
function classes(...xs: (string | false | null | undefined)[]) {
  return xs.filter(Boolean).join(' ')
}
function fmtBadge(list: string[]) {
  if (!list?.length) return <span className="text-slate-400">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((rid) => (
        <span
          key={rid}
          className="px-1.5 py-0.5 rounded-full border bg-slate-50 text-slate-700 text-xs"
          title={ROLES[rid]?.labelFull}
        >
          {ROLES[rid]?.abbr ?? rid}
        </span>
      ))}
    </div>
  )
}

export function AdminSurveillance({ mrSettings, setMrSettings }: Props) {
  const names = useMemo(() => Object.keys(mrSettings || {}).sort(), [mrSettings])

  function ensureDefaults(name: string) {
    const s = mrSettings[name] || {}
    const rolesDefault: string[] =
      Array.isArray(s.rolesDefault) && s.rolesDefault.length
        ? s.rolesDefault
        : ['G_HCMC', 'G_AV', 'R_HCMC', 'R_AV', 'T_HCMC', 'G_OHB', 'G_PIT']

    // Rôles actuels = base admin + overrides du médecin
    const rolesOverride: string[] = Array.isArray(s.rolesOverride) ? s.rolesOverride : []
    const actualSet = new Set<string>([...rolesDefault, ...rolesOverride])
    const rolesActual = Array.from(actualSet)

    // Minima par période : 3 partout (incluant R_HCMC)
    const perRoleMin = DISPLAY_ROLE_IDS.reduce((acc: any, rid) => {
      acc[rid] = Math.max(3, s?.periodQuotas?.perRoleMin?.[rid] ?? 3)
      return acc
    }, {} as Record<string, number>)

    // Plafonds hebdo : bornés à min=1
    const weeklyCaps = {
      gardesMax: Math.max(1, s?.weeklyCaps?.gardesMax ?? 1),
      renfortH: Math.max(1, s?.weeklyCaps?.renfortH ?? 1),
      renfortAV: Math.max(1, s?.weeklyCaps?.renfortAV ?? 1),
      renfortC: Math.max(1, s?.weeklyCaps?.renfortC ?? 1),
      tardifMax: Math.max(1, s?.weeklyCaps?.tardifMax ?? 1),
    }

    // Indispo max par période : 60 (fixe)
    const maxIndispo = s?.maxIndispoPerPeriod ?? 60

    return {
      ...s,
      isActive: s?.isActive !== false,
      status: s?.status ?? 'draft',
      submittedAt: s?.submittedAt ?? null,
      rolesDefault,
      rolesOverride,
      rolesActual,
      periodQuotas: { perRoleMin },
      weeklyCaps,
      maxIndispoPerPeriod: maxIndispo,
    }
  }

  function toggleActive(name: string) {
    setMrSettings((prev) => ({
      ...prev,
      [name]: { ...ensureDefaults(name), isActive: !ensureDefaults(name).isActive },
    }))
  }

  function toggleRoleDefault(name: string, rid: string, checked: boolean) {
    setMrSettings((prev) => {
      const s = ensureDefaults(name)
      const base = new Set<string>(s.rolesDefault)
      if (checked) base.add(rid)
      else base.delete(rid)
      // recalcul des "actuels"
      const actual = new Set<string>([...base, ...s.rolesOverride])
      return {
        ...prev,
        [name]: { ...s, rolesDefault: Array.from(base), rolesActual: Array.from(actual) },
      }
    })
  }

  function onMinimaChange(name: string, rid: string, val: number) {
    const v = Number.isFinite(val) ? Math.max(3, Math.floor(val)) : 3
    setMrSettings((prev) => {
      const s = ensureDefaults(name)
      const perRoleMin = { ...s.periodQuotas.perRoleMin, [rid]: v }
      return { ...prev, [name]: { ...s, periodQuotas: { perRoleMin } } }
    })
  }

  function onWeeklyCapChange(name: string, key: 'gardesMax' | 'renfortH' | 'renfortAV' | 'renfortC' | 'tardifMax', val: number) {
    const v = Number.isFinite(val) ? Math.max(1, Math.floor(val)) : 1
    setMrSettings((prev) => {
      const s = ensureDefaults(name)
      const weeklyCaps = { ...s.weeklyCaps, [key]: v }
      return { ...prev, [name]: { ...s, weeklyCaps } }
    })
  }

  return (
    <div className="space-y-4">
      {/* Filtres (placeholder simple) */}
      <div className="p-4 border rounded-2xl shadow-sm bg-slate-50/60 flex flex-wrap gap-3 items-end">
        <div className="text-sm text-slate-600">
          <strong>Surveillance</strong> — activer/désactiver, éditer rôles de base, minima période (≥3), plafonds hebdo (≥1), statut de soumission.
        </div>
      </div>

      <div className="overflow-auto border rounded-2xl">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-3 py-2 text-left">Médecin</th>
              <th className="px-3 py-2 text-left">Actif</th>
              <th className="px-3 py-2 text-left">Rôles de base (admin)</th>
              <th className="px-3 py-2 text-left">Rôles actuels (médecin)</th>
              <th className="px-3 py-2 text-left">Δ Modifs</th>
              <th className="px-3 py-2 text-left">Minima par période</th>
              <th className="px-3 py-2 text-left">Plafonds hebdo</th>
              <th className="px-3 py-2 text-left">Soumission</th>
            </tr>
          </thead>
          <tbody>
            {names.map((name) => {
              const s = ensureDefaults(name)

              const base = new Set<string>(s.rolesDefault)
              const actual = new Set<string>(s.rolesActual)
              const added = Array.from(actual).filter((r) => !base.has(r))
              const removed = Array.from(base).filter((r) => !actual.has(r))

              return (
                <tr key={name} className="odd:bg-white even:bg-slate-50/40 align-top">
                  <td className="px-3 py-2 font-medium">{name}</td>

                  {/* Actif */}
                  <td className="px-3 py-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="accent-blue-600"
                        checked={!!s.isActive}
                        onChange={() => toggleActive(name)}
                      />
                      <span>{s.isActive ? 'Actif' : 'Exclu'}</span>
                    </label>
                  </td>

                  {/* Rôles de base (admin) — checkboxes */}
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      {DISPLAY_ROLE_IDS.map((rid) => (
                        <label key={rid} className="inline-flex items-center gap-1 border rounded-lg px-1.5 py-0.5 bg-white">
                          <input
                            type="checkbox"
                            className="accent-blue-600"
                            checked={s.rolesDefault.includes(rid)}
                            onChange={(e) => toggleRoleDefault(name, rid, e.target.checked)}
                          />
                          <span title={ROLES[rid]?.labelFull}>{ROLES[rid]?.abbr ?? rid}</span>
                        </label>
                      ))}
                    </div>
                  </td>

                  {/* Rôles actuels (médecin) — read-only (base ∪ overrides) */}
                  <td className="px-3 py-2">{fmtBadge(s.rolesActual)}</td>

                  {/* Différences */}
                  <td className="px-3 py-2">
                    <div className="space-y-1">
                      <div>
                        <span className="text-xs text-slate-500 mr-1">Ajouts</span>
                        {added.length ? (
                          <div className="flex flex-wrap gap-1">
                            {added.map((rid) => (
                              <span key={rid} className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs" title={ROLES[rid]?.labelFull}>
                                + {ROLES[rid]?.abbr ?? rid}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 mr-1">Retraits</span>
                        {removed.length ? (
                          <div className="flex flex-wrap gap-1">
                            {removed.map((rid) => (
                              <span key={rid} className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs" title={ROLES[rid]?.labelFull}>
                                − {ROLES[rid]?.abbr ?? rid}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Minima période (≥3) */}
                  <td className="px-3 py-2">
                    <div className="grid grid-cols-2 gap-2">
                      {DISPLAY_ROLE_IDS.map((rid) => (
                        <label key={rid} className="text-xs">
                          <div className="text-slate-500 mb-1" title={ROLES[rid]?.labelFull}>
                            {ROLES[rid]?.abbr ?? rid}
                          </div>
                          <input
                            type="number"
                            min={3}
                            className="w-20 border rounded-lg px-2 py-1"
                            value={s.periodQuotas.perRoleMin[rid] ?? 3}
                            onChange={(e) => onMinimaChange(name, rid, Number(e.target.value))}
                          />
                        </label>
                      ))}
                    </div>
                  </td>

                  {/* Plafonds hebdo (min=1) */}
                  <td className="px-3 py-2">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Gardes</span>
                        <input
                          type="number"
                          min={1}
                          className="w-16 border rounded-lg px-2 py-1"
                          value={s.weeklyCaps.gardesMax}
                          onChange={(e) => onWeeklyCapChange(name, 'gardesMax', Number(e.target.value))}
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">R HCMC</span>
                        <input
                          type="number"
                          min={1}
                          className="w-16 border rounded-lg px-2 py-1"
                          value={s.weeklyCaps.renfortH}
                          onChange={(e) => onWeeklyCapChange(name, 'renfortH', Number(e.target.value))}
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">R AV</span>
                        <input
                          type="number"
                          min={1}
                          className="w-16 border rounded-lg px-2 py-1"
                          value={s.weeklyCaps.renfortAV}
                          onChange={(e) => onWeeklyCapChange(name, 'renfortAV', Number(e.target.value))}
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">R C</span>
                        <input
                          type="number"
                          min={1}
                          className="w-16 border rounded-lg px-2 py-1"
                          value={s.weeklyCaps.renfortC}
                          onChange={(e) => onWeeklyCapChange(name, 'renfortC', Number(e.target.value))}
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">T HCMC</span>
                        <input
                          type="number"
                          min={1}
                          className="w-16 border rounded-lg px-2 py-1"
                          value={s.weeklyCaps.tardifMax}
                          onChange={(e) => onWeeklyCapChange(name, 'tardifMax', Number(e.target.value))}
                        />
                      </label>
                      <div className="text-[11px] text-slate-500 col-span-2">
                        Indispo max/période : <strong>60</strong> (fixé)
                      </div>
                    </div>
                  </td>

                  {/* Soumission */}
                  <td className="px-3 py-2">
                    <div className={classes('inline-flex items-center px-2 py-0.5 rounded-full text-xs',
                      s.status === 'submitted' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700')}>
                      {s.status === 'submitted' ? 'Soumis' : 'Brouillon'}
                    </div>
                    {s.submittedAt && (
                      <div className="text-[11px] text-slate-500 mt-1">{s.submittedAt}</div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
