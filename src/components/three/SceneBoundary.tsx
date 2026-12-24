'use client'
import { Component, type ReactNode } from 'react'

/** A failed model, shader or context must never take the page down: show the fallback. */
export class SceneBoundary extends Component<{ children: ReactNode; fallback?: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) {
    console.warn('3D scene disabled:', error)
    this.props.onFail?.()
  }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children }
}
