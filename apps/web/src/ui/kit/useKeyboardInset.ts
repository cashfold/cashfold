'use client'

import { useEffect } from 'react'

/**
 * How much of the window the on-screen keyboard covers, in `--keyboard-inset` on the root element. Safari does not report it to CSS, so it is
 * read from `visualViewport` and set through the CSSOM, which the strict CSP allows. Zero while pinch-zoomed: that also shrinks the viewport.
 */
export function useKeyboardInset(active: boolean): void {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || viewport === null) return
    const root = document.documentElement.style
    const update = () => {
      const covered = viewport.scale > 1 ? 0 : Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
      root.setProperty('--keyboard-inset', `${covered}px`)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      root.removeProperty('--keyboard-inset')
    }
  }, [active])
}
