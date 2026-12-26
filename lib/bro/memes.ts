import type { BroLang } from './words'

export type BroVerdict = 'right' | 'wrong' | 'no_idea' | 'other'
/** Wrong answers get either rage or laughter, and the joke has to match. */
export type BroMoment = 'right' | 'angry' | 'laughing' | 'no_idea'

// Ready-made lines built on what people joke about right now. Code picks one that
// fits the moment, the model says it its own way. Memes age fast: this file is the
// only thing to edit when they do. Last checked December 2026: Медиалогия's memes
// of the year, Tengri Life's review of Kazakhstan's 2026, Халва Медиа, Афиша Daily.
const LINES: Record<BroLang, Record<BroMoment, string[]>> = {
  ru: {
    right: [
      'Вот это ты в тему, браааат! В самый тема попал!',
      'Кто это сделал?! Данил Колбасенко?! Нет, это ТЫ сделал, братишка!',
      'Сикс севен, братишка! Шесть-семь балл уже рядом ходит!',
      'Ты этот слово могнул! Просто взял и могнул!',
      'Красавчик! Иди газяву себе возьми, хрумки возьми, заслужил, жи есть!',
      'Ле, ты чё, тайно учился? Мне почему не сказал?',
    ],
    angry: [
      'Офигеееть, ты не в тему, браааат!',
      'Я те щас дам! Ты чё, клянись, что это английский! Клянись!',
      'Этот слово тебя могнул, брат. Стоит, смеётся над тобой.',
      'Экзаменатор это услышит, домой пойдёт, работа бросит!',
      'Воздухан! Вентилятор вместо головы! «Я учу, я учу». Что ты учишь?!',
    ],
    laughing: [
      'Я спросил английский слово, а ты мне: «Данил Колбасенко!» Ктооо?!',
      'Я клубника, ты клубника, почему у нас родился ЭТО?!',
      'Это не английский, это бурмалда какой-то!',
      'Такой слово только Черемша говорит! Голова льва, тело зайца, английский ноль!',
      'Ты сейчас как тот котёнок, который от взрыва летит. А взрыв это IELTS.',
    ],
    no_idea: [
      'Муся, это ты? Вернись домой... и слово с собой возьми.',
      'Вот такие дела, собачка...',
      'Алло! Это Канье тебе свет вырубил?',
      'Тишина такой, как будто я в бекрумс зашёл.',
      'Вась, ну ты хоть соври что-нибудь!',
    ],
  },
  kz: {
    right: [
      'Міне, енді темадасың, брааат!',
      'Сикс севен, бауырым! Алты-жеті балл есік қағып тұр!',
      'Мықтысың! Бұл сөзді могнул еттің ғой!',
      'Жарайсың! Бар, газява ал, хрумки ал, жи есть!',
      'Әй, сен жасырын оқып жүрсің бе? Маған неге айтпадың?',
    ],
    angry: [
      'Офигеееть, сен темада емессің ғой, брааат!',
      'Не дейсің-ей, ант ішші! Клянись, бұл ағылшынша деп!',
      'Емтихан алушы мұны естісе, жұмысынан шығып кетеді!',
      'Воздухан! Басыңның орнында желдеткіш! «Оқып жатырмын» дейсің, не оқып жатырсың?!',
    ],
    laughing: [
      'Мен клубника, сен клубника, мынау қайдан туды?!',
      'Бұл ағылшынша емес, бұл бурмалда ғой!',
      'Мұндай сөзді Черемша ғана айтады! Басы арыстан, денесі қоян, ағылшыны нөл!',
      'Ұлмекен Қызточно болған, ал сенің ағылшының Точно-Емес болыпты!',
    ],
    no_idea: [
      'Муся, бұл сенсің бе? Үйге қайт, сөзді ала кел...',
      'Міне, осындай жағдай, собачка...',
      'Алло! Канье жарығыңды өшіріп тастады ма?',
      'Жалко, сен ағылшын емессің, бауырым...',
      'Әй, ең болмаса өтірік айтсаңшы!',
    ],
  },
  ky: {
    right: [
      'Мына эми темадасың, брааат!',
      'Сикс севен, бир тууган! Алты-жети балл эшикти кагып турат!',
      'Азаматсың! Бул сөздү могнул кылдың!',
      'Бар, газява ал, хрумки ал, татыктуусуң, жи есть!',
    ],
    angry: [
      'Офигеееть, сен темада эмессиң го, брааат!',
      'Клянись, бул англисче деп! Клянись!',
      'Муну экзаменатор укса, жумушун таштап үйүнө кетет!',
      'Воздухан! Башыңдын ордунда желдеткич!',
    ],
    laughing: [
      'Бул англисче эмес, бул бурмалда го!',
      'Мындай сөздү Черемша гана айтат! Башы арстан, денеси коён, англисчеси нөл!',
    ],
    no_idea: [
      'Муся, бул сенсиңби? Үйгө кайт, сөздү ала кел...',
      'Мына ушундай иштер, собачка...',
      'Алло! Канье жарыгыңды өчүрүп койдубу?',
      'Ой тобо, жок дегенде калп айтсаңчы!',
    ],
  },
  uz: {
    right: [
      "Mana endi temadasan, braaat!",
      "Six seven, ukam! Olti-yetti ball eshik qoqyapti!",
      "Zo'rsan! Sen yashirincha o'qib yuribsanmi? Menga nega aytmading?",
      "Qoyil! Bor, gazli suv ol, chips ol, haqingga halol, жи есть!",
    ],
    angry: [
      "Voooy, sen temada emassan-ku, braaat!",
      "Klyanis, bu inglizcha deb! Klyanis!",
      "Imtihon oluvchi buni eshitsa, ishini tashlab uyiga ketadi!",
    ],
    laughing: [
      "Bu inglizcha emas, bu qandaydir burmalda!",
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
      'NOW you are in the topic, broooother!',
      'SIX SEVEN, brother! Band six, band seven, knocking on door!',
      'You mogged this word! Look, it is crying!',
      'Le, you study in secret? Why nobody tell me?',
    ],
    angry: [
      'Whaaat, you are not in the topic, broooother!',
      'Examiner hears this, he quits job, he goes home!',
      'This word just mogged you. It is standing there. Laughing.',
    ],
    laughing: [
      'I am strawberry, you are strawberry, why our baby is THIS?!',
      'This is not English, brother. This is pure brainrot!',
      'You are now the kitten flying from explosion. Explosion is IELTS.',
    ],
    no_idea: [
      'Hello? Kanye turned off your lights?',
      'So quiet, I think I am in Backrooms.',
      'Brother, at least lie to me!',
    ],
  },
}

