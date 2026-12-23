import { Onest } from 'next/font/google'
import { LiveLanding } from '@/components/landing/LiveLanding'
import { TrackView } from '@/components/analytics/TrackView'

const onest = Onest({ subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'], weight: ['500', '600', '700', '800'], display: 'swap' })

export default function LandingPage() {
  return (
    <main className={onest.className}>
      <TrackView event="landing_viewed" />
      <LiveLanding fontFamily={onest.style.fontFamily} />
    </main>
  )
}
