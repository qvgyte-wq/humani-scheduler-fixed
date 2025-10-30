
import React from 'react'
import { ROLE_IDS, ROLES } from '../constants/roles'

export function RoleCounters({indicators}:{indicators:any}){
  const entries = ROLE_IDS.map(rid => [ROLES[rid].label, indicators.roleCounts?.[rid] || 0]) as Array<[string, number]>
  return (
    <div className='space-y-1 text-xs'>
      {entries.map(([label, n]) => (
        <div key={label} className='flex items-center justify-between'><span>{label}</span><span>{n}</span></div>
      ))}
    </div>
  )
}
