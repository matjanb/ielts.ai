// Reading tests 1-19, fixes of January 2027: 16 questions had no answer in our shortened
// passages, some questions printed the answer of their neighbour, and seven "which
// paragraph" blocks named the topic of every paragraph next to its letter.
// Writes supabase/content_fixes/reading_2027_01.sql and updates explanations/reading-db.json.
// Usage: node content/reading-fixes.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const dbFile = new URL('explanations/reading-db.json', import.meta.url)
const db = JSON.parse(readFileSync(dbFile, 'utf8'))

// [test, a question of the passage, old phrase, new phrase]
const PASSAGES = [
  [2, 25, 'led to angry voices in the Senate.', 'led to angry voices in the Senate, which demanded punishment for the men behind them.'],
  [2, 20, 'the local coastline and sailing routes.', 'the local coastline and sailing routes, so they could easily slip away from any fleet sent after them.'],
  [2, 20, 'Caught in a trap, a slow merchant ship laden with goods had', 'Pirates waited for their victims there, and a slow merchant ship laden with goods had'],
  [2, 33, 'and then subsequently verify or reject it.', 'and then subsequently verify or reject it through a separate cognitive process.'],
  [2, 30, 'Regulatory agencies here tend', 'Regulatory agencies in the United States tend'],
  [2, 36, 'later tag the information as being either true or false.', 'later tag the information as being either true or false. The two steps do not even happen in the same place: the parts of the brain that take a statement in and store it are not the parts that question it afterwards.'],
  [3, 10, 'patented the first commercial telegraphy system.', 'patented the first commercial telegraphy system. In the United States, Samuel Morse was working on an invention of the same kind at about that time.'],
  [3, 11, "increased the country's economic output overall, many poor", "increased the country's economic output overall and brought a more comfortable life to the middle and upper classes, many poor"],
  [3, 27, 'She was the only woman to win the Fields Medal', 'In her lifetime she was the only woman to win the Fields Medal'],
  [3, 33, 'Some spin-off research looked in detail at 24 of the 3,000 children being studied who', 'The approach has been studied in a group of 3,000 children, and some spin-off research looked in detail at 24 of them who'],
  [3, 12, 'increased use of mechanised looms and knitting frames.', 'increased use of mechanised looms and knitting frames. Many of them had trained for years, and they feared that untrained machine operators would soon take their places.'],
  [3, 25, "common experience for athletes when they're under pressure.", "common experience for athletes when they're under pressure. How strongly it is felt depends on the importance of the event and on how much the athlete believes is expected of them."],
  [5, 19, 'Despite arising in the last half century, the new global', 'In a joint article, Julie Hunter, Julian Aguon and Pradeep Singh write that, despite arising in the last half century, the new global'],
  [5, 22, 'The surface of the Moon, Mars and even Venus have', 'They add that the surfaces of the Moon, Mars and even Venus have'],
  [6, 5, 'wholesalers and transport companies, not the producers.', 'wholesalers and transport companies, not the producers. The varieties on sale were picked because they can stand such long journeys, not because they taste good.'],
  [6, 10, 'uses 90% less water than a classic intensive farm for the same yield.', 'uses 90% less water than a classic intensive farm for the same yield. It also needs less electricity than any other way of growing the same crops: the sun provides the light, and the pumps run for only a few minutes an hour.'],
  [6, 12, 'take up a lot of space for not much return.', 'take up a lot of space for not much return. Nor can we ignore the calendar: under the open sky, nearly everything we grow has its season.'],
  [6, 17, 'One such approach is called', 'One approach that yields wood of this kind is called'],
  [6, 19, 'can help ease these issues through cutting procedures.', 'can help ease these issues through cutting procedures. In a Salvage Cut, the trees that are already infected or dying are taken out.'],
  [6, 20, 'so that there are two harvests.', 'so that there are two harvests, with money coming in more than once over ten years or longer.'],
  [6, 27, 'only about half of all missions have abided by this 25-year goal', 'only about half of all missions have met the goal of clearing a satellite out of the way within 25 years'],
  [6, 35, 'What happens to those that fail', 'What happens to the operators that fail'],
  [7, 14, 'A chess-playing AI that can defeat', 'A chess-playing AI can now defeat'],
  [7, 14, 'in just four hours? True, these', 'in just four hours. True, these'],
  [7, 36, 'regulated by clocks and basins', 'regulated by locks and basins'],
  [7, 25, "we'd be depriving some humans of the control they presently enjoy.", "we'd be depriving some humans, such as the senior doctors who take these decisions today, of the control they presently enjoy."],
  [10, 22, 'embedded in the various shops and residences surrounding', 'embedded in the various shops and homes surrounding'],
  [17, 1, 'The tree produces small, yellow,', 'Its dark green leaves are oval and end in a point. The tree produces small, yellow,'],
  [17, 5, 'the Arabs were the exclusive importers of the spice to Europe.', 'the Arabs were the exclusive importers of the spice to Europe. They sold it to Venetian merchants at a high price and kept its origin to themselves, so hardly anyone in Europe could say where it came from.'],
  [17, 7, 'took over the Banda Islands.', 'took over almost all of the Banda Islands.'],
  [17, 7, 'The British agreed.', 'The British agreed, and the Treaty of Breda of 1667 confirmed the exchange, which left every nutmeg island in Dutch hands.'],
  [17, 18, 'average annual mileage would double as a result.', 'average annual mileage would double as a result. Cars driven that hard would wear out sooner and have to be replaced, so factories might go on building as many of them as they do today.'],
  [17, 23, 'those who are challenged by existing mobility models may', 'those who are challenged by existing mobility models, such as older people and people with disabilities, may'],
  [17, 29, 'and used the landscape to suggest', 'and used his description of the landscape to suggest'],
  [17, 34, 'he has left behind with his loved ones.', 'he has left behind with his loved ones, and of how small and strange it seems to him at first.'],
  [17, 35, 'Robin Hanbury-Tenison said,', 'Robin Hanbury-Tenison, who has spent much of his life defending the rights of tribal peoples, said,'],
  [17, 39, "even two 'uncontacted' tribes.", "even two 'uncontacted' tribes, who had never met an outsider before me."],
  [17, 40, 'The era of specialists is upon us.', 'The land surface of our planet has been mapped, and what remains to be learned there is detail, such as the way a buffalo grazes. The era of specialists is upon us.'],
]
// [test, question, old phrase, new phrase]
const QUESTIONS = [
  [2, 24, 'to Rome resulted in calls for punishment.', 'to Rome resulted in calls for ___ (25) for the pirates responsible.'],
  [2, 25, 'Attacks on vessels transporting grain to Rome', 'Attacks on vessels transporting ___ (24) to Rome'],
  [3, 27, 'in the field of mathematics.', 'in the field of mathematics because no other woman won the Fields Medal in her lifetime.'],
  [6, 1, 'NO MORE THAN TWO WORDS from', 'NO MORE THAN TWO WORDS AND/OR A NUMBER from'],
  [6, 2, 'NO MORE THAN TWO WORDS from', 'NO MORE THAN TWO WORDS AND/OR A NUMBER from'],
  [6, 3, 'NO MORE THAN TWO WORDS from', 'NO MORE THAN TWO WORDS AND/OR A NUMBER from'],
  [6, 25, 'Some trees that are small, such as', 'Some trees, such as'],
  [6, 4, 'wide range of ___ (4) varieties used.', 'wide range of ___ (4) used.'],
  [6, 33, 'material that could cause explosions should', 'material that could cause ___ (34) should'],
  [6, 34, 'Any unused fuel or', 'Any unused ___ (33) or'],
  [7, 5, 'They were brought from Wales by', 'Geologists suggest that the bluestones were brought from Wales by'],
  [7, 38, 'While some cities from', 'Some cities from'],
  [7, 25, 'not having their current level of control.', 'not having their current level of ___ (26).'],
  [7, 26, 'It is therefore important that AI goals are appropriate so that discriminatory practices could be avoided regarding ___ (26).', 'Such a change would result in certain ___ (25) not having their current level of ___ (26). It is therefore important that AI goals are appropriate, so that discriminatory practices could be avoided.'],
  [10, 20, 'as a venue where opera is performed', 'as a venue where ___ (19) is performed'],
  [10, 21, 'including the storage of salt. It is now a market square with ___ (21) and homes', 'including the storage of ___ (20). It is now a market square with ___ (21) and ___ (22)'],
  [10, 22, 'with shops and ___ (22)', 'with ___ (21) and ___ (22)'],
  [13, 37, 'a string of numbers', 'a string of ___ (38)'],
  [17, 38, 'certain previously uncontacted people', 'certain previously ___ (39) people'],
  [17, 39, "He believes there is no need for further exploration of Earth's ___ (39), except to answer specific questions such as how buffalo eat.", 'The writer has experience of a large number of ___ (38), and was the first stranger that certain previously ___ (39) people had encountered.'],
  [17, 40, 'The time has long passed for the great continental voyages - another walk to the poles, another crossing of the Empty Quarter. We know how the ___ (40) of our planet lies.', "He believes there is no need for further exploration of Earth's ___ (40), except to answer specific questions such as how buffalo eat."],
  [27, 12, 'was right for the crop', 'was right for saffron'],
  [30, 36, 'instead of a mark.', 'instead of a grade.'],
]
// [test, questions, last letter, word]: the letters without the topics, as in the exam.
const LETTERS = [[2, 14, 19, 'G', 'paragraph'], [3, 14, 18, 'F', 'paragraph'], [4, 14, 17, 'H', 'paragraph'], [5, 14, 17, 'F', 'paragraph'], [6, 14, 18, 'G', 'paragraph'], [6, 27, 31, 'F', 'section'], [17, 14, 18, 'G', 'section']]
for (const [t, first, last, end, word] of LETTERS) for (let n = first; n <= last; n++) {
  const text = db.filter(s => s.title === `Reading Test ${t}`).flatMap(s => s.questions).find(q => q.n === n).text
  const all = 'ABCDEFGH'.slice(0, 'ABCDEFGH'.indexOf(end) + 1).split('')
  QUESTIONS.push([t, n, text.match(/^\[[^\]]*\]/)[0], `[Which ${word} contains the following information? Write the correct letter, A-${end}. NB You may use any letter more than once. ${all.map(l => `${l}=${word === 'section' ? 'Section' : 'Paragraph'} ${l}`).join(' ')}]`])
}
// [test, question, old key, new key]: more spellings accepted, nothing taken away.
const KEYS = [[3, 6, 'railway', 'railway(s)']]

