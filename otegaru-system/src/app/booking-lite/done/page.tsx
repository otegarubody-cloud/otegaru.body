// 軽い予約ページの完了画面（/booking-lite/done）。サーバー描画のみ。
import { PrismaClient } from '@prisma/client'
import type { ReactNode } from 'react'
import { formatDateJa } from '../../../lib/lite-booking'

const prisma = new PrismaClient()

export const dynamic = 'force-dynamic'
export const metadata = { title: 'ご予約が完了しました | おてがる整体' }

export default async function BookingLiteDonePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams

  const shell = (title: string, body: ReactNode) => (
    <main style={{ maxWidth: '640px', margin: '0 auto', padding: '16px', fontSize: '18px', lineHeight: 1.8, color: '#3a2e28' }}>
      <p><a href="/" style={{ color: '#a85b2a' }}>← ホームに戻る</a></p>
      <h1 style={{ fontSize: '1.6rem', margin: '8px 0 4px' }}>おてがる整体</h1>
      <h2 style={{ fontSize: '1.25rem', margin: '8px 0 12px' }}>{title}</h2>
      {body}
    </main>
  )

  if (!id) {
    return shell('ご予約が見つかりませんでした', <p><a href="/booking-lite" style={{ color: '#a85b2a' }}>軽い予約ページから予約する</a></p>)
  }

  const reservation = await prisma.reservation.findUnique({ where: { id } })
  if (!reservation) {
    return shell('ご予約が見つかりませんでした', <p><a href="/booking-lite" style={{ color: '#a85b2a' }}>軽い予約ページから予約する</a></p>)
  }

  const menuRecord = await prisma.menu.findFirst({ where: { name: reservation.menu } })
  const price = menuRecord ? parseInt(menuRecord.price.toString()).toLocaleString() : ''

  return shell('ご予約が完了しました', (
    <>
      <p>ご予約ありがとうございます。当日はお気をつけてお越しください。</p>
      <div style={{ padding: '16px', borderRadius: '12px', background: '#fff', border: '2px solid #e8d5c4' }}>
        <p>日時：{formatDateJa(reservation.date)} {reservation.time}〜</p>
        <p>メニュー：{reservation.menu}{price ? ` ¥${price}` : ''}</p>
        <p>お名前：{reservation.name}</p>
        <p>電話番号：{reservation.phone}</p>
        <p>メールアドレス：{reservation.email}</p>
        <p>お支払い：現金のみ</p>
      </div>
      <p>変更・キャンセルは、<a href="/confirm" style={{ color: '#a85b2a' }}>予約の確認・変更・キャンセル</a>からお願いします。</p>
      <p><a href="/booking-lite" style={{ color: '#a85b2a' }}>軽い予約ページに戻る</a></p>
    </>
  ))
}