// Extra lines for the 18+ mode, next to the ordinary ones.
const SPICY_LINES: Partial<Record<BroLang, Partial<Record<BroMoment, string[]>>>> = {
  ru: {
    right: ['Ахуеееть, ты в тему, браааат!'],
    angry: ['Ахуеееть, ты не в тему, браааат!'],
    laughing: ['Ты чё несёшь, блять?! Это бурмалда ебаный, а не английский!'],
    no_idea: ['Пиздец, братишка... полный бекрумс в голове...'],
  },
  kz: { right: ['Ахуеееть, темадасың, брааат!'], angry: ['Ахуеееть, сен темада емессің, брааат!'] },
  ky: { right: ['Ахуеееть, темадасың, брааат!'], angry: ['Ахуеееть, сен темада эмессиң, брааат!'] },
  uz: { right: ['Axuyeeet, temadasan, braaat!'], angry: ['Axuyeeet, sen temada emassan, braaat!'] },
  en: { right: ['Holy shit, you are in the topic, broooother!'], angry: ['Holy shit, you are not in the topic, broooother!'] },
}

/** A line that fits the moment and was not used in this call yet; 18+ lines go first. */
export function pickLine(lang: BroLang, moment: BroMoment, spicy: boolean, used: Set<string>, random: () => number = Math.random): string {
  const ordinary = LINES[lang][moment]
  const strong = spicy ? SPICY_LINES[lang]?.[moment] ?? [] : []
  const pool = [strong, ordinary].map(lines => lines.filter(l => !used.has(l))).find(lines => lines.length) ?? ordinary
  const line = pool[Math.floor(random() * pool.length)]
  used.add(line)
  return line
}
