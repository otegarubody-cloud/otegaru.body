'use client'

import { useEffect } from 'react'

const GAS_URL = 'https://script.google.com/macros/s/AKfycby-mLIQe6MH3xq4G5LBlLv1RZqAcMAAp5dquqdC1mFp-aCikcPDsOOWb70Q4PsV8D4X/exec'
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
    fetch(GAS_URL)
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
