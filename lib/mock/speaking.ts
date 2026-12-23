// The course of the mock Speaking interview: 11–14 minutes, as in the exam.
//   Part 1   4–5 minutes of questions
//   Part 2   task card, 1 minute to prepare, up to 2 minutes to speak, one question
//   Part 3   4–5 minutes of discussion
// The page keeps the time and tells the examiner what to do; this file decides
// what that is. Pure functions, so the timing can be tested without a call.

export const PREP_SECONDS = 60
export const TALK_SECONDS = 120

export type SpeakingStage =
  | 'part1'
  | 'card'   // the examiner introduces the card
  | 'prep'   // one minute of silence for notes
  | 'begin'  // the examiner asks the candidate to start
  | 'talk'   // the long turn
  | 'round'  // one short question about it
  | 'part3'
  | 'close'  // the examiner ends the test
  | 'done'

export interface Moment {
  stage: SpeakingStage
  /** Seconds of the whole interview and of this stage. */
  total: number
  inStage: number
  /** Seconds since anybody last spoke; 0 while somebody is speaking. */
  quiet: number
  examinerBusy: boolean
  /** The candidate has finished an answer the examiner hasn't reacted to. */
  answered: boolean
  /** The candidate has said something in this stage. */
  spoke: boolean
  /** Times the examiner tried to get a silent candidate to speak since the last answer. */
  nudges: number
}

/** What happens next: the examiner speaks inside the stage, or a new stage begins. */
export type Step = { say: 'reply' | 'nudge' | 'more' } | { go: SpeakingStage } | null

const SILENCE = 12

export function nextStep(m: Moment): Step {
  if (m.examinerBusy) return null
  switch (m.stage) {
    case 'part1':
      if (m.total >= 300) return { go: 'card' } // 5 minutes: move on even in the middle of an answer
      if (m.answered) return m.total >= 255 ? { go: 'card' } : { say: 'reply' }
      if (m.quiet >= SILENCE) return m.nudges < 3 ? { say: 'nudge' } : { go: 'card' }
      return null
    case 'card': return { go: 'prep' }
    case 'prep': return m.inStage >= PREP_SECONDS ? { go: 'begin' } : null
    case 'begin': return { go: 'talk' }
    case 'talk':
      if (m.inStage >= TALK_SECONDS) return { go: 'round' }
      if (m.quiet < (m.spoke ? 4 : SILENCE)) return null
      return m.inStage < 60 && m.nudges === 0 ? { say: 'more' } : { go: 'round' }
    case 'round':
      return m.answered || m.inStage >= 45 || m.quiet >= SILENCE ? { go: 'part3' } : null
    case 'part3': {
      if (m.total >= 810) return { go: 'close' }
      const enough = m.total >= 760 || (m.inStage >= 270 && m.total >= 670)
      if (m.answered) return enough ? { go: 'close' } : { say: 'reply' }
      if (m.quiet >= SILENCE) return m.nudges < 3 && !enough ? { say: 'nudge' } : { go: 'close' }
      return null
    }
    case 'close': return { go: 'done' }
    case 'done': return null
  }
}

/** The microphone is off while the candidate has nothing to say. */
export function micIsOn(stage: SpeakingStage, examinerBusy: boolean): boolean {
  if (stage === 'part1' || stage === 'part3') return true
  return (stage === 'talk' || stage === 'round') && !examinerBusy
}

export function partOf(stage: SpeakingStage): 1 | 2 | 3 {
  return stage === 'part1' ? 1 : stage === 'part3' || stage === 'close' || stage === 'done' ? 3 : 2
}

const DIRECTIONS = {
  hello: 'The test begins. Greet the candidate, say your name and ask for their name.',
  nudge: 'The candidate is silent. Kindly repeat your last question in simpler words, or ask an easier one on the same topic.',
  more: 'The candidate stopped early. Say only one short sentence inviting them to say a little more about the topic.',
  card: 'Part 1 is over, even if the candidate was still speaking. Say: "Thank you. Now I\'m going to give you a topic, and I\'d like you to talk about it for one to two minutes. Before you talk, you\'ll have one minute to think about what you\'re going to say. You can make some notes if you wish. Here is your topic." Do not read the card aloud and ask nothing.',
  begin: 'The minute of preparation is over. Say: "All right? Remember, you have one to two minutes for this, so don\'t worry if I stop you. I\'ll tell you when the time is up. Can you start speaking now, please?"',
  round: 'The long turn is over, even if the candidate was still speaking. Say "Thank you.", then ask one short question about what they said that can be answered in a sentence.',
  part3: 'Part 2 is over. Say that you have been talking about this topic and would like to discuss one or two more general questions related to it, then ask the first question of Part 3.',
  close: 'The test is over, even if the candidate was still speaking. Say: "Thank you very much. That is the end of the speaking test." Ask nothing more.',
} as const

export function direction(name: keyof typeof DIRECTIONS): string {
  return `DIRECTION: ${DIRECTIONS[name]}`
}

/** After a page refresh the call is new, so the examiner has to be told where the test was. */
export function resumeDirection(stage: SpeakingStage, transcript: string): string {
  const where = stage === 'talk'
    ? 'The candidate is in the middle of the long turn of Part 2. Say: "Sorry about that. Please go on with your topic."'
    : `The test is in Part ${partOf(stage)}. Say once: "Sorry, we were cut off. Let's go on.", then ask your next question.`
  return `DIRECTION: The connection dropped and is back. Don't greet the candidate again and don't repeat questions. Said so far:\n${transcript.slice(-3000)}\n\n${where}`
}

/** IELTS gives band 1 when there is no speech to assess. */
export const SILENT_BAND = 1
export const MIN_SPEAKING_WORDS = 20
