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
    <div className="kanri-readable" style={{ background: '#f8fafc', minHeight: '100vh' }}>
            <style>{'.kanri-readable{--primary:#a85b2a;background:#fff!important;color:#26221f;font-size:17px;line-height:1.7}' +
              '.kanri-readable *{box-shadow:none!important}' +
              '.kanri-readable>div:nth-of-type(1){max-width:1440px;margin:0 auto}' +
              '.kanri-readable>div:nth-of-type(1)>div:first-child{width:224px!important;padding:36px 16px!important}' +
              '.kanri-readable>div:nth-of-type(1)>div:first-child{background:#fff!important;border-right:1px solid #e7ded6!important}' +
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2){min-width:0!important;padding:36px 36px 64px!important}' +
              '.kanri-readable>div:nth-of-type(2){max-width:1360px;width:calc(100% - 48px);margin:8px auto 64px!important}' +
              '.kanri-readable>div:nth-of-type(2){padding:36px 40px!important;border:1px solid #e7ded6!important;background:#fff!important}' +
              '.kanri-readable p,.kanri-readable li,.kanri-readable td{font-size:17px!important;line-height:1.7!important}' +
              '.kanri-readable h1{font-size:30px!important;line-height:1.4!important;color:#26221f!important}' +
              '.kanri-readable h2{font-size:25px!important;margin:36px 0 16px!important;color:#26221f!important}' +
              '.kanri-readable h3{font-size:21px!important;margin:32px 0 12px!important;color:#26221f!important}' +
              '.kanri-readable h4{font-size:18px!important;margin:0 0 10px!important;color:#26221f!important}'+
              '.kanri-readable>div:last-child h2{margin-top:0!important}'+
              '.kanri-readable .admin-nav-item{font-size:17px!important;font-weight:600!important;color:#3d362f!important}'+
              '.kanri-readable .admin-nav-item{background:transparent!important;border:1px solid transparent!important}'+
              '.kanri-readable .admin-nav-item{border-radius:8px!important;padding:14px 12px!important;min-height:52px;white-space:nowrap}'+
              '.kanri-readable .admin-nav-item.active{background:#f7ede4!important;color:#a85b2a!important}'+
              '.kanri-readable .admin-nav-item.active{border-color:#e3cbb8!important;border-left:4px solid #a85b2a!important}'+
              '.kanri-readable>div:first-of-type{background:#fff!important}'+
              '.kanri-readable ul{padding-left:24px!important}'+
              '.kanri-readable button,.kanri-readable a.btn-primary-outline{min-height:44px!important;padding:10px 14px!important}'+
              '.kanri-readable button,.kanri-readable a.btn-primary-outline{font-size:16px!important;border-radius:8px!important}'+
              '.kanri-readable a.btn-primary-outline{display:inline-flex;align-items:center;background:#fff!important}'+
              '.kanri-readable a.btn-primary-outline{color:#a85b2a!important;border:1.5px solid #c9a582!important}'+
              '.kanri-readable td button{background:#fff!important;border-width:1.5px!important;white-space:nowrap}'+
              '.kanri-readable input,.kanri-readable select,.kanri-readable textarea{font-size:17px!important}'+
              '.kanri-readable input,.kanri-readable select,.kanri-readable textarea{padding:12px 14px!important}'+
              '.kanri-readable input,.kanri-readable select,.kanri-readable textarea{min-height:48px;border-radius:8px!important}'+
              '.kanri-readable input,.kanri-readable select,.kanri-readable textarea{border:1.5px solid #b8aa9d!important}'+
              '.kanri-readable label{font-size:17px!important;margin-bottom:8px!important;color:#3d362f!important}'+
              '.kanri-readable th{background:#faf6f1!important;color:#3d362f!important;font-size:16px!important}'+
              '.kanri-readable th{font-weight:700!important;padding:14px 16px!important;white-space:nowrap}'+
              '.kanri-readable th{border-bottom:2px solid #d8c7b8!important;text-align:left;line-height:1.5!important}'+
              '.kanri-readable td{padding:12px 14px!important;border-bottom:1px solid #e7ded6!important}'+
              '.kanri-readable td{vertical-align:middle;color:#26221f!important;line-height:1.6!important}'+
              '.kanri-readable tbody tr:nth-child(even){background:#fcfaf8!important}'+
              '.kanri-readable li{margin-bottom:8px}'+
              '.kanri-readable td:first-child{font-weight:700;white-space:nowrap}'+
              '.kanri-readable li{overflow-wrap:anywhere}'+
              '.kanri-readable td:nth-child(2){font-weight:700;font-size:18px!important}'+
              '.kanri-readable td:nth-child(3){overflow-wrap:anywhere}'+
              '.kanri-readable td span{font-size:16px!important;font-weight:700!important;padding:6px 14px!important}'+
              '.kanri-readable span[style*="220, 252, 227"]{background:#e3f2e6!important;color:#166534!important}'+
              '.kanri-readable span[style*="254, 226, 226"]{background:#fdecec!important;color:#b91c1c!important}'+
              '.kanri-readable [style*="font-size: 0.85rem"]{font-size:16px!important;line-height:1.6!important}'+
              '.kanri-readable [style*="font-size: 0.9rem"]{font-size:16px!important}'+
              '.kanri-readable td span{white-space:nowrap!important;display:inline-block}'+
              '.kanri-readable td:nth-child(5),.kanri-readable td:nth-child(6){white-space:nowrap!important}'+
              '.kanri-readable td:first-child,.kanri-readable td:nth-child(2){white-space:nowrap!important}'+
              
              '.kanri-readable div{border-color:#e7ded6!important}'+
              '.kanri-readable [style*="100, 116, 139"]{color:#554c44!important}'+
              '.kanri-readable [style*="148, 163, 184"]{color:#6f6257!important}'+
              '.kanri-readable table{display:block;overflow-x:auto;max-width:100%}'+
              '.kanri-readable td:nth-child(4){white-space:nowrap!important}'+
              '.kanri-readable td:nth-child(3){min-width:150px}'+
              
              '.kanri-readable [style*="30, 41, 59"]{color:#26221f!important}'+
              '.kanri-readable :focus-visible{outline:3px solid #a85b2a}'+
              '.kanri-readable [style*="248, 250, 252"]{background:#faf6f1!important}'+
              '.kanri-readable [style*="239, 246, 255"]{background:#faf6f1!important}'+
              '.kanri-readable [style*="font-size: 2rem"]{font-size:36px!important}'+
              '.kanri-readable [style*="font-size: 1.8rem"]{font-size:28px!important}'+
              '.kanri-readable [style*="font-size: 1.5rem"]{font-size:26px!important}'+
              '.kanri-readable div[style*="padding: 24px"]{padding:20px!important}'+
              '@media (max-width:760px){'+
              '.kanri-readable{font-size:16px!important;overflow-x:hidden}'+
              '.kanri-readable *{box-sizing:border-box!important}'+
              '.kanri-readable>div:nth-of-type(1){flex-direction:column!important;width:100%}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child{width:auto!important;padding:16px 16px 12px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child{border-right:none!important;border-bottom:1px solid #e7ded6!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child>div:first-child{font-size:24px!important;line-height:1.4!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child>div:first-child{padding:0 0 12px!important;margin-bottom:12px!important;white-space:nowrap}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child>div:nth-child(2){display:flex!important;flex-direction:row!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child>div:nth-child(2){flex-wrap:nowrap!important;overflow-x:auto!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:first-child>div:nth-child(2){gap:8px!important;padding:0 0 6px!important;scrollbar-width:none}'+
              '.kanri-readable .admin-nav-item{flex:0 0 auto!important;width:auto!important;min-height:44px!important;height:44px}'+
              '.kanri-readable .admin-nav-item{font-size:16px!important;padding:10px 14px!important;text-align:center;white-space:nowrap}'+
              '.kanri-readable .admin-nav-item{border:1px solid #e7ded6!important;border-radius:8px!important;background:#fff!important}'+
              '.kanri-readable .admin-nav-item.active{background:#a85b2a!important;color:#fff!important;border-color:#a85b2a!important}'+
              '.kanri-readable .admin-nav-item.active{border-left:1px solid #a85b2a!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2){width:100%;min-width:0!important;padding:20px 16px 40px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child{display:flex!important;flex-direction:column!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child{align-items:stretch!important;gap:12px;margin-bottom:20px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child h1{font-size:22px!important;line-height:1.4!important;white-space:nowrap}'+
              '.kanri-readable [style*="font-size: 1.8rem"]{font-size:22px!important}'+
              '.kanri-readable [style*="font-size: 1.5rem"]{font-size:24px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child>div{display:flex!important;flex-wrap:nowrap!important;gap:8px!important;align-items:center}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child form{flex-shrink:0;margin:0}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child a{white-space:nowrap!important;flex-shrink:0}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child button{white-space:nowrap!important;flex-shrink:0}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child a{min-height:44px!important;padding:8px 12px!important;font-size:15px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:first-child button{min-height:44px!important;padding:8px 12px!important;font-size:15px!important}'+
              '.kanri-readable p,.kanri-readable li,.kanri-readable label{font-size:16px!important;line-height:1.7!important}'+
              '.kanri-readable h2{font-size:22px!important;margin:28px 0 12px!important}'+
              '.kanri-readable h3{font-size:19px!important;margin:24px 0 10px!important}'+
              '.kanri-readable h4{font-size:17px!important}'+
              '.kanri-readable div{overflow-wrap:anywhere}'+
              '.kanri-readable button{font-size:16px!important;white-space:nowrap;max-width:100%}'+
              '.kanri-readable input,.kanri-readable select,.kanri-readable textarea{font-size:16px!important;max-width:100%}'+
              '.kanri-readable input:not([type="date"]):not([type="checkbox"]):not([type="radio"]){width:100%!important}'+
              '.kanri-readable select,.kanri-readable textarea{width:100%!important}'+
              '.kanri-readable input[type="date"]{flex:1 1 140px;min-width:0}'+
              '.kanri-readable [style*="grid-template-columns: repeat(3, 1fr)"]{grid-template-columns:1fr!important}'+
              '.kanri-readable [style*="grid-template-columns: 1fr 1fr"]{grid-template-columns:1fr!important}'+
              '.kanri-readable [style*="font-size: 2rem"]{font-size:32px!important}'+
              '.kanri-readable>div div[style*="padding: 24px"]{padding:14px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:nth-child(2)>div:first-child{flex-wrap:wrap!important;gap:10px!important}'+
              '.kanri-readable [style*="justify-content: space-between"]{flex-wrap:wrap!important}'+
              '.kanri-readable div[style*="width: 80px"]{width:64px!important;padding:14px 6px!important;flex-shrink:0}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2)>div:has(>table){padding:0!important;border:none!important;background:transparent!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table{display:block!important;width:100%;max-width:100%;overflow:visible!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table thead{display:none!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table tbody{display:block}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table tr{display:block;padding:14px;margin:0 0 12px}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table tr{border:1px solid #e7ded6!important;border-radius:8px;background:#fff!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td{display:block;width:auto!important;min-width:0!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td{padding:2px 0!important;border-bottom:none!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td{white-space:normal!important;font-size:16px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td{line-height:1.6!important;overflow-wrap:anywhere}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:first-child{font-size:17px!important;font-weight:700;color:#a85b2a;white-space:normal!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(2){font-size:20px!important;font-weight:700}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(2){line-height:1.5!important;margin-bottom:6px;white-space:normal!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(3)::before{content:"連絡先　";color:#6f6257;font-weight:700;font-size:14px}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(4)::before{content:"メニュー　";color:#6f6257;font-weight:700;font-size:14px}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(5)::before{content:"ステータス　";color:#6f6257;font-weight:700;font-size:14px}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(5){margin-top:6px;white-space:normal!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td span{font-size:15px!important;padding:4px 12px!important;white-space:nowrap!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(6){display:flex!important;flex-wrap:wrap;gap:8px;margin-top:10px}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(6){padding-top:12px!important;border-top:1px solid #e7ded6;white-space:normal!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(6) button{flex:1 1 auto;min-height:48px!important;padding:10px 12px!important}'+
              '.kanri-readable>div:nth-of-type(1)>div:nth-child(2) table td:nth-child(6) button{font-size:16px!important;white-space:nowrap}'+
              '.kanri-readable>div:nth-of-type(2){width:calc(100% - 32px);margin:8px auto 40px!important;padding:20px 16px!important}'+
              '.kanri-readable>div:nth-of-type(2) h2{font-size:22px!important;margin:0 0 8px!important}'+
              '.kanri-readable>div:nth-of-type(2) h3{font-size:18px!important;margin:24px 0 8px!important}'+
              '.kanri-readable>div:nth-of-type(2) table{display:table!important;width:100%;max-width:100%;overflow:visible!important}'+
              '.kanri-readable>div:nth-of-type(2) th,.kanri-readable>div:nth-of-type(2) td{white-space:normal!important;padding:10px 8px!important;font-size:16px!important}'+
              '.kanri-readable>div:nth-of-type(2) td{display:table-cell;min-width:0!important;overflow-wrap:anywhere}'+
              '.kanri-readable>div:nth-of-type(2) td:first-child{font-weight:700;white-space:nowrap!important}'+
              '.kanri-readable>div:nth-of-type(2) td:nth-child(2){font-size:16px!important;font-weight:700;white-space:nowrap!important}'+
              '.kanri-readable>div:nth-of-type(2) li{overflow-wrap:anywhere}'+
              '.kanri-readable div[style*="position: fixed"]{padding:16px}'+
              '.kanri-readable div[style*="max-width: 500px"]{width:100%!important;padding:20px 16px!important;max-height:92vh;overflow-y:auto}'+
              '}'
              
              
            }</style>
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
