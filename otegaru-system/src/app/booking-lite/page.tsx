// 予約ページ（/booking-lite）。
// サーバー側で描画し、GET のリンクと POST のフォームだけで進む。
// クライアントコンポーネントは使わない。
import { PrismaClient } from '@prisma/client'
import type { ReactNode } from 'react'
import { fetchGasData, formatDateJa, getJstToday, isBusinessDay, isMenuAvailableAt, TIME_SLOTS, type LiteMenu } from '../../lib/lite-booking'

const prisma = new PrismaClient()

export const dynamic = 'force-dynamic'
export const metadata = { title: 'ご予約 | おてがる整体' }

const STYLES = `
  .lite-wrap { max-width: 640px; margin: 0 auto; padding: 20px 20px 48px; font-size: 18px; line-height: 1.8; color: #3a2e28; }
  .lite-wrap h1 { font-size: 1.6rem; margin: 8px 0 4px; }
  .lite-wrap h2 { font-size: 1.35rem; margin: 8px 0 12px; }
  .lite-wrap a { color: #a85b2a; }
  .lite-wrap a:focus-visible, .lite-wrap button:focus-visible, .lite-wrap input:focus-visible, .lite-wrap textarea:focus-visible { outline: 2px solid #a85b2a; outline-offset: 2px; }
  .lite-steps { display: flex; gap: 4px; list-style: none; margin: 16px 0 24px; padding: 0; font-size: 15px; color: #78716c; }
  .lite-steps li { flex: 1; text-align: center; padding: 8px 2px; border-bottom: 2px solid #e7e5e4; }
  .lite-steps li[aria-current="step"] { color: #a85b2a; font-weight: 700; border-bottom-color: #a85b2a; }
  .lite-day, .lite-slot { display: flex; align-items: center; min-height: 56px; padding: 16px 18px; margin: 12px 0; border: 1px solid #d6cfc8; border-radius: 12px; background: #fff; text-decoration: none; color: #3a2e28; font-size: 1.1rem; }
  .lite-day:hover, .lite-slot:hover { border-color: #a85b2a; }
  .lite-closed { padding: 16px 18px; margin: 12px 0; border: 1px solid #e7e5e4; border-radius: 12px; background: #f5f5f4; color: #78716c; }
  .lite-btn { display: block; width: 100%; min-height: 56px; padding: 16px; margin-top: 16px; border: none; border-radius: 12px; background: #a85b2a; color: #fff; font-size: 1.15rem; font-weight: 700; }
  .lite-field { margin: 20px 0; }
  .lite-field label { display: block; font-weight: bold; margin-bottom: 8px; }
  .lite-field input, .lite-field textarea { width: 100%; min-height: 52px; padding: 14px; font-size: 1rem; border: 1px solid #a8a29e; border-radius: 8px; box-sizing: border-box; background: #fff; color: #3a2e28; }
  .lite-menu { display: flex; gap: 12px; align-items: flex-start; padding: 16px 18px; margin: 12px 0; border: 1px solid #d6cfc8; border-radius: 12px; background: #fff; }
  .lite-menu input { margin-top: 6px; accent-color: #a85b2a; }
  .lite-box { padding: 20px; margin: 16px 0; border-radius: 12px; background: #fff; border: 1px solid #d6cfc8; }
  .lite-box p { margin: 4px 0; }
  .lite-error { padding: 20px; border-radius: 12px; background: #fff; border: 1px solid #d6d3d1; border-left: 4px solid #a85b2a; }
`

function LiteShell({ title, step, children }: { title: string, step?: number, children: ReactNode }) {
  return (
    <main className="lite-wrap">
      <style>{STYLES}</style>
      <p><a href="/">← ホームに戻る</a>　<a href="/booking">通常の予約ページ</a></p>
      <h1>おてがる整体</h1>
      <h2>{title}</h2>
      {step ? (
        <ol className="lite-steps" aria-label="予約の進み具合">
          <li aria-current={step === 1 ? 'step' : undefined}>日付</li>
          <li aria-current={step === 2 ? 'step' : undefined}>時間</li>
          <li aria-current={step === 3 ? 'step' : undefined}>入力</li>
          <li aria-current={step === 4 ? 'step' : undefined}>完了</li>
        </ol>
      ) : null}
      {children}
    </main>
  )
}

