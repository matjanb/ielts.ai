import type { BroLang } from './words'

export type BroVerdict = 'right' | 'wrong' | 'no_idea' | 'other'
type Moment = Exclude<BroVerdict, 'other'>

// Ready-made lines built on what people joke about right now. Code picks one that
// fits the moment, the model says it its own way. Memes age fast: this file is the
// only thing to edit when they do. Last checked December 2026: Медиалогия's memes
// of the year, Tengri Life's review of Kazakhstan's 2026, Халва Медиа.
const LINES: Record<BroLang, Record<Moment, string[]>> = {
  ru: {
    right: [
      'Сикс севен, братишка! Шесть-семь балл уже рядом ходит!',
      'Ты этот слово могнул! Просто взял и могнул!',
      'Красавчик! Иди газяву себе возьми, хрумки возьми, заслужил, жи есть!',
      'Ле, ты чё, тайно учился? Мне почему не сказал?',
    ],
    wrong: [
      'Это не английский, это бурмалда какой-то!',
      'Такой слово только Черемша говорит! Голова льва, тело зайца, английский ноль!',
      'Этот слово тебя могнул, брат. Стоит, смеётся над тобой.',
      'Экзаменатор это услышит, домой пойдёт, работа бросит!',
      'Ты сейчас как тот котёнок, который от взрыва летит. А взрыв это IELTS.',
      'Воздухан! Вентилятор вместо головы! «Я учу, я учу». Что ты учишь?!',
    ],
    no_idea: [
      'Вот такие дела, собачка...',
      'Алло! Это Канье тебе свет вырубил?',
      'Тишина такой, как будто я в бекрумс зашёл.',
      'Вась, ну ты хоть соври что-нибудь!',
    ],
  },
  kz: {
    right: [
      'Сикс севен, бауырым! Алты-жеті балл есік қағып тұр!',
      'Мықтысың! Бұл сөзді могнул еттің ғой!',
      'Жарайсың! Бар, газява ал, хрумки ал, жи есть!',
      'Әй, сен жасырын оқып жүрсің бе? Маған неге айтпадың?',
    ],
    wrong: [
      'Бұл ағылшынша емес, бұл бурмалда ғой!',
      'Мұндай сөзді Черемша ғана айтады! Басы арыстан, денесі қоян, ағылшыны нөл!',
      'Ұлмекен Қызточно болған, ал сенің ағылшының Точно-Емес болыпты!',
      'Емтихан алушы мұны естісе, жұмысынан шығып кетеді!',
      'Воздухан! Басыңның орнында желдеткіш! «Оқып жатырмын» дейсің, не оқып жатырсың?!',
    ],
    no_idea: [
      'Міне, осындай жағдай, собачка...',
      'Алло! Канье жарығыңды өшіріп тастады ма?',
      'Жалко, сен ағылшын емессің, бауырым...',
      'Әй, ең болмаса өтірік айтсаңшы!',
    ],
  },
  ky: {
    right: [
      'Сикс севен, бир тууган! Алты-жети балл эшикти кагып турат!',
      'Азаматсың! Бул сөздү могнул кылдың!',
      'Бар, газява ал, хрумки ал, татыктуусуң, жи есть!',
    ],
    wrong: [
      'Бул англисче эмес, бул бурмалда го!',
      'Мындай сөздү Черемша гана айтат! Башы арстан, денеси коён, англисчеси нөл!',
      'Муну экзаменатор укса, жумушун таштап үйүнө кетет!',
      'Воздухан! Башыңдын ордунда желдеткич!',
    ],
    no_idea: [
      'Мына ушундай иштер, собачка...',
      'Алло! Канье жарыгыңды өчүрүп койдубу?',
      'Ой тобо, жок дегенде калп айтсаңчы!',
    ],
  },
  uz: {
    right: [
      "Six seven, ukam! Olti-yetti ball eshik qoqyapti!",
      "Zo'rsan! Sen yashirincha o'qib yuribsanmi? Menga nega aytmading?",
      "Qoyil! Bor, gazli suv ol, chips ol, haqingga halol, жи есть!",
    ],
    wrong: [
      "Bu inglizcha emas, bu qandaydir burmalda!",
      "Imtihon oluvchi buni eshitsa, ishini tashlab uyiga ketadi!",
      "Sen hozir portlashdan uchib ketayotgan mushukchaga o'xshaysan. Portlash bu IELTS!",
      "Voy-bo'y, bu so'z sendan qochib ketdi-ku!",
    ],
    no_idea: [
      "Mana shunaqa gaplar, kuchukcha...",
      "Allo! Chiroqni o'chirib qo'yishdimi senda?",
      "Ukam, hech bo'lmasa yolg'on gapir!",
    ],
  },
  en: {
    right: [
      'SIX SEVEN, brother! Band six, band seven, knocking on door!',
      'You mogged this word! Look, it is crying!',
      'Le, you study in secret? Why nobody tell me?',
    ],
    wrong: [
      'This is not English, brother. This is pure brainrot!',
      'You are now the kitten flying from explosion. Explosion is IELTS.',
      'Examiner hears this, he quits job, he goes home!',
      'This word just mogged you. It is standing there. Laughing.',
    ],
    no_idea: [
      'Hello? Kanye turned off your lights?',
      'So quiet, I think I am in Backrooms.',
      'Brother, at least lie to me!',
    ],
  },
}

/** A line that fits the moment, skipping the ones already used in this call. */
export function pickLine(lang: BroLang, moment: Moment, used: Set<string>, random: () => number = Math.random): string {
  const all = LINES[lang][moment]
  let fresh = all.filter(l => !used.has(l))
  if (!fresh.length) { all.forEach(l => used.delete(l)); fresh = all }
  const line = fresh[Math.floor(random() * fresh.length)]
  used.add(line)
  return line
}
