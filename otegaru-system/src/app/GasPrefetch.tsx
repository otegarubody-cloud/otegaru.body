'use client'

import { useEffect } from 'react'

// 予約状況はサイト内の /api/gas 経由で取得する
const CACHE_KEY = 'gasDataV1'
const CACHE_TTL_MS = 60 * 1000

export default function GasPrefetch() {
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY)
      if (raw) {
        const cached = JSON.parse(raw)
        if (cached && typeof cached.ts === 'number' && Date.now() - cached.ts < CACHE_TTL_MS) {
          return
        }
      }
    } catch {
    }
    fetch('/api/gas')
      .then(res => res.json())
      .then(data => {
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }))
        } catch {
        }
      })
      .catch(() => {})
  }, [])
  return null
}
