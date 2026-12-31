/** The database did not answer. Never treat it as "no subscription". */
export class DatabaseDownError extends Error {
  constructor(what: string, cause: unknown) {
    super(`Could not read ${what}`, { cause })
    this.name = 'DatabaseDownError'
  }
}
