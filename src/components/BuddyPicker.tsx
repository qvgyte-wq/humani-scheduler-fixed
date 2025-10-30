import React from 'react'

export function BuddyPicker({activeMR, mrSettings, setMrSettings}:{activeMR:string; mrSettings:any; setMrSettings:Function}){
  const buddies: string[] = mrSettings[activeMR]?.buddiesHCMC || []
  const [input, setInput] = React.useState('')
  const add = () => {
    if (!input.trim()) return
    setInput('')
    setMrSettings((prev:any)=>{
      const cur = new Set(prev[activeMR].buddiesHCMC || [])
      if (cur.size >= 3) return prev
      cur.add(input.trim())
      return { ...prev, [activeMR]: { ...prev[activeMR], buddiesHCMC: Array.from(cur) } }
    })
  }
  const rm = (name:string) =>
    setMrSettings((prev:any)=>({
      ...prev,
      [activeMR]: {
        ...prev[activeMR],
        buddiesHCMC: (prev[activeMR].buddiesHCMC||[]).filter((x:string)=>x!==name)
      }
    }))

  return (
    <div className='space-y-2'>
      <div className='flex gap-2'>
        <input
          value={input}
          onChange={e=>setInput(e.target.value)}
          placeholder='Nom du collègue'
          className='border rounded px-2 py-1 text-sm flex-1'
        />
        <button onClick={add} className='px-2 py-1 border rounded text-sm'>Ajouter</button>
      </div>
      <div className='flex flex-wrap gap-1 text-xs'>
        {buddies.map(b => (
          <span key={b} className='px-1.5 py-0.5 rounded-full border bg-slate-50'>
            {b} <button onClick={()=>rm(b)} className='ml-1 text-rose-600'>×</button>
          </span>
        ))}
        {!buddies.length && <span className='text-slate-400'>Aucun</span>}
      </div>
    </div>
  )
}
