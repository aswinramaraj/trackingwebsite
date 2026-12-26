'use client'
import { useCallback, useState } from 'react'

const BLUE = { line: '#3d9bff', soft: '#a6d0ff' }
/** The brand colours of the section an element sits in, for map layers, which cannot read CSS variables. */
export function useTone() {
  const [tone, setTone] = useState(BLUE)
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const css = getComputedStyle(el), read = (name: string, or: string) => css.getPropertyValue(name).trim() || or
    setTone({ line: read('--color-signal', BLUE.line), soft: read('--color-signal-soft', BLUE.soft) })
  }, [])
  return [ref, tone] as const
}
