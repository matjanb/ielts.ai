// Idioms, grammar and verb drills. All texts are our own.

export interface Idiom { idiom: string; meaning: string; example: string; blank: string; topic: 'common' | 'feelings' | 'study' | 'time' | 'work' }

const i = (topic: Idiom['topic'], idiom: string, meaning: string, example: string, blank: string): Idiom => ({ topic, idiom, meaning, example, blank })

/** `blank` is the one word of the example that the fill-in game hides. */
export const IDIOMS: Idiom[] = [
  i('common', 'a blessing in disguise', 'Something that seems bad but turns out well', 'Losing that job was a blessing in disguise.', 'disguise'),
  i('common', 'beat around the bush', 'To avoid talking about the main point', 'Stop trying to beat around the bush and tell me.', 'bush'),
  i('common', 'barking up the wrong tree', 'Following a mistaken idea', 'If you blame me, you are barking up the wrong tree.', 'tree'),
  i('common', 'actions speak louder than words', 'What you do matters more than what you say', 'Do not just promise, because actions speak louder than words.', 'words'),
  i('common', 'the tip of the iceberg', 'A small visible part of a bigger problem', 'These complaints are only the tip of the iceberg.', 'iceberg'),
  i('common', 'hit the nail on the head', 'To say exactly the right thing', 'You hit the nail on the head with that answer.', 'nail'),
  i('common', 'sit on the fence', 'To avoid choosing a side', 'In an opinion essay you should not sit on the fence.', 'fence'),
  i('common', 'a piece of cake', 'Something very easy', 'After so much practice the test was a piece of cake.', 'cake'),
  i('feelings', 'over the moon', 'Extremely happy', 'She was over the moon when she got band 7.', 'moon'),
  i('feelings', 'under the weather', 'Feeling slightly ill', 'I am a bit under the weather today.', 'weather'),
  i('feelings', 'get cold feet', 'To become too nervous to do something', 'He started to get cold feet before the interview.', 'feet'),
  i('feelings', 'a weight off your shoulders', 'A great relief', 'Passing the exam was a weight off my shoulders.', 'shoulders'),
  i('feelings', 'on edge', 'Nervous and unable to relax', 'Everyone was on edge before the results.', 'edge'),
  i('feelings', 'let off steam', 'To get rid of strong feelings or energy', 'I go running to let off steam.', 'steam'),
  i('study', 'hit the books', 'To start studying hard', 'With a week left, it is time to hit the books.', 'books'),
  i('study', 'learn by heart', 'To memorise something exactly', 'Do not learn by heart whole essays.', 'heart'),
  i('study', 'pass with flying colours', 'To pass with a very high result', 'She passed with flying colours.', 'colours'),
  i('study', 'back to the drawing board', 'To start again from the beginning', 'The plan failed, so it is back to the drawing board.', 'board'),
  i('study', 'a steep learning curve', 'A lot to learn in a short time', 'Academic writing was a steep learning curve for me.', 'curve'),
  i('study', 'get the hang of', 'To learn how to do something', 'You will soon get the hang of skimming.', 'hang'),
  i('study', 'think outside the box', 'To look for new ideas', 'Part three rewards people who think outside the box.', 'box'),
  i('time', 'at the drop of a hat', 'Immediately, without hesitation', 'He would travel at the drop of a hat.', 'hat'),
  i('time', 'once in a blue moon', 'Very rarely', 'We see each other once in a blue moon.', 'blue'),
  i('time', 'in the nick of time', 'Just before it is too late', 'I submitted the form in the nick of time.', 'nick'),
  i('time', 'around the clock', 'All day and all night', 'The hospital works around the clock.', 'clock'),
  i('time', 'kill time', 'To do something while waiting', 'I read the news to kill time at the airport.', 'kill'),
  i('time', 'better late than never', 'Coming late is better than not coming', 'Your reply arrived, and better late than never.', 'late'),
  i('work', 'an uphill battle', 'A very difficult task', 'Convincing the manager was an uphill battle.', 'battle'),
  i('work', 'call it a day', 'To stop working for now', 'We are tired, so let us call it a day.', 'day'),
  i('work', 'cut corners', 'To do something cheaply or carelessly', 'Builders who cut corners put lives at risk.', 'corners'),
  i('work', 'learn the ropes', 'To learn how a job is done', 'New staff need a month to learn the ropes.', 'ropes'),
  i('work', 'on the same page', 'Sharing the same understanding', 'Let us check that we are on the same page.', 'page'),
  i('work', 'pull your weight', 'To do your fair share of work', 'In a team everyone must pull their weight.', 'weight'),
  i('work', 'the ball is in your court', 'It is your turn to decide', 'I have made my offer, so the ball is in your court.', 'court'),
]

/** One wrong sentence among three correct ones. */
export interface ErrorSet { wrong: string; right: string; why: string; others: [string, string, string] }

const e = (wrong: string, right: string, why: string, ...others: [string, string, string]): ErrorSet => ({ wrong, right, why, others })

