// 予約ページの完了画面（/booking-lite/done）。サーバー描画のみ。
import { PrismaClient } from '@prisma/client'
import type { ReactNode } from 'react'
import { formatDateJa } from '../../../lib/lite-booking'

const prisma = new PrismaClient()

export const dynamic = 'force-dynamic'
export const metadata = { title: 'ご予約が完了しました | おてがる整体' }

const STYLES = `
  .lite-wrap { max-width: 640px; margin: 0 auto; padding: 20px 20px 48px; font-size: 18px; line-height: 1.8; color: #3a2e28; }
  .lite-wrap h1 { font-size: 1.6rem; margin: 8px 0 4px; }
  .lite-wrap h2 { font-size: 1.35rem; margin: 8px 0 12px; }
  .lite-wrap a { color: #a85b2a; }
  .lite-wrap a:focus-visible { outline: 2px solid #a85b2a; outline-offset: 2px; }
  .lite-steps { display: flex; gap: 4px; list-style: none; margin: 16px 0 24px; padding: 0; font-size: 15px; color: #78716c; }
  .lite-steps li { flex: 1; text-align: center; padding: 8px 2px; border-bottom: 2px solid #e7e5e4; }
  .lite-steps li[aria-current="step"] { color: #a85b2a; font-weight: 700; border-bottom-color: #a85b2a; }
  .lite-box { padding: 20px; margin: 16px 0; border-radius: 12px; background: #fff; border: 1px solid #d6cfc8; }
  .lite-box p { margin: 4px 0; }
  .lite-btn { display: block; width: 100%; min-height: 56px; padding: 16px; margin-top: 16px; border-radius: 12px; background: #a85b2a; color: #fff; font-size: 1.15rem; font-weight: 700; text-align: center; text-decoration: none; box-sizing: border-box; }
`

export default async function BookingLiteDonePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams

  const shell = (title: string, body: ReactNode, step?: number) => (
    <main className="lite-wrap">
      <style>{STYLES}</style>
      <p><a href="/">← ホームに戻る</a></p>
      <h1>おてがる整体</h1>
      <h2>{title}</h2>
      {step ? (
        <ol className="lite-steps" aria-label="予約の進み具合">
          <li>日付</li>
          <li>時間</li>
          <li>入力</li>
          <li aria-current="step">完了</li>
        </ol>
      ) : null}
      {body}
    </main>
  )

  if (!id) {
    return shell('ご予約が見つかりませんでした', <p><a href="/booking-lite">予約ページから予約する</a></p>)
  }

  const reservation = await prisma.reservation.findUnique({ where: { id } })
  if (!reservation) {
    return shell('ご予約が見つかりませんでした', <p><a href="/booking-lite">予約ページから予約する</a></p>)
  }

  const menuRecord = await prisma.menu.findFirst({ where: { name: reservation.menu } })
  const price = menuRecord ? parseInt(menuRecord.price.toString()).toLocaleString() : ''

  return shell('ご予約が完了しました', (
    <>
      <p>ご予約ありがとうございます。当日はお気をつけてお越しください。</p>
      <div className="lite-box">
        <p>日時：{formatDateJa(reservation.date)} {reservation.time}〜</p>
        <p>メニュー：{reservation.menu}{price ? ` ¥${price}` : ''}</p>
        <p>お名前：{reservation.name}</p>
        <p>電話番号：{reservation.phone}</p>
        <p>メールアドレス：{reservation.email}</p>
        <p>お支払い：現金のみ</p>
      </div>
      <p>変更・キャンセルは、<a href="/confirm">予約の確認・変更・キャンセル</a>からお願いします。</p>
      <p><a className="lite-btn" href="/booking-lite">予約ページに戻る</a></p>
    </>
  ), 4)
}
