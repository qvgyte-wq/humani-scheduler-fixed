
import { describe, it, expect } from 'vitest'

function score({pref, weekend}:{pref:'WANT'|'IFNEEDED'; weekend:boolean}){
  let s = pref==='WANT'? 100 : 30
  s += weekend ? 20 : 0
  return s
}

describe('scoring', () => {
  it('prefers WANT over IFNEEDED', () => {
    expect(score({pref:'WANT', weekend:false})).toBeGreaterThan(score({pref:'IFNEEDED', weekend:false}))
  })
  it('adds weekend bonus', () => {
    expect(score({pref:'IFNEEDED', weekend:true})).toBeGreaterThan(score({pref:'IFNEEDED', weekend:false}))
  })
})
