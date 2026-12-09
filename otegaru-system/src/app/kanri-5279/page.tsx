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
  const sortedPages = Object.entries(pages).sort((a, b) => b[1] - a[1])
  const sortedDevices = Object.entries(devices).sort((a, b) => b[1] - a[1])
  const sortedBrowsers = Object.entries(browsers).sort((a, b) => b[1] - a[1]); const visitorMap = new Map<string, { vid: string; device: string; browser: string; total: number; days: Set<string>; pages: Record<string, number> }>(); const nowJst = new Date(Date.now() + 9 * 60 * 60 * 1000); const cutoffDate = new Date(nowJst.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10); accessRows.forEach((row) => { const dateStr = row.key.slice(7); if (dateStr < cutoffDate) return; try { const parsed = JSON.parse(row.value); Object.entries(parsed.visitors || {}).forEach(([vid, vv]) => { const v = vv as { n?: number; pages?: Record<string, number>; device?: string; browser?: string }; const e = visitorMap.get(vid) || { vid, device: v.device || '不明', browser: v.browser || '不明', total: 0, days: new Set<string>(), pages: {} as Record<string, number> }; e.total += v.n || 0; e.days.add(dateStr); if (v.device) e.device = v.device; if (v.browser) e.browser = v.browser; Object.entries(v.pages || {}).forEach(([p, c]) => { e.pages[p] = (e.pages[p] || 0) + (c as number) }); visitorMap.set(vid, e) }) } catch {} }); const sortedVisitors = [...visitorMap.values()].sort((a, b) => b.total - a.total).slice(0, 30)

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh' }}>
      <AdminClient
        initialReservations={reservations}
        initialMenus={menus}
        initialSettings={settings}
        accessStats={accessStats}
      />
      <div style={{ background: 'white', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', margin: '0 40px 40px' }}>
        <h2 style={{ margin: '0 0 8px 0', fontSize: '1.3rem', color: '#1e293b' }}>アクセス状況（直近7日）</h2>
        <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0 0 16px 0' }}>合計 {total}件</p>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
              <th style={{ padding: '8px 12px' }}>日付</th>
              <th style={{ padding: '8px 12px' }}>アクセス数</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '8px 12px' }}>{d.date}</td>
                <td style={{ padding: '8px 12px' }}>{d.total}件</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3 style={{ margin: '16px 0 8px 0', fontSize: '1rem', color: '#1e293b' }}>ページ別</h3>
        {sortedPages.length === 0 ? (<p style={{ color: '#64748b' }}>まだありません</p>) : (<ul style={{ margin: '0 0 16px 0', paddingLeft: '20px' }}>{sortedPages.map(([p, c]) => (<li key={p}>{p === '/' ? 'home' : p}：{c}件</li>))}</ul>)}
        <h3 style={{ margin: '16px 0 8px 0', fontSize: '1rem', color: '#1e293b' }}>デバイス別</h3>
        {sortedDevices.length === 0 ? (<p style={{ color: '#64748b' }}>まだありません</p>) : (<ul style={{ margin: '0 0 16px 0', paddingLeft: '20px' }}>{sortedDevices.map(([p, c]) => (<li key={p}>{p}：{c}件</li>))}</ul>)}
        <h3 style={{ margin: '16px 0 8px 0', fontSize: '1rem', color: '#1e293b' }}>ブラウザ別</h3>
        {sortedBrowsers.length === 0 ? (<p style={{ color: '#64748b' }}>まだありません</p>) : (<ul style={{ margin: '0', paddingLeft: '20px' }}>{sortedBrowsers.map(([p, c]) => (<li key={p}>{p}：{c}件</li>))}</ul>)}<h3 style={{ margin: '16px 0 8px 0', fontSize: '1rem', color: '#1e293b' }}>端末ごとの訪問（直近7日）</h3>{sortedVisitors.length === 0 ? (<p style={{ margin: '0 0 16px 0', color: '#64748b' }}>まだ記録がありません</p>) : (<ul style={{ margin: '0 0 16px 0', paddingLeft: '20px' }}>{sortedVisitors.map((v) => (<li key={v.vid}>{v.vid}（{v.device}・{v.browser}）：{v.total}件（{[...v.days].sort().reverse().map((d) => `${Number(d.split('-')[1])}/${Number(d.split('-')[2])}`).join('・')}） {Object.entries(v.pages).sort((a, b) => b[1] - a[1]).map(([p, c]) => `${p === '/' ? 'home' : p}：${c}件`).join('、')}</li>))}</ul>)}
      </div>
    </div>
  )
}
