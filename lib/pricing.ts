// The one place prices live. Each plan's Paddle price must charge exactly this
// amount (NEXT_PUBLIC_PADDLE_PRICE_* in Vercel), or the site shows one sum and
// Paddle charges another.
export const MONTHLY_PRICE = 24.99

const BASE = [
  { id: '1mo',  nameKey: 'dur1',  price: 24.99,  months: 1,  popular: false, best: false },
  { id: '3mo',  nameKey: 'dur3',  price: 54.99,  months: 3,  popular: true,  best: false },
  { id: '12mo', nameKey: 'dur12', price: 129.99, months: 12, popular: false, best: true },
] as const

// Discounts are measured against paying monthly, so the crossed-out price is
// what the same months really cost on the monthly plan.
export const PLANS = BASE.map(p => {
  const fullPrice = Math.round(MONTHLY_PRICE * p.months * 100) / 100
  return {
    ...p,
    fullPrice,
    discountPct: p.months === 1 ? 0 : Math.round((1 - p.price / fullPrice) * 100),
  }
})

export type Plan = (typeof PLANS)[number]
