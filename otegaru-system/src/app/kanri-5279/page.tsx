import { PrismaClient } from '@prisma/client'
import AdminClient from './AdminClient'
import LoginForm from './LoginForm'
import { isAdmin } from '../../lib/admin-auth'

const prisma = new PrismaClient()

export const dynamic = 'force-dynamic'

export default async function KanriPage() {
  // Unauthenticated visitors get the login screen. This branch never
  // touches the database, so the login page renders even when the
  // database is unreachable.
  if (!(await isAdmin())) {
    return <LoginForm />
  }

  const reservations = await prisma.reservation.findMany({
    orderBy: { createdAt: 'desc' },
  })
  const menus = await prisma.menu.findMany()
  const settings = await prisma.siteSetting.findMany()

  // アクセス状況（直近7日）: SiteSetting の access_YYYY-MM-DD 行を集計する。
  // 個人データは含まず、日ごとの合計とページ／デバイス／ブラウザ別の集計のみ。
  const accessRows = await prisma.siteSetting.findMany({
    where: { key: { startsWith: 'access_' } },
  })
  const accessByDate: Record<string, { pages: Record<string, number>; devices: Record<string, number>; browsers: Record<string, number>; total: number }> = {}
  accessRows.forEach((row) => {
    const date = row.key.slice('access_'.length)
    try {
      const parsed = JSON.parse(row.value)
      accessByDate[date] = {
        pages: parsed.pages || {},
        devices: parsed.devices || {},
        browsers: parsed.browsers || {},
        total: parsed.total || 0,
      }
    } catch {
      // 壊れた行は無視する
    }
  })
  const days: { date: string; total: number }[] = []
  const pages: Record<string, number> = {}
  const devices: Record<string, number> = {}
  const browsers: Record<string, number> = {}
  let total = 0
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() + 9 * 60 * 60 * 1000 - i * 24 * 60 * 60 * 1000)
    const date = d.toISOString().slice(0, 10)
    const day = accessByDate[date] || { pages: {}, devices: {}, browsers: {}, total: 0 }
    days.push({ date, total: day.total })
    total += day.total
    Object.entries(day.pages).forEach(([k, v]) => { pages[k] = (pages[k] || 0) + (v as number) })
    Object.entries(day.devices).forEach(([k, v]) => { devices[k] = (devices[k] || 0) + (v as number) })
    Object.entries(day.browsers).forEach(([k, v]) => { browsers[k] = (browsers[k] || 0) + (v as number) })
  }
  const accessStats = { days, total, pages, devices, browsers }

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh' }}>
      <AdminClient
        initialReservations={reservations}
        initialMenus={menus}
        initialSettings={settings}
        accessStats={accessStats}
      />
    </div>
  )
}
