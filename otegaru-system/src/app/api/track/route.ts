import { PrismaClient } from '@prisma/client'


const prisma = new PrismaClient()


export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const path = body?.path
    if (!path || typeof path !== 'string' || path.startsWith('/kanri-5279') || path.startsWith('/api')) {
      return new Response(null, { status: 204 })
    }
    const rawVid = body?.vid
    const vid = typeof rawVid === 'string' && /^[a-z0-9]{6,12}$/.test(rawVid) ? rawVid : null
    const ua = request.headers.get('user-agent') || ''
    const lowerUa = ua.toLowerCase()
    if (lowerUa.includes('bot') || lowerUa.includes('crawler') || lowerUa.includes('spider') || lowerUa.includes('preview')) {
      return new Response(null, { status: 204 })
    }
    const device = ua.includes('iPhone')
      ? 'iPhone'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPad') || ua.includes('Tablet')
          ? 'iPad・タブレット'
          : 'PC'
    const browser = ua.includes('Line/') || ua.includes('LINE')
      ? 'LINE'
      : ua.includes('Instagram')
        ? 'Instagram'
        : ua.includes('Safari') && !ua.includes('Chrome')
          ? 'Safari'
          : ua.includes('Chrome') || ua.includes('CriOS')
            ? 'Chrome'
            : 'その他'
    const now = new Date(Date.now() + 9 * 60 * 60 * 1000)
    const date = now.toISOString().slice(0, 10)
    const key = `access_${date}`
    const existing = await prisma.siteSetting.findUnique({ where: { key } })
    let data: { pages: Record<string, number>; devices: Record<string, number>; browsers: Record<string, number>; total: number; visitors: Record<string, { n: number; pages: Record<string, number>; device: string; browser: string }> } = { pages: {}, devices: {}, browsers: {}, total: 0, visitors: {} }
    if (existing) {
      try {
        const parsed = JSON.parse(existing.value)
        data = { pages: parsed.pages || {}, devices: parsed.devices || {}, browsers: parsed.browsers || {}, total: parsed.total || 0, visitors: parsed.visitors || {} }
      } catch {
        data = { pages: {}, devices: {}, browsers: {}, total: 0, visitors: {} }
      }
    }
    data.total += 1
    data.pages[path] = (data.pages[path] || 0) + 1
    data.devices[device] = (data.devices[device] || 0) + 1
    data.browsers[browser] = (data.browsers[browser] || 0) + 1
    if (vid) {
      const visitor = data.visitors[vid] || { n: 0, pages: {}, device, browser }
      visitor.n += 1
      visitor.pages[path] = (visitor.pages[path] || 0) + 1
      visitor.device = device
      visitor.browser = browser
      data.visitors[vid] = visitor
    }
    await prisma.siteSetting.upsert({
      where: { key },
      update: { value: JSON.stringify(data) },
      create: { key, value: JSON.stringify(data) },
    })
  } catch {
    // 集計に失敗しても訪問者の表示には影響させない
  }
  return new Response(null, { status: 204 })
}

