'use client'


import { useEffect } from 'react'


export default function AccessBeacon() {
  useEffect(() => {
    const path = window.location.pathname
    if (path.startsWith('/kanri-5279')) return
    let vid: string | undefined
    try {
      vid = localStorage.getItem('otegaru_vid') || undefined
      if (!vid) {
        const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
        const bytes = new Uint8Array(8)
        crypto.getRandomValues(bytes)
        vid = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
        localStorage.setItem('otegaru_vid', vid)
      }
    } catch {
      vid = undefined
    }
    const body = JSON.stringify(vid ? { path, vid } : { path })
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/track', body)
    } else {
      fetch('/api/track', { method: 'POST', body, keepalive: true }).catch(() => {})
    }
  }, [])
  return null
}

