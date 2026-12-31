// The cabinet pages Capy may point a student to. One list for both sides: the
// server puts it into the prompt and accepts only these paths back from the
// model, the browser turns a path into a button with the page's own name.
// `key` is the page's name in locales (as in the side menu), `area` is its
// name in the entitlement's `locked` list.
export const CAPY_PAGES = [
  { path: '/dashboard',            key: 'dashboard.overview',   about: 'Overview: current band and goal on one scale, the plan for today, the study streak.' },
  { path: '/listening',            key: 'dashboard.listening',  about: 'Listening tests: four recordings, each played once, answers checked with the line that proves them.' },
  { path: '/reading',              key: 'dashboard.reading',    about: 'Reading tests: three passages, 40 questions, 60 minutes, with an explanation for every answer.' },
  { path: '/dashboard/writing',    key: 'dashboard.writing',    area: 'writing',    about: 'Writing Task 1 and Task 2: the essay is checked by AI on the four IELTS criteria, with every mistake shown and explained.' },
  { path: '/dashboard/speaking',   key: 'dashboard.speaking',   area: 'speaking',   about: 'Speaking: a spoken interview with an AI examiner, Parts 1 to 3, then a band and feedback.' },
  { path: '/mock-tests',           key: 'dashboard.mockTests',  area: 'mockTests',  about: 'Mock tests: a full exam of 2 hours 45 minutes, all four parts in a row, with an overall band at the end.' },
  { path: '/vocabulary',           key: 'dashboard.vocabulary', area: 'vocabulary', about: 'Vocabulary: flashcards for learning and repeating words.' },
  { path: '/games',                key: 'dashboard.games',      about: 'Games: short games for words, spelling and grammar (guess the word, five letters, spelling sprint, synonyms, spot the error, right verb and others).' },
  { path: '/words',                key: 'dashboard.words',      about: 'Word list: words and idioms with examples and sound, with a search field.' },
  { path: '/challenge',            key: 'dashboard.challenge',  about: 'Challenge a friend: make a code, send it to a friend, take the same test and compare results.' },
  { path: '/dashboard/bro',        key: 'dashboard.bro',        about: 'Bro: a voice teacher who asks ten words aloud and the student answers aloud. One round is free, then a subscription is needed.' },
  { path: '/dashboard/study-plan', key: 'dashboard.studyPlan',  area: 'studyPlan',  about: 'Study plan: a personal plan up to the exam date, made by AI from the student\'s level and goal.' },
  { path: '/dashboard/roast',      key: 'dashboard.roast',      area: 'roast',      about: 'Strategy: a voice coach that talks through how to prepare and where the points are being lost.' },
  { path: '/dashboard/progress',   key: 'dashboard.progress',   about: 'Progress: band history by skill, weak question types, the log of everything done.' },
  { path: '/dashboard/settings',   key: 'dashboard.settings',   about: 'Settings: name, target score, password, interface language, light or dark theme, Telegram reviews, managing or cancelling the plan, deleting the account.' },
  { path: '/subscription',         key: 'nav.subscription',     about: 'Subscription: the plans, paying, and managing or cancelling the current plan.' },
] as const satisfies ReadonlyArray<{ path: string; key: string; about: string; area?: string }>

export type CapyPath = (typeof CAPY_PAGES)[number]['path']

const PATHS: ReadonlySet<string> = new Set(CAPY_PAGES.map(p => p.path))
export const isCapyPath = (value: unknown): value is CapyPath => typeof value === 'string' && PATHS.has(value)
