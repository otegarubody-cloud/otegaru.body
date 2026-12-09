// 軽い予約ページ（/booking-lite）用のサーバー側ヘルパー。
// 営業日・空き枠の判定は、メインの予約ページ（BookingClient）と
// 変更フロー（rescheduleReservation）と同じルールを使う。
import { BUFFER_MINUTES } from './booking'

export const GAS_URL = 'https://script.google.com/macros/s/AKfycby-mLIQe6MH3xq4G5LBlLv1RZqAcMAAp5dquqdC1mFp-aCikcPDsOOWb70Q4PsV8D4X/exec'
export const TIME_SLOTS = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"]
export const CLOSE_MINUTES = 18 * 60

export type GasDate = { date: string, status: string, note?: string }
export type GasBusySlot = { date: string, start: string, end: string, title: string }
export type LiteMenu = { id: string, name: string, price: string, duration: string, description: string }
export type LiteReservation = { date: string, time: string, status: string, menu?: string | null }

export function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function toTimeString(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function getDurationMinutes(menu: { duration: string }) {
  const match = (menu.duration || '').match(/\d+/)
  return match ? parseInt(match[0], 10) : 0
}

// JST の今日（サーバーは UTC のため +9 時間する。actions.ts と同じ方法）
export function getJstToday() {
  const now = new Date()
  now.setHours(now.getHours() + 9)
  const todayStr = now.toISOString().split('T')[0]
  const nowTimeStr = now.toISOString().split('T')[1].slice(0, 5)
  return { todayStr, nowTimeStr }
}

export function formatDateJa(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00Z`)
  const w = ['日', '月', '火', '水', '木', '金', '土'][d.getUTCDay()]
  const parts = dateStr.split('-').map(Number)
  return `${parts[1]}月${parts[2]}日（${w}）`
}

export async function fetchGasData(): Promise<{ dates: GasDate[], busySlots: GasBusySlot[] }> {
  try {
    const res = await fetch(GAS_URL, { cache: 'no-store' })
    const data = await res.json()
    if (data.status === 'success') {
      return { dates: data.dates || [], busySlots: data.busySlots || [] }
    }
  } catch (e) {
    console.error('Failed to fetch GAS data for booking-lite', e)
  }
  return { dates: [], busySlots: [] }
}

// 営業日ルール（BookingClient / rescheduleReservation と同じ）
// 既定は火・水曜日が営業日。DB の「営業」・GAS の「営業」も営業日とし、
// DB の「休業」・GAS の「休業」があればそちらが優先して休業日になる。
export function isBusinessDay(dateStr: string, availableDates: string[], closedDates: string[], gasDates: GasDate[]) {
  const weekday = new Date(`${dateStr}T00:00:00Z`).getUTCDay()
  let open = weekday === 2 || weekday === 3
  if (availableDates.includes(dateStr)) open = true
  if (gasDates.some(d => d.date === dateStr && d.status === '営業')) open = true
  if (closedDates.includes(dateStr) || gasDates.some(d => d.date === dateStr && d.status === '休業')) open = false
  return open
}

// 既存予約が占有する 30 分枠（施術時間 + 片付けバッファ 15 分ぶん）
export function getReservationBlockedSlots(dateStr: string, reservations: LiteReservation[]) {
  const blocked: string[] = []
  reservations.filter(r => r.date === dateStr && r.status === 'confirmed').forEach(r => {
    blocked.push(r.time)
    const durMatch = r.menu?.match(/(\d+)\s*分/)
    const dur = durMatch ? parseInt(durMatch[1], 10) : 30
    const start = toMinutes(r.time)
    for (let t = start + 30; t < start + dur + BUFFER_MINUTES; t += 30) {
      const slot = toTimeString(t)
      if (TIME_SLOTS.includes(slot) && !blocked.includes(slot)) blocked.push(slot)
    }
  })
  return blocked
}

// Google カレンダーの予定が占有する 30 分枠（バッファなし）
export function getGasBlockedSlots(dateStr: string, busySlots: GasBusySlot[]) {
  const blocked: string[] = []
  busySlots.filter(b => b.date === dateStr).forEach(b => {
    const busyStart = toMinutes(b.start)
    const busyEnd = toMinutes(b.end)
    TIME_SLOTS.forEach(t => {
      const slotStart = toMinutes(t)
      if (slotStart < busyEnd && slotStart + 30 > busyStart && !blocked.includes(t)) blocked.push(t)
    })
  })
  return blocked
}

// その日時にそのメニューを開始できるか（BookingClient の isMenuAvailableAt と同じ）
export function isMenuAvailableAt(dateStr: string, startTime: string, menu: LiteMenu, reservations: LiteReservation[], busySlots: GasBusySlot[], todayStr: string, nowTimeStr: string) {
  const start = toMinutes(startTime)
  const end = start + getDurationMinutes(menu)
  if (end > CLOSE_MINUTES) return false
  if (dateStr === todayStr && startTime <= nowTimeStr) return false
  const reservationBlocked = getReservationBlockedSlots(dateStr, reservations)
  for (let t = start; t < end + BUFFER_MINUTES; t += 30) {
    if (reservationBlocked.includes(toTimeString(t))) return false
  }
  const gasBlocked = getGasBlockedSlots(dateStr, busySlots)
  for (let t = start; t < end; t += 30) {
    if (gasBlocked.includes(toTimeString(t))) return false
  }
  return true
}
