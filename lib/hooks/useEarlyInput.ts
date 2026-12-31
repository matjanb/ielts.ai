'use client'

import { useEffect, useRef } from 'react'

// A field can be filled before the page's code has loaded: a slow phone, or a
// password manager. React does not hear that typing, so its state stays empty
// and the next redraw wipes the field. On load we copy what is already in the
// field into state. Attach the returned ref to the <input>.
export function useEarlyInput(onValue: (value: string) => void) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const typed = ref.current?.value
    if (typed) onValue(typed)
    // once, on load: later typing reaches React the usual way
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return ref
}
