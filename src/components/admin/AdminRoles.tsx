import React from 'react'
import { ROLES, ROLE_IDS } from '../../constants/roles'

export function AdminRoles({mrSettings, setMrSettings}:{mrSettings:any; setMrSettings:Function;}){
  const rows = Object.keys(mrSettings)
  return (
    <div className='overflow-auto border rounded-2xl'>
      <table className='min-w-full text-sm'>
        <thead className='bg-slate-50'>
          <tr>
            <th className='px-3 py-2 text-left'>Médecin</th>
            <th className='px-3 py-2 text-left'>Actif ?</th>
            {ROLE_IDS.map(r => <th key={r} className='px-3 py-2 text-left whitespace-nowrap'>{ROLES[r].label}</th>)}
            <th className='px-3 py-2 text-left'>Split WE</th>
            <th className='px-3 py-2 text-left'>Co-gardes HCMC</th>
            <th className='px-3 py-2 text-left'>Statut</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(name=>{
            const s = mrSettings[name]
            return (
              <tr key={name} className='odd:bg-white even:bg-slate-50/40'>
                <td className='px-3 py-2 font-medium'>{name}</td>
                <td className='px-3 py-2'>
                  <label className='inline-flex items-center gap-2'>
                    <input
                      type='checkbox'
                      className='accent-blue-600'
                      checked={s.isActive !== false}
                      onChange={e=> setMrSettings((prev:any)=> ({...prev, [name]:{...prev[name], isActive: e.target.checked}}))}
                    />
                    {s.isActive === false ? 'Inactif' : 'Actif'}
                  </label>
                </td>
                {ROLE_IDS.map(rid => {
                  const checked = s.rolesDefault.includes(rid)
                  return (
                    <td key={rid} className='px-3 py-2'>
                      <label className='inline-flex items-center gap-2'>
                        <input
                          type='checkbox'
                          className='accent-blue-600'
                          checked={checked}
                          onChange={e=> setMrSettings((prev:any)=> ({
                            ...prev,
                            [name]:{
                              ...prev[name],
                              rolesDefault: e.target.checked
                                ? Array.from(new Set([...prev[name].rolesDefault, rid]))
                                : prev[name].rolesDefault.filter((x:string)=>x!==rid)
                            }
                          }))}
                        />
                      </label>
                    </td>
                  )
                })}
                <td className='px-3 py-2 text-xs text-slate-600'>
                  {s.splitWE.HCMC && <span className='mr-1'>HCMC</span>}{s.splitWE.AV && <span>AV</span>}
                  {(!s.splitWE.HCMC && !s.splitWE.AV) && <span className='text-slate-400'>—</span>}
                </td>
                <td className='px-3 py-2 text-xs text-slate-600'>
                  {s.buddiesHCMC?.length? s.buddiesHCMC.join(', ') : <span className='text-slate-400'>—</span>}
                </td>
                <td className='px-3 py-2 text-xs'>
                  {s.status === 'submitted'
                    ? <span className='text-emerald-700'>Soumis</span>
                    : <span className='text-slate-500'>Brouillon</span>}
                  {s.submittedAt && <div className='text-slate-400'>{s.submittedAt}</div>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
