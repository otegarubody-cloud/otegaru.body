'use client'

import { useEffect } from 'react'

export default function AccessBeacon() {
  useEffect(() => {
    const path = window.location.pathname
    if (path.startsWith('/kanri-5279')) return
    const body = JSON.stringify({ path })
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/track', body)
    } else {
      fetch('/api/track', { method: 'POST', body, keepalive: true }).catch(() => {})
    }
  }, [])
  return null
}