function LiteError({ message, backHref, backLabel }: { message: string, backHref: string, backLabel: string }) {
  return (
    <LiteShell title="予約できませんでした">
      <div className="lite-error"><p>{message}</p></div>
      <p><a href={backHref}>{backLabel}</a></p>
    </LiteShell>
  )
}

export default async function BookingLitePage({ searchParams }: { searchParams: Promise<{ date?: string, time?: string, menu?: string }> }) {
  const params = await searchParams
  const date = params.date || ''
  const time = params.time || ''
  const menuId = params.menu || ''

  // メインの予約ページと同じ読み込み（DB のメニュー・営業日・予約・設定 + GAS）
  const menusRaw = await prisma.menu.findMany()
  const durationOf = (m: { duration: string }) => {
    const n = parseInt((m.duration || '').replace(/[^0-9]/g, ''), 10)
    return Number.isNaN(n) ? 999 : n
  }
  const menus: LiteMenu[] = [...menusRaw]
    .map(m => ({ id: m.id, name: m.name, price: m.price.toString(), duration: m.duration, description: m.description }))
    .sort((a, b) => {
      const aFull = a.name.includes('全身') ? 0 : 1
      const bFull = b.name.includes('全身') ? 0 : 1
      if (aFull !== bFull) return aFull - bFull
      return aFull === 0 ? durationOf(a) - durationOf(b) : 0
    })
  const calendarDates = await prisma.calendarDate.findMany()
  const availableDates = calendarDates.filter(d => d.type === '営業').map(d => d.date)
  const closedDates = calendarDates.filter(d => d.type === '休業').map(d => d.date)
  const reservations = await prisma.reservation.findMany({ where: { status: 'confirmed' } })
  const rangeSetting = await prisma.siteSetting.findUnique({ where: { key: 'booking_range_weeks' } })
  const bookingRangeWeeks = rangeSetting ? parseInt(rangeSetting.value, 10) : 4
  const gas = await fetchGasData()
  const { todayStr, nowTimeStr } = getJstToday()
  const maxDateObj = new Date(`${todayStr}T00:00:00Z`)
  maxDateObj.setUTCDate(maxDateObj.getUTCDate() + bookingRangeWeeks * 7)
  const maxDateStr = maxDateObj.toISOString().split('T')[0]

  if (menus.length === 0) {
    return <LiteError message="メニューが読み込めませんでした。時間をおいてもう一度お試しください。" backHref="/booking-lite" backLabel="日付から選び直す" />
  }

  // ① 日付を選択（今日から 31 日分）
  if (!date) {
    const days: string[] = []
    for (let i = 0; i < 31; i++) {
      const d = new Date(`${todayStr}T00:00:00Z`)
      d.setUTCDate(d.getUTCDate() + i)
      days.push(d.toISOString().split('T')[0])
    }
    return (
      <LiteShell title="ご予約" step={1}>
        <p>日付を選んでください。</p>
        <p>営業時間 10:00〜18:00 ／ お支払い 現金のみ</p>
        <div>
          {days.map(d => {
            if (d > maxDateStr) return <p key={d} className="lite-closed">{formatDateJa(d)}　予約期間外</p>
            if (!isBusinessDay(d, availableDates, closedDates, gas.dates)) return <p key={d} className="lite-closed">{formatDateJa(d)}　休業</p>
            return <a key={d} className="lite-day" href={`/booking-lite?date=${d}`}>{formatDateJa(d)}　予約できます</a>
          })}
        </div>
        <p><a href="/confirm">予約の確認・変更・キャンセルはこちら</a></p>
      </LiteShell>
    )
  }

  // 日付の検証（メインの予約ページと同じ営業日ルール）
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayStr) {
    return <LiteError message="その日付は予約できません。" backHref="/booking-lite" backLabel="日付から選び直す" />
  }
  if (date > maxDateStr) {
    return <LiteError message="予約可能な期間外の日付です。" backHref="/booking-lite" backLabel="日付から選び直す" />
  }
  if (!isBusinessDay(date, availableDates, closedDates, gas.dates)) {
    return <LiteError message="その日は休業日です。別の日をお選びください。" backHref="/booking-lite" backLabel="日付から選び直す" />
  }

  const selectedMenu = menus.find(m => m.id === menuId) || menus[0]

  // ② 時間を選択（メニューごとに空き枠を計算）
  if (!time) {
    return (
      <LiteShell title={`${formatDateJa(date)}の空き時間`} step={2}>
        <p><a href="/booking-lite">← 日付を選び直す</a></p>
        <form method="get" action="/booking-lite">
          <input type="hidden" name="date" value={date} />
          <p><strong>メニューを選ぶ</strong></p>
          {menus.map(m => (
            <label key={m.id} className="lite-menu">
              <input type="radio" name="menu" value={m.id} defaultChecked={m.id === selectedMenu.id} /> {m.name} ¥{parseInt(m.price).toLocaleString()}
              {m.description ? <><br /><span>{m.description}</span></> : null}
            </label>
          ))}
          <button className="lite-btn" type="submit">このメニューで時間を見る</button>
        </form>
        <p><strong>時間を選ぶ（{selectedMenu.name}）</strong></p>
        <div>
          {TIME_SLOTS.map(t => {
            const ok = isMenuAvailableAt(date, t, selectedMenu, reservations, gas.busySlots, todayStr, nowTimeStr)
            if (!ok) return <p key={t} className="lite-closed">{t}　予約済み</p>
            return <a key={t} className="lite-slot" href={`/booking-lite?date=${date}&time=${t}&menu=${selectedMenu.id}`}>{t}〜　予約できます</a>
          })}
        </div>
      </LiteShell>
    )
  }

  // ③ お客様情報のご入力
  if (!TIME_SLOTS.includes(time)) {
    return <LiteError message="時間が正しくありません。" backHref={`/booking-lite?date=${date}`} backLabel="時間から選び直す" />
  }
  if (!selectedMenu || menuId !== selectedMenu.id) {
    return <LiteError message="メニューが見つかりませんでした。" backHref={`/booking-lite?date=${date}`} backLabel="時間から選び直す" />
  }
  if (!isMenuAvailableAt(date, time, selectedMenu, reservations, gas.busySlots, todayStr, nowTimeStr)) {
    return <LiteError message="その時間帯はご予約が入っています。別の時間をお選びください。" backHref={`/booking-lite?date=${date}`} backLabel="時間から選び直す" />
  }

  return (
    <LiteShell title="お客様情報のご入力" step={3}>
      <p><a href={`/booking-lite?date=${date}`}>← 時間を選び直す</a></p>
      <div className="lite-box">
        <p>日時：{formatDateJa(date)} {time}〜</p>
        <p>メニュー：{selectedMenu.name} ¥{parseInt(selectedMenu.price).toLocaleString()}</p>
        <p>お支払い：現金のみ</p>
      </div>
      <form method="post" action="/booking-lite/submit">
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="time" value={time} />
        <p><strong>メニュー</strong></p>
        {menus.map(m => (
          <label key={m.id} className="lite-menu">
            <input type="radio" name="menu" value={m.name} defaultChecked={m.id === selectedMenu.id} /> {m.name} ¥{parseInt(m.price).toLocaleString()}
          </label>
        ))}
        <p>メニューを変えると、時間によっては予約できない場合があります。その場合はエラーが表示されますので、時間から選び直してください。</p>
        <div className="lite-field">
          <label htmlFor="lite-name">お名前 必須</label>
          <input id="lite-name" type="text" name="name" required />
        </div>
        <div className="lite-field">
          <label htmlFor="lite-phone">電話番号 必須</label>
          <input id="lite-phone" type="tel" name="phone" required pattern="^[0-9]+$" title="ハイフンなしの半角数字のみで入力してください" placeholder="例：09012345678（ハイフンなし）" inputMode="numeric" />
        </div>
        <div className="lite-field">
          <label htmlFor="lite-email">メールアドレス 必須</label>
          <input id="lite-email" type="email" name="email" required />
        </div>
        <div className="lite-field">
          <label htmlFor="lite-notes">備考・ご要望</label>
          <textarea id="lite-notes" name="notes" rows={3}></textarea>
        </div>
        <button className="lite-btn" type="submit">予約を確定する</button>
      </form>
      {/* 送信中はボタンを押せなくして二重送信を防ぐ（JavaScript が使えない場合もフォームはそのまま使えます） */}
      <script dangerouslySetInnerHTML={{ __html: "var f=document.querySelector('form');if(f){f.addEventListener('submit',function(){var b=f.querySelector('button[type=submit]');if(b){b.disabled=true;b.textContent='送信中です。そのままお待ちください';}});}" }} />
    </LiteShell>
  )
}
