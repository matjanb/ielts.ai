// The road to the database sometimes swallows one request for ten seconds or
// more while its neighbours answer at once. A read that has been silent for
// three seconds is therefore sent again, and the first good answer wins.
// Writes are never repeated: that could save something twice. Two POST requests
// are special: signing a link to a recording changes nothing, so it counts as a
// read, and renewing the sign-in is sent once but not waited for forever.

const RESEND_AFTER_MS = 3_000
const MAX_SENDS = 3
const GIVE_UP_MS = 20_000

type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export function hedged(
  send: Fetch,
  { resendAfter = RESEND_AFTER_MS, maxSends = MAX_SENDS, giveUp = GIVE_UP_MS } = {},
): Fetch {
  return (input, init) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const url = input instanceof Request ? input.url : String(input)
    if (url.includes('/auth/v1/token')) return send(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(giveUp) })
    const reads = method === 'GET' || method === 'HEAD' || (method === 'POST' && url.includes('/storage/v1/object/sign/'))
    if (!reads) return send(input, init)

    return new Promise<Response>((resolve, reject) => {
      const outer = init?.signal
      const sent: AbortController[] = []
      let waiting = 0
      let done = false
      let resend: ReturnType<typeof setTimeout> | undefined
      let bad: { answer: Response; control: AbortController } | undefined
      const takeBad = () => finish(() => resolve(bad!.answer), bad!.control)

      const finish = (settle: () => void, keep?: AbortController) => {
        if (done) return
        done = true
        clearTimeout(resend)
        clearTimeout(deadline)
        // Once a reply is chosen the caller can still cancel reading its body.
        if (!keep) outer?.removeEventListener('abort', onOuterAbort)
        for (const c of sent) if (c !== keep) c.abort()
        settle()
      }
      const onOuterAbort = () => {
        if (done) for (const c of sent) c.abort()
        else finish(() => reject(outer!.reason))
      }

      const attempt = () => {
        const control = new AbortController()
        sent.push(control)
        waiting++
        clearTimeout(resend)
        if (sent.length < maxSends) resend = setTimeout(attempt, resendAfter)
        send(input, { ...init, signal: control.signal }).then(
          res => {
            waiting--
            // A server failure is accepted only when no other copy may still succeed.
            if (res.status >= 500 && waiting > 0) { bad = { answer: res, control }; return }
            finish(() => resolve(res), control)
          },
          error => {
            waiting--
            if (waiting > 0) return
            if (bad) takeBad()
            else finish(() => reject(error))
          },
        )
      }

      // An AbortError: the database client does not start its own repeats after it.
      const deadline = setTimeout(
        () => bad ? takeBad() : finish(() => reject(new DOMException('The database did not answer in time', 'AbortError'))),
        giveUp,
      )
      if (outer?.aborted) return finish(() => reject(outer.reason))
      outer?.addEventListener('abort', onOuterAbort)
      attempt()
    })
  }
}

export const hedgedFetch: Fetch = hedged((input, init) => fetch(input, init))
