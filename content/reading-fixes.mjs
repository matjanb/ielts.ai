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
  [1, 2, 'a life-enhancing technology.\\n\\nTo early man', 'a life-enhancing technology. To early man'],
  [2, 1, 'This all changed in the early 1990s with', 'This changed with'],
  [2, 21, 'In the ancient times, the inhabitants of these areas relied heavily on marine resources.', 'In ancient times, the inhabitants of these areas relied far more on marine resources than on farming.'],
  [3, 1, 'A group of British workers who became known as Luddites were British weavers', 'The Luddites were British weavers'],
  [3, 14, 'But should the person feel there are too many demands placed on them, the more likely', 'But the more demands a person feels are placed on them, the more likely'],
  [3, 27, 'That trail took her', 'That hike took her'],
  [3, 27, 'Zurich Polytechnic - though they let him in because of high physics and maths scores.', 'Zurich Polytechnic, despite high physics and maths scores, and was only admitted a year later.'],
  [6, 27, 'hundreds to thousands of large constellations of satellites to space', 'large constellations of hundreds to thousands of satellites'],
  [7, 1, 'corresponding to astrological phenomena', 'corresponding to astronomical phenomena'],
  [7, 1, 'As early as the 1970s, geologists', 'Since the 1970s, geologists'],
  [7, 14, 'to smoke in restaurants are signs of progress', 'to smoke in restaurants, is a sign of progress'],
  [10, 14, '80 percent of the surrounding area when', "80 percent of the surrounding area's energy needs when"],
  [18, 25, 'could re-establish forest disturbance, creating', 'could re-establish the forest disturbance that allows new plants to grow, creating'],
  [18, 27, 'the BBC comedy Mr. Bean', 'the British comedy Mr. Bean'],
  [1, 2, 'Unable to make flame for themselves, the earliest', 'Unable to make flame for themselves, and with no idea that this was within their power, the earliest'],
  [1, 14, 'causing the phosphorus to self-combust.', 'causing the phosphorus to self-combust. A rival device, the Instantaneous Lightbox, had splints that caught fire when they were dipped in a small bottle of acid.'],
  [1, 16, 'It went on to extol the myth that without zoos these animals will', 'It listed a number of endangered animals and went on to extol the myth that without zoos they will'],
  [1, 23, 'The World Zoo Conservation Strategy (WZCS, September 1993).', 'The World Zoo Conservation Strategy (WZCS, September 1993), a document that sets out which zoos are fit for the task.'],
  [1, 24, 'Robin Hill Adventure Park on the Isle of Wight was', 'The federation in Britain has been no more careful: one of its members, Robin Hill Adventure Park on the Isle of Wight, was'],
  [1, 22, 'the international conference at London Zoo was held 30 years ago', 'the first international conference on breeding endangered species was held at London Zoo 30 years ago'],
  [1, 32, 'The ability to prefabricate building sections led', 'In the 1960s, the ability to prefabricate building sections led'],
  [1, 13, 'the Diamond Match Company pioneered book matches.', 'the Diamond Match Company pioneered book matches. A brewery soon had its name printed on ten million of them, and other firms copied the idea.'],
  [1, 15, 'tipped with potassium chlorate.', 'tipped with potassium chlorate. Walker had the recipe from William Congreve, a maker of army rockets.'],
  [1, 36, 'Such rapid and uncontrolled growth helped', 'Meanwhile, the new industries drew people from the countryside into the towns in great numbers, and this rapid and uncontrolled growth helped'],
  [1, 36, 'helped to turn parts of cities into slums.', 'left whole districts overcrowded, dirty and poor.'],
  [1, 37, 'A new style known as Modernism emerged.', 'A new style known as Modernism emerged. Its followers wanted a building to be plain and to do its job, so ornament of every kind was stripped away.'],
  [1, 31, 'By the 1930s many buildings', 'By the 1930s some buildings'],
  [1, 38, 'were among the most influential architects.', 'were among the most influential architects. However, the slump of the 1930s and then the war left little money for building, and it was only after 1950 that their ideas were widely put into practice.'],
  [1, 40, 'made possible by light steel frames and safe passenger lifts.', 'made possible by light steel frames and safe passenger lifts. Both were developed because space in the cities was running out and more people had to be housed on a smaller area of ground.'],
  [2, 25, 'led to angry voices in the Senate.', 'led to angry voices in the Senate, which demanded punishment for the attackers.'],
  [2, 20, 'had no other option but to surrender.', 'had no other option but to surrender. Knowing these waters so well, the pirates could then easily slip away from any fleet sent after them.'],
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
  [6, 5, 'wholesalers and transport companies, not the producers.', 'wholesalers and transport companies, not the producers. The varieties on sale were picked because they can stand journeys like these, not because they taste good.'],
  [6, 10, 'uses 90% less water than a classic intensive farm for the same yield.', 'uses 90% less water than a classic intensive farm for the same yield. It also needs less electricity than other types of farming: the sun provides the light, and the pumps run for only a few minutes an hour.'],
  [6, 12, 'take up a lot of space for not much return.', 'take up a lot of space for not much return. Nor can we ignore the calendar: under the open sky, nearly everything we grow has its season.'],
  [6, 17, 'One such approach is called', 'One approach that yields wood of this kind is called'],
  [6, 19, 'can help ease these issues through cutting procedures.', 'can help ease these issues through cutting procedures. In a Salvage Cut, the trees that are already infected or dying are taken out.'],
  [6, 20, 'so that there are two harvests.', 'so that there are two harvests, with money coming in more than once over ten years or longer.'],
  [6, 25, 'Many species like hawthorn provide', 'Many small species like hawthorn provide'],
  [6, 27, 'only about half of all missions have abided by this 25-year goal', 'only about half of all missions have met the goal of clearing a satellite out of the way within 25 years of the end of its working life'],
  [6, 35, 'What happens to those that fail', 'What happens to the operators that fail'],
  [7, 14, 'A chess-playing AI that can defeat', 'A chess-playing AI can now defeat'],
  [7, 14, 'in just four hours? True, these', 'in just four hours. True, these'],
  [7, 36, 'regulated by clocks and basins', 'regulated by locks and basins'],
  [7, 25, "we'd be depriving some humans of the control they presently enjoy.", "we'd be depriving some humans, such as the senior doctors who take these decisions today, of the control they presently enjoy."],
  [10, 22, 'embedded in the various shops and residences surrounding', 'embedded in the various shops and homes surrounding'],
  [18, 1, 'Dance might hold some of the answers.', 'Dance might hold some of the answers. Nobody is suggesting that commuters should waltz to the office, pleasant as that sounds.'],
  [18, 6, 'has a major impact on whether they are sustainable.', 'has a major impact on whether they are sustainable and on how well the people in them live.'],
  [18, 29, "people's guesses were correct approximately 60% of the time.", "people's guesses were correct approximately 60% of the time, and the figure was much the same from one society to the next."],
  [18, 39, 'based on provided profiles.', 'based on provided profiles. They were free to stop whenever they wanted.'],
  [18, 40, 'We suggest that humour is not only enjoyable but more importantly, energising.', "'We suggest that humour is not only enjoyable but more importantly, energising.'"],
  [18, 8, 'an engineering solution to pedestrian safety that makes crossings feel longer, introduces psychological barriers, and encourages', 'an engineering solution to pedestrian safety that also kept the traffic flowing. They steer people towards fixed access points, where the usual way over is to cross one carriageway, wait in the middle and then cross the other. This makes crossings feel longer, introduces psychological barriers, above all for those who are the least mobile, and encourages'],
  [18, 12, 'They divide communities', 'The rails divide communities'],
  [18, 18, 'the main way mammoths and Asian elephants differ.', 'the main way mammoths and Asian elephants differ. His team is working out which genetic traits made it possible for mammoths to survive so far north.'],
  [18, 19, 'and extra insulating fat.', 'and extra insulating fat, all of them ways of cutting down heat loss.'],
  [18, 26, 'than to bring back an extinct one.', 'than to bring back an extinct one, and in her view we are not doing nearly enough of that.'],
  [18, 28, 'so started recording his own laugh tracks.', 'so started recording his own laugh tracks. He wanted people on their sofas to feel that they were sitting in a full theatre and sharing the joke with everyone around them.'],
  [18, 30, 'and two high-status members.', 'and two high-status members. Each student was teased by the others in the group and then took a turn at teasing them.'],
  [18, 31, 'based on their position of power.', 'based on their position of power, whereas high-status individuals laughed in the same dominant way whichever part they were playing.'],
  [18, 31, 'significantly higher in status.', 'significantly higher in status. High-status individuals, however, were recognised as such even from the few submissive laughs that they produced.'],
  [18, 38, 'Analysis revealed that high-status', 'Analysis revealed that, just as the team had expected, high-status'],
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
  [2, 22, 'shortly after the Iliad and the Odyssey were written', "shortly after Thucydides' death"],
  [2, 22, 'in certain ancient Greek texts', 'in the work of an ancient Greek historian'],
  [2, 23, 'shortly after the Iliad and the Odyssey were written', "shortly after Thucydides' death"],
  [2, 23, 'in certain ancient Greek texts', 'in the work of an ancient Greek historian'],
  [2, 33, 'Spinoza believed that a distinct ___ (33) is involved in these stages.', 'Spinoza believed that people accept information first, and that a distinct ___ (33) is involved in verifying or rejecting it.'],
  [3, 13, 'who were arrested near Huddersfield', 'who were shot near Huddersfield'],
  [6, 10, 'Urban farming relies more on electricity than some other types of farming.', 'Aeroponic farming relies more on electricity than other types of farming.'],
  [18, 19, 'introducing Asian elephants to the tundra', 'returning mammoth-like animals to the tundra'],
  [18, 22, 'Repopulating the tundra would also have an impact on the environment, which could help to reduce temperatures and decrease ___ (22).', 'Repopulating the tundra could also help the environment by decreasing ___ (22).'],
  [1, 2, 'that they could not create fire', 'that they could create fire'],
  [1, 16, "London Zoo''s", "London Zoo's"],
  [1, 25, "the writer''s response to Colin Tudge''s prediction", "the writer's response to Colin Tudge's prediction"],
  [18, 31, 'In the fifth paragraph, what did', 'What did'],
  [2, 24, 'to Rome resulted in calls for punishment.', 'to Rome resulted in calls for ___ (25) for the pirates responsible.'],
  [2, 25, 'Attacks on vessels transporting grain to Rome', 'Attacks on vessels transporting ___ (24) to Rome'],
  [3, 27, 'Maryam Mirzakhani is regarded as ___ (27) in the field of mathematics.', 'In her time, Maryam Mirzakhani was ___ (27) among female mathematicians because of a prize that she had won.'],
  [6, 1, 'NO MORE THAN TWO WORDS from', 'NO MORE THAN TWO WORDS AND/OR A NUMBER from'],
  [6, 2, 'NO MORE THAN TWO WORDS from', 'NO MORE THAN TWO WORDS AND/OR A NUMBER from'],
  [6, 3, 'NO MORE THAN TWO WORDS from', 'NO MORE THAN TWO WORDS AND/OR A NUMBER from'],
  [6, 4, 'wide range of ___ (4) varieties used.', 'wide range of ___ (4) used.'],
  [6, 33, 'material that could cause explosions should', 'material that could cause ___ (34) should'],
  [6, 34, 'Any unused fuel or', 'Any unused ___ (33) or'],
  [7, 5, 'They were brought from Wales by', 'Geologists suggest that the bluestones were brought from Wales by'],
  [7, 38, "While some cities from ___ (38) times have aspects that can also be found in Leonardo's designs.", "Some cities from ___ (38) times already had aspects that later appeared in Leonardo's designs."],
  [7, 25, 'Such a change would result in certain ___ (25) not having their current level of control.', 'If AI were given a bigger role, certain ___ (25) would not have their current level of ___ (26).'],
  [7, 26, 'It is therefore important that AI goals are appropriate so that discriminatory practices could be avoided regarding ___ (26).', 'If AI were given a bigger role, certain ___ (25) would not have their current level of ___ (26). It is therefore important that AI goals are appropriate, so that discriminatory practices could be avoided.'],
  [10, 20, 'as a venue where opera is performed', 'as a venue where ___ (19) is performed'],
  [10, 21, 'including the storage of salt. It is now a market square with ___ (21) and homes', 'including the storage of ___ (20). It is now a market square with ___ (21) for customers and ___ (22) for residents, all'],
  [10, 22, 'with shops and ___ (22) incorporated', 'with ___ (21) for customers and ___ (22) for residents, all incorporated'],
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
// [test, question, old key, new key]: Mostly more ways to write the right answer. In 18 Q32 the videos were
// chosen for humour, contentment or neutral feelings: that is "emotion", not "enjoyment".
const KEYS = [[3, 6, 'railway', 'railway(s)'], [18, 32, 'G', 'F'],
  [1, 29, 'timber and stone', 'timber and stone // stone and timber // timber, stone'], [1, 35, 'co-existence of styles', 'Post Modern // Postmodern // co-existence of styles'], [6, 2, '1,000 kg', '1,000 kg // 1,000kg // 1,000 kilograms'], [7, 1, 'deer antlers', '(deer) antlers'], [7, 2, 'timber posts', '(timber) posts'], [18, 18, 'genetic traits', '(genetic) traits'], [18, 22, 'carbon emissions', '(carbon) emissions'], [18, 21, 'insulating fat', 'insulating fat // fat']]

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
writeFileSync(new URL('../supabase/content_fixes/reading_2027_01.sql', import.meta.url), `-- Built by content/reading-fixes.mjs. Texts of Reading passages and questions, ten keys
-- (nine take more ways to write the answer, one was wrong). Students' answers are not touched. Everything or nothing: a phrase that is not there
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
