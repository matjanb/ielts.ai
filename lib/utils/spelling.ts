// IELTS accepts British and American spelling alike. The tests and word lists are
// written in British English, so an American spelling is turned into the British one.
const AMERICAN: Record<string, string> = {
  neighborhood: 'neighbourhood', neighborhoods: 'neighbourhoods', program: 'programme', programs: 'programmes', advisor: 'adviser', advisors: 'advisers',
  ax: 'axe', gray: 'grey', plow: 'plough', plows: 'ploughs', tire: 'tyre', tires: 'tyres', mold: 'mould', molds: 'moulds', story: 'storey', stories: 'storeys',
  jewelry: 'jewellery', aluminum: 'aluminium', sulfur: 'sulphur', check: 'cheque', checks: 'cheques', license: 'licence', licenses: 'licences',
  defense: 'defence', defenses: 'defences', offense: 'offence', catalog: 'catalogue', catalogs: 'catalogues', dialog: 'dialogue', dialogs: 'dialogues',
  traveler: 'traveller', travelers: 'travellers', traveling: 'travelling', traveled: 'travelled', modeling: 'modelling', labeled: 'labelled', labeling: 'labelling',
  canceled: 'cancelled', fulfill: 'fulfil', skillful: 'skilful', mustache: 'moustache', pajamas: 'pyjamas', skeptical: 'sceptical', skeptic: 'sceptic',
  curb: 'kerb', airplane: 'aeroplane', airplanes: 'aeroplanes', draft: 'draught', drafts: 'draughts', cozy: 'cosy', maneuver: 'manoeuvre', maneuvers: 'manoeuvres',
}
const OUR = /\b(col|harb|flav|lab|fav|hon|behavi|neighb|rum|hum|od|vap|sav|tum|vig|parl|arm|endeav|glam|spl?end)or(s|y|ed|ing|ful|less|ite|ites|able|al)?\b/g
const RE = /\b(cent|theat|lit|fib|(?:kilo|centi|milli)?met|(?:milli|centi)lit|calib|sab|lust|spect|somb|meag)er(s)?\b/g
const ISE = /([a-z]{3})(i|y)z(e|es|ed|er|ers|ing|ation|ations|ational)\b/g

/** The British spelling of a lower-case text. */
export const british = (text: string) => text
  .replace(/[a-z]+/g, w => (Object.hasOwn(AMERICAN, w) ? AMERICAN[w] : w))
  .replace(OUR, '$1our$2').replace(RE, '$1re$2').replace(ISE, '$1$2s$3')