export const ERRORS: ErrorSet[] = [
  e('The number of cars are increasing.', 'The number of cars is increasing.', '"The number of" takes a singular verb.', 'A number of students are absent.', 'The data show a clear trend.', 'Everyone has a different view.'),
  e('She has went to the library.', 'She has gone to the library.', 'After "has" use the past participle "gone".', 'He has been abroad twice.', 'They have taken the test.', 'I have written two essays.'),
  e('I am living here since 2019.', 'I have been living here since 2019.', '"Since" needs the present perfect.', 'I lived there for a year.', 'We have known him for ages.', 'She is studying at the moment.'),
  e('There is many reasons for this.', 'There are many reasons for this.', 'A plural noun needs "there are".', 'There is little evidence.', 'There are several options.', 'There is a clear pattern.'),
  e('People should to recycle more.', 'People should recycle more.', 'After "should" there is no "to".', 'We ought to act now.', 'They must pay the fee.', 'You can borrow my notes.'),
  e('He gave me some good advices.', 'He gave me some good advice.', '"Advice" is uncountable.', 'The information was useful.', 'She has a lot of experience.', 'We need more equipment.'),
  e('If I will have time, I will help.', 'If I have time, I will help.', 'After "if" use the present, not "will".', 'If it rains, we will stay in.', 'Unless you hurry, you will be late.', 'When she arrives, we will start.'),
  e('The government spend money on roads.', 'The government spends money on roads.', 'A singular subject needs "spends".', 'Prices rose last year.', 'The population grows every year.', 'Each child gets a book.'),
  e('This is the most easiest way.', 'This is the easiest way.', 'Do not use "most" with "-est".', 'It is a much cheaper option.', 'She is the best candidate.', 'The task was more difficult than before.'),
  e('I look forward to hear from you.', 'I look forward to hearing from you.', '"Look forward to" is followed by "-ing".', 'I am used to getting up early.', 'He avoids eating sugar.', 'We decided to leave.'),
  e('Despite of the rain, we went out.', 'Despite the rain, we went out.', '"Despite" has no "of".', 'In spite of the cost, it is popular.', 'Although it was late, she stayed.', 'Because of the noise, I moved.'),
  e('The children plays in the park.', 'The children play in the park.', '"Children" is plural.', 'The child plays in the garden.', 'Women earn less in some fields.', 'My friends live nearby.'),
  e('She is interested for science.', 'She is interested in science.', 'We say "interested in".', 'He is good at maths.', 'They depend on tourism.', 'I am afraid of heights.'),
  e('Less people read newspapers now.', 'Fewer people read newspapers now.', 'Countable nouns take "fewer".', 'There is less traffic today.', 'Fewer cars use this road.', 'We have less time than before.'),
  e('The pie chart illustrate the budget.', 'The pie chart illustrates the budget.', 'One chart "illustrates".', 'The graphs compare two cities.', 'The table gives the figures.', 'Both maps show the same village.'),
  e('It depends of the weather.', 'It depends on the weather.', 'We say "depend on".', 'She apologised for the delay.', 'He succeeded in passing.', 'We agree with you.'),
]

/** A sentence with a gap and four verb forms; the first option is the right one. */
export interface VerbSet { sentence: string; options: [string, string, string, string] }

const v = (sentence: string, ...options: [string, string, string, string]): VerbSet => ({ sentence, options })

export const VERBS: VerbSet[] = [
  v('My brother ___ a doctor.', 'is', 'are', 'am', 'be'),
  v('I ___ ready for the exam.', 'am', 'is', 'are', 'be'),
  v('The results ___ published yesterday.', 'were', 'was', 'are', 'been'),
  v('There ___ a library near my house.', 'is', 'are', 'were', 'have'),
  v('She ___ to work by bus every day.', 'goes', 'go', 'going', 'gone'),
  v('They ___ lived here for ten years.', 'have', 'has', 'are', 'did'),
  v('The city ___ grown quickly since 2000.', 'has', 'have', 'is', 'was'),
  v('While I ___ reading, the phone rang.', 'was', 'were', 'am', 'been'),
  v('Neither of the answers ___ correct.', 'is', 'are', 'were', 'be'),
  v('The police ___ looking for the driver.', 'are', 'is', 'was', 'has'),
  v('By next June I ___ finished the course.', 'will have', 'have', 'had', 'am'),
  v('If I ___ you, I would take the test.', 'were', 'am', 'be', 'been'),
  v('Water ___ at 100 degrees.', 'boils', 'boil', 'is boil', 'boiling'),
  v('The museum ___ built in 1890.', 'was', 'is', 'has', 'were'),
  v('Each of the students ___ a laptop.', 'has', 'have', 'are having', 'having'),
  v('We ___ never seen such a view.', 'have', 'has', 'are', 'were'),
  v('The new bridge is ___ built now.', 'being', 'been', 'be', 'was'),
  v('He suggested ___ a break.', 'taking', 'to take', 'take', 'taken'),
  v('The figures ___ fallen since May.', 'have', 'has', 'was', 'is'),
  v('My family ___ from Almaty.', 'comes', 'come', 'coming', 'are come'),
]
