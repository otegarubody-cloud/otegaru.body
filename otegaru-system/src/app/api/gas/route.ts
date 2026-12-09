import { NextResponse } from 'next/server'

const GAS_URL = 'https://script.google.com/macros/s/AKfycby-mLIQe6MH3xq4G5LBlLv1RZqAcMAAp5dquqdC1mFp-aCikcPDsOOWb70Q4PsV8D4X/exec'

export async function GET() {
  try {
    const res = await fetch(GAS_URL, { next: { revalidate: 30 } })
    if (!res.ok) throw new Error('GAS responded ' + res.status)
    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ status: 'error' }, { status: 502 })
}

}
