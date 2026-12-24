'use client'
import { useSyncExternalStore } from 'react'

export type Tier = 'none' | 'low' | 'high'
let cached: Tier | undefined

/** Decides once per visit whether 3D runs, and how rich it is. */
function detect(): Tier {
  const params = new URLSearchParams(location.search)
  if (params.get('3d') === 'off') return 'none'
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'none'
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return 'none'
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  // Software rendering would be a slideshow; the still image is a better experience.
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) && params.get('3d') !== 'on') return 'none'
  const small = matchMedia('(max-width: 820px), (pointer: coarse)').matches
  return small || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high'
}

const subscribe = () => () => {}
/** 'pending' on the server and during hydration, then the detected tier. */
export function useTier(): Tier | 'pending' {
  return useSyncExternalStore<Tier | 'pending'>(subscribe, () => (cached ??= detect()), () => 'pending')
}
