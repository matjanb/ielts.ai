// Part 2 task cards for the mock interview, written for ielts.camp. The browser
// shows the card, the server puts the same card into the examiner's
// instructions, so only its number travels between them.

export interface CueCard { topic: string; points: [string, string, string]; explain: string }

export const CUE_CARDS: CueCard[] = [
  { topic: 'Describe a skill you learned outside school or work.', points: ['what the skill is', 'who or what helped you learn it', 'how long it took'], explain: 'why you decided to learn it' },
  { topic: 'Describe a place in your town or city that you like to show to visitors.', points: ['where it is', 'what people can see or do there', 'when you last went there'], explain: 'why you like showing it to visitors' },
  { topic: 'Describe an occasion when you had to wait a long time for something.', points: ['what you were waiting for', 'where you were', 'what you did while you waited'], explain: 'how you felt about waiting' },
  { topic: 'Describe a person who gave you useful advice.', points: ['who this person is', 'what the advice was', 'when you received it'], explain: 'how the advice helped you' },
  { topic: 'Describe something you bought that turned out to be very useful.', points: ['what it is', 'where you bought it', 'how often you use it'], explain: 'why it has been so useful to you' },
  { topic: 'Describe a journey that did not go as planned.', points: ['where you were going', 'who you were travelling with', 'what went wrong'], explain: 'how you dealt with the situation' },
  { topic: 'Describe a book or an article that changed your opinion about something.', points: ['what it was about', 'when you read it', 'what you thought before reading it'], explain: 'how it changed your opinion' },
  { topic: 'Describe a time when you helped someone you did not know well.', points: ['who the person was', 'what the problem was', 'what you did to help'], explain: 'how you felt after helping this person' },
  { topic: 'Describe a tradition in your family that you enjoy.', points: ['what the tradition is', 'when it takes place', 'who takes part in it'], explain: 'why it is important to your family' },
  { topic: 'Describe a piece of technology you would find it hard to live without.', points: ['what it is', 'how long you have had it', 'what you use it for'], explain: 'why it would be hard to live without it' },
  { topic: 'Describe a goal you hope to achieve in the next few years.', points: ['what the goal is', 'when you first thought about it', 'what you need to do to reach it'], explain: 'why this goal matters to you' },
  { topic: 'Describe a building you find interesting.', points: ['where it is', 'what it looks like', 'what it is used for'], explain: 'why you find it interesting' },
  { topic: 'Describe a time when you worked in a group to finish something.', points: ['who was in the group', 'what you had to do', 'what your own role was'], explain: 'how well the group worked together' },
  { topic: 'Describe a meal you remember well.', points: ['where you had it', 'who you were with', 'what you ate'], explain: 'why you still remember this meal' },
  { topic: 'Describe a change that made your daily life better.', points: ['what the change was', 'when it happened', 'what your life was like before'], explain: 'how it improved your daily life' },
  { topic: 'Describe a competition or a sports event you took part in or watched.', points: ['what kind of event it was', 'where it took place', 'what happened'], explain: 'how you felt about the result' },
  { topic: 'Describe a quiet place where you like to spend time.', points: ['where it is', 'how you found it', 'what you usually do there'], explain: 'why you feel comfortable in this place' },
  { topic: 'Describe a teacher or a coach you remember well.', points: ['who this person was', 'what they taught you', 'what their lessons were like'], explain: 'why you still remember this person' },
  { topic: 'Describe an event in your area that brought people together.', points: ['what the event was', 'when it took place', 'who came to it'], explain: 'why so many people wanted to take part' },
  { topic: 'Describe a decision that took you a long time to make.', points: ['what you had to decide', 'what the options were', 'who you talked to about it'], explain: 'whether you are happy with your decision now' },
]

export const PART1_TOPICS = [
  'food and cooking', 'weekends', 'music', 'public transport', 'shopping', 'the weather', 'friends', 'sport and exercise',
  'reading', 'mobile phones', 'mornings', 'parks and gardens', 'photographs', 'languages', 'films', 'neighbours',
]