const sql = v => `'${v.replaceAll("'", "''")}'`
const at = (t, n) => { for (const s of db.filter(s => s.title === `Reading Test ${t}`)) { const q = s.questions.find(q => q.n === n); if (q) return { s, q } } throw new Error(`no ${t} Q${n}`) }
const once = (text, part, where) => { if (text.split(part).length !== 2) throw new Error(`${where}: "${part}" is there ${text.split(part).length - 1} times`) }
const rows = { passage: [], question: [], key: [] }
for (const [t, n, from, to] of PASSAGES) {
  const { s, q } = at(t, n); once(s.passage, from, `${t} Q${n}`); s.passage = s.passage.replace(from, () => to)
  rows.passage.push(`(${sql(q.id)}, ${sql(from)}, ${sql(to)})`)
}
for (const [t, n, from, to] of QUESTIONS) {
  const { q } = at(t, n); once(q.text, from, `${t} Q${n}`); q.text = q.text.replace(from, () => to)
  rows.question.push(`(${sql(q.id)}, ${sql(from)}, ${sql(to)})`)
}
for (const [t, n, from, to] of KEYS) {
  const { q } = at(t, n); if (q.answer !== from) throw new Error(`key of ${t} Q${n} is ${q.answer}`); q.answer = to
  rows.key.push(`(${sql(q.id)}, ${sql(from)}, ${sql(to)})`)
}
writeFileSync(new URL('../supabase/content_fixes/reading_2027_01.sql', import.meta.url), `-- Built by content/reading-fixes.mjs. Texts of Reading passages and questions, one key that now
-- takes the plural too. Students' answers are not touched. Everything or nothing: a phrase that is not there
-- exactly once stops the whole script, so running it twice changes nothing.
do $fix$
declare r record; n int;
begin
  for r in select * from (values
${rows.passage.join(',\n')}
  ) v(q, a, b) loop
    update public.test_sections s set instructions = replace(s.instructions, r.a, r.b)
    where s.id = (select section_id from public.questions where id = r.q::uuid)
      and (length(s.instructions) - length(replace(s.instructions, r.a, ''))) = length(r.a);
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'passage of %: "%" is not there once', r.q, r.a; end if;
  end loop;
  for r in select * from (values
${rows.question.join(',\n')}
  ) v(q, a, b) loop
    update public.questions x set question_text = replace(x.question_text, r.a, r.b)
    where x.id = r.q::uuid and (length(x.question_text) - length(replace(x.question_text, r.a, ''))) = length(r.a);
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'question %: "%" is not there once', r.q, r.a; end if;
  end loop;
  for r in select * from (values
${rows.key.join(',\n')}
  ) v(q, a, b) loop
    update public.questions x set correct_answer = r.b where x.id = r.q::uuid and x.correct_answer = r.a;
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'key of question % is not "%"', r.q, r.a; end if;
  end loop;
end $fix$;
`)
writeFileSync(dbFile, JSON.stringify(db, null, 2) + '\n')
console.log(rows.passage.length, 'passages', rows.question.length, 'questions')
