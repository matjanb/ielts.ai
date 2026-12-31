// Client-side read of the user's billing state.
export interface Entitlement {
  subscribed: boolean
  freeMockUsed: boolean
  locked: string[]
  onboardingCompleted: boolean
}

/**
 * Throws when the plan cannot be read. A failure is not a free account: callers
 * must not send the student to the payment page or the newcomer questions.
 */
export async function getEntitlement(): Promise<Entitlement> {
  const res = await fetch('/api/entitlement')
  if (!res.ok) throw new Error(`entitlement ${res.status}`)
  return (await res.json()) as Entitlement
}
