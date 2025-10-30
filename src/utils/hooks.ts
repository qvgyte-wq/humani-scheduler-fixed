
import { useEffect } from 'react'
export function useDebouncedSave(key: string, value: unknown, delay = 300){
  useEffect(()=>{
    const id = setTimeout(()=>{ try{ localStorage.setItem(key, JSON.stringify(value)) }catch{} }, delay)
    return ()=> clearTimeout(id)
  }, [key, value, delay])
}
