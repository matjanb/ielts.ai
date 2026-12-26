export type BroLang = 'en' | 'ru' | 'kz' | 'ky' | 'uz'

/** `hint` is the clue for students who use the site in English. */
export interface BroWord { en: string; ru: string; kz: string; ky: string; uz: string; hint: string }

// Words Bro quizzes. The answer sits next to the question so that the model never
// has to translate from memory. Variants are separated by " / ".
const EASY: BroWord[] = [
  { en: 'kettle', ru: 'чайник', kz: 'шәйнек', ky: 'чайнек', uz: 'choynak', hint: 'you boil water in it' },
  { en: 'spoon', ru: 'ложка', kz: 'қасық', ky: 'кашык', uz: 'qoshiq', hint: 'you eat soup with it' },
  { en: 'pillow', ru: 'подушка', kz: 'жастық', ky: 'жаздык', uz: 'yostiq', hint: 'you put your head on it to sleep' },
  { en: 'towel', ru: 'полотенце', kz: 'сүлгі', ky: 'сүлгү', uz: 'sochiq', hint: 'you dry yourself with it' },
  { en: 'neighbour', ru: 'сосед', kz: 'көрші', ky: 'кошуна', uz: "qo'shni", hint: 'the person who lives next door' },
  { en: 'queue / line', ru: 'очередь', kz: 'кезек', ky: 'кезек', uz: 'navbat', hint: 'people waiting one behind another' },
  { en: 'scissors', ru: 'ножницы', kz: 'қайшы', ky: 'кайчы', uz: 'qaychi', hint: 'you cut paper with them' },
  { en: 'frying pan', ru: 'сковородка', kz: 'таба', ky: 'таба', uz: 'tova', hint: 'you fry eggs in it' },
  { en: 'onion', ru: 'лук', kz: 'пияз', ky: 'пияз', uz: 'piyoz', hint: 'a vegetable that makes you cry' },
  { en: 'lazy', ru: 'ленивый', kz: 'жалқау', ky: 'жалкоо', uz: 'dangasa', hint: 'someone who never wants to work' },
  { en: 'thief', ru: 'вор', kz: 'ұры', ky: 'ууру', uz: "o'g'ri", hint: 'a person who steals' },
  { en: 'salary / wage', ru: 'зарплата', kz: 'жалақы', ky: 'айлык акы', uz: 'maosh', hint: 'money you get every month for your job' },
  { en: 'fridge / refrigerator', ru: 'холодильник', kz: 'тоңазытқыш', ky: 'муздаткыч', uz: 'muzlatgich', hint: 'it keeps food cold' },
  { en: 'stubborn', ru: 'упрямый', kz: 'қыңыр', ky: 'өжөр', uz: 'qaysar', hint: 'someone who never changes their mind' },
]

const IELTS: BroWord[] = [
  { en: 'environment', ru: 'окружающая среда', kz: 'қоршаған орта', ky: 'айлана-чөйрө', uz: 'atrof-muhit', hint: 'the natural world around us' },
  { en: 'experience', ru: 'опыт', kz: 'тәжірибе', ky: 'тажрыйба', uz: 'tajriba', hint: 'what you gain by doing a job for years' },
  { en: 'government', ru: 'правительство', kz: 'үкімет', ky: 'өкмөт', uz: 'hukumat', hint: 'the people who run a country' },
  { en: 'advantage / benefit', ru: 'преимущество', kz: 'артықшылық', ky: 'артыкчылык', uz: 'afzallik', hint: 'a good side of something' },
  { en: 'to improve', ru: 'улучшать', kz: 'жақсарту', ky: 'жакшыртуу', uz: 'yaxshilash', hint: 'to make something better' },
  { en: 'to achieve', ru: 'достигать', kz: 'қол жеткізу', ky: 'жетишүү', uz: 'erishish', hint: 'to reach a goal' },
  { en: 'research', ru: 'исследование', kz: 'зерттеу', ky: 'изилдөө', uz: 'tadqiqot', hint: 'what scientists do to learn something new' },
  { en: 'responsibility', ru: 'ответственность', kz: 'жауапкершілік', ky: 'жоопкерчилик', uz: "mas'uliyat", hint: 'a duty to take care of something' },
  { en: 'unemployment', ru: 'безработица', kz: 'жұмыссыздық', ky: 'жумушсуздук', uz: 'ishsizlik', hint: 'when many people have no job' },
  { en: 'pollution', ru: 'загрязнение', kz: 'ластану', ky: 'булгануу', uz: 'ifloslanish', hint: 'dirt in the air and water' },
  { en: 'to increase', ru: 'увеличиваться', kz: 'көбею', ky: 'көбөйүү', uz: "ko'payish", hint: 'to become bigger in number' },
  { en: 'agriculture / farming', ru: 'сельское хозяйство', kz: 'ауыл шаруашылығы', ky: 'айыл чарбасы', uz: "qishloq xo'jaligi", hint: 'growing crops and keeping animals' },
  { en: 'society', ru: 'общество', kz: 'қоғам', ky: 'коом', uz: 'jamiyat', hint: 'all the people living together in a country' },
  { en: 'drought', ru: 'засуха', kz: 'құрғақшылық', ky: 'кургакчылык', uz: "qurg'oqchilik", hint: 'a long time without rain' },
  { en: 'to persuade / to convince', ru: 'убеждать', kz: 'көндіру', ky: 'ынандыруу', uz: "ko'ndirish", hint: 'to make someone agree with you' },
  { en: 'consequence', ru: 'последствие', kz: 'салдар', ky: 'кесепет', uz: 'oqibat', hint: 'the result of an action, usually bad' },
  { en: 'to develop', ru: 'развивать', kz: 'дамыту', ky: 'өнүктүрүү', uz: 'rivojlantirish', hint: 'to grow or make something more advanced' },
  { en: 'curious', ru: 'любопытный', kz: 'қызыққұмар', ky: 'кызыккыч', uz: 'qiziquvchan', hint: 'someone who wants to know everything' },
]

function sample<T>(items: T[], n: number, random: () => number): T[] {
  const pool = [...items]
  const out: T[] = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
  return out
}

/** Ten words: everyday ones to warm up, then mostly the vocabulary IELTS asks for. */
export function pickWords(random: () => number = Math.random): BroWord[] {
  const easy = sample(EASY, 3, random)
  const ielts = sample(IELTS, 7, random)
  return [...easy.slice(0, 2), ...ielts.slice(0, 4), easy[2], ...ielts.slice(4)]
}
