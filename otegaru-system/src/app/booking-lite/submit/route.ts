// 予約ページの送信先。メインの予約フローと同じ createReservation を
// 呼び、成功時は完了ページへ、失敗時は理由を示す plain なエラーページを返す。
import { createReservation } from '../../actions'

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function errorPage(message: string, backHref: string) {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>予約できませんでした | おてがる整体</title></head><body style="max-width:640px;margin:0 auto;padding:20px 20px 48px;font-size:18px;line-height:1.8;color:#3a2e28;background:#fff"><p><a href="/booking-lite" style="color:#a85b2a">← 日付から選び直す</a></p><h1 style="font-size:1.6rem">おてがる整体</h1><h2 style="font-size:1.35rem">予約できませんでした</h2><div style="padding:20px;border-radius:12px;background:#fff;border:1px solid #d6d3d1;border-left:4px solid #a85b2a"><p>${escapeHtml(message)}</p></div><p><a href="${escapeHtml(backHref)}" style="color:#a85b2a">時間から選び直す</a></p><p><a href="/booking-lite" style="color:#a85b2a">日付から選び直す</a></p></body></html>`
}

export async function POST(req: Request) {
  const form = await req.formData()
  const name = String(form.get('name') ?? '').trim()
  const phone = String(form.get('phone') ?? '').trim()
  const email = String(form.get('email') ?? '').trim()
  const menu = String(form.get('menu') ?? '').trim()
  const date = String(form.get('date') ?? '').trim()
  const time = String(form.get('time') ?? '').trim()
  const notes = String(form.get('notes') ?? '').trim()
  const backHref = `/booking-lite?date=${encodeURIComponent(date)}&time=${encodeURIComponent(time)}`

  if (!name || !phone || !email || !menu || !date || !time) {
    return new Response(errorPage('入力されていない項目があります。お名前・電話番号・メールアドレス・メニューをご確認ください。', backHref), {
      status: 400,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    })
  }

  const res = await createReservation({ name, phone, email, menu, date, time, notes })

  if (!res.success || !res.id) {
    return new Response(errorPage(res.message || 'エラーが発生しました。もう一度お試しください。', backHref), {
      status: 400,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    })
  }

  return Response.redirect(new URL(`/booking-lite/done?id=${encodeURIComponent(res.id)}`, req.url), 303)
}
