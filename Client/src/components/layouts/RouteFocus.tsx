import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

export function RouteFocus() {
  const { pathname } = useLocation()
  const previous = useRef(pathname)
  useLayoutEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    window.scrollTo(0, 0)
    document.getElementById('main-content')?.focus({ preventScroll: true })
  }, [pathname])
  return null
}
