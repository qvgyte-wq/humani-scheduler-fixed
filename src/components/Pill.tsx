import React from 'react'

type CellState = 'WANT' | 'IFNEEDED' | 'UNAVAILABLE' | 'VACATION'

export function labelForState(state: CellState) {
  if (state === 'WANT') return 'Je veux'
  if (state === 'UNAVAILABLE') return 'Indispo'
  if (state === 'VACATION') return 'Chimay'
  return 'Si besoin'
}

export function Pill({ state }: { state: CellState }) {
  if (state === 'VACATION') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-red-50 text-red-700">
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <path d="M2 2 L10 10 M10 2 L2 10" stroke="currentColor" strokeWidth="2" />
        </svg>
        Chimay
      </span>
    )
  }
  if (state === 'UNAVAILABLE') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-gray-100 text-gray-700">
        Indispo
      </span>
    )
  }
  if (state === 'WANT') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-green-50 text-green-700">
        Je veux
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-blue-50 text-blue-700">
      Si besoin
    </span>
  )
}

// ✅ le Legend doit être à la fin, hors de toute fonction
export const Legend = () => (
  <div className="flex flex-wrap gap-3 text-sm mt-2">
    <div className="flex items-center gap-1"><Pill state="WANT"/> Je veux</div>
    <div className="flex items-center gap-1"><Pill state="IFNEEDED"/> Si besoin</div>
    <div className="flex items-center gap-1"><Pill state="UNAVAILABLE"/> Indispo</div>
    <div className="flex items-center gap-1"><Pill state="VACATION"/> Chimay</div>
  </div>
)
