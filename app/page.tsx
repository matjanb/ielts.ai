import { Home } from '@/components/landing/Home'
import { TrackView } from '@/components/analytics/TrackView'

export default function LandingPage() {
  return (
    <>
      <TrackView event="landing_viewed" />
      <Home />
    </>
  )
}
