begin;
insert into tests (id, title, type, book_number, test_number, difficulty, created_at, is_free) values
('a2600000-0000-4000-8000-001021000000', 'IELTS Academic — Writing Test 21', 'writing', 0, 21, 'hard', '2026-12-23T08:21:00Z', 'false'),
('a2600000-0000-4000-8000-001022000000', 'IELTS Academic — Writing Test 22', 'writing', 0, 22, 'hard', '2026-12-23T08:22:00Z', 'false'),
('a2600000-0000-4000-8000-001023000000', 'IELTS Academic — Writing Test 23', 'writing', 0, 23, 'hard', '2026-12-23T08:23:00Z', 'false'),
('a2600000-0000-4000-8000-001024000000', 'IELTS Academic — Writing Test 24', 'writing', 0, 24, 'hard', '2026-12-23T08:24:00Z', 'false'),
('a2600000-0000-4000-8000-001025000000', 'IELTS Academic — Writing Test 25', 'writing', 0, 25, 'hard', '2026-12-23T08:25:00Z', 'false'),
('a2600000-0000-4000-8000-001026000000', 'IELTS Academic — Writing Test 26', 'writing', 0, 26, 'hard', '2026-12-23T08:26:00Z', 'false'),
('a2600000-0000-4000-8000-001027000000', 'IELTS Academic — Writing Test 27', 'writing', 0, 27, 'hard', '2026-12-23T08:27:00Z', 'false'),
('a2600000-0000-4000-8000-001028000000', 'IELTS Academic — Writing Test 28', 'writing', 0, 28, 'hard', '2026-12-23T08:28:00Z', 'false'),
('a2600000-0000-4000-8000-001029000000', 'IELTS Academic — Writing Test 29', 'writing', 0, 29, 'hard', '2026-12-23T08:29:00Z', 'false'),
('a2600000-0000-4000-8000-001030000000', 'IELTS Academic — Writing Test 30', 'writing', 0, 30, 'hard', '2026-12-23T08:30:00Z', 'false'),
('a2600000-0000-4000-8000-001031000000', 'IELTS Academic — Writing Test 31', 'writing', 0, 31, 'hard', '2026-12-23T08:31:00Z', 'false'),
('a2600000-0000-4000-8000-001032000000', 'IELTS Academic — Writing Test 32', 'writing', 0, 32, 'hard', '2026-12-23T08:32:00Z', 'false'),
('a2600000-0000-4000-8000-001033000000', 'IELTS Academic — Writing Test 33', 'writing', 0, 33, 'hard', '2026-12-23T08:33:00Z', 'false'),
('a2600000-0000-4000-8000-001034000000', 'IELTS Academic — Writing Test 34', 'writing', 0, 34, 'hard', '2026-12-23T08:34:00Z', 'false'),
('a2600000-0000-4000-8000-001035000000', 'IELTS Academic — Writing Test 35', 'writing', 0, 35, 'hard', '2026-12-23T08:35:00Z', 'false'),
('a2600000-0000-4000-8000-001036000000', 'IELTS Academic — Writing Test 36', 'writing', 0, 36, 'hard', '2026-12-23T08:36:00Z', 'false'),
('a2600000-0000-4000-8000-001037000000', 'IELTS Academic — Writing Test 37', 'writing', 0, 37, 'hard', '2026-12-23T08:37:00Z', 'false'),
('a2600000-0000-4000-8000-001038000000', 'IELTS Academic — Writing Test 38', 'writing', 0, 38, 'hard', '2026-12-23T08:38:00Z', 'false'),
('a2600000-0000-4000-8000-001039000000', 'IELTS Academic — Writing Test 39', 'writing', 0, 39, 'hard', '2026-12-23T08:39:00Z', 'false'),
('a2600000-0000-4000-8000-001040000000', 'IELTS Academic — Writing Test 40', 'writing', 0, 40, 'hard', '2026-12-23T08:40:00Z', 'false')
on conflict (id) do update set title = excluded.title, type = excluded.type, book_number = excluded.book_number, test_number = excluded.test_number, difficulty = excluded.difficulty, created_at = excluded.created_at, is_free = excluded.is_free;

insert into test_sections (id, test_id, section_number, title, instructions, difficulty) values
('b2600000-0000-4000-8000-001021010000', 'a2600000-0000-4000-8000-001021000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001021020000', 'a2600000-0000-4000-8000-001021000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001022010000', 'a2600000-0000-4000-8000-001022000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001022020000', 'a2600000-0000-4000-8000-001022000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001023010000', 'a2600000-0000-4000-8000-001023000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001023020000', 'a2600000-0000-4000-8000-001023000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001024010000', 'a2600000-0000-4000-8000-001024000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001024020000', 'a2600000-0000-4000-8000-001024000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001025010000', 'a2600000-0000-4000-8000-001025000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001025020000', 'a2600000-0000-4000-8000-001025000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001026010000', 'a2600000-0000-4000-8000-001026000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001026020000', 'a2600000-0000-4000-8000-001026000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001027010000', 'a2600000-0000-4000-8000-001027000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001027020000', 'a2600000-0000-4000-8000-001027000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001028010000', 'a2600000-0000-4000-8000-001028000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001028020000', 'a2600000-0000-4000-8000-001028000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001029010000', 'a2600000-0000-4000-8000-001029000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001029020000', 'a2600000-0000-4000-8000-001029000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001030010000', 'a2600000-0000-4000-8000-001030000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001030020000', 'a2600000-0000-4000-8000-001030000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001031010000', 'a2600000-0000-4000-8000-001031000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001031020000', 'a2600000-0000-4000-8000-001031000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001032010000', 'a2600000-0000-4000-8000-001032000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001032020000', 'a2600000-0000-4000-8000-001032000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001033010000', 'a2600000-0000-4000-8000-001033000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001033020000', 'a2600000-0000-4000-8000-001033000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001034010000', 'a2600000-0000-4000-8000-001034000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001034020000', 'a2600000-0000-4000-8000-001034000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001035010000', 'a2600000-0000-4000-8000-001035000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001035020000', 'a2600000-0000-4000-8000-001035000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001036010000', 'a2600000-0000-4000-8000-001036000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001036020000', 'a2600000-0000-4000-8000-001036000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001037010000', 'a2600000-0000-4000-8000-001037000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001037020000', 'a2600000-0000-4000-8000-001037000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001038010000', 'a2600000-0000-4000-8000-001038000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001038020000', 'a2600000-0000-4000-8000-001038000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001039010000', 'a2600000-0000-4000-8000-001039000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001039020000', 'a2600000-0000-4000-8000-001039000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null),
('b2600000-0000-4000-8000-001040010000', 'a2600000-0000-4000-8000-001040000000', 1, 'Writing Task 1', 'You should spend about 20 minutes on this task. Write at least 150 words.', null),
('b2600000-0000-4000-8000-001040020000', 'a2600000-0000-4000-8000-001040000000', 2, 'Writing Task 2', 'You should spend about 40 minutes on this task. Write at least 250 words.', null)
on conflict (id) do update set test_id = excluded.test_id, section_number = excluded.section_number, title = excluded.title, instructions = excluded.instructions, difficulty = excluded.difficulty;

insert into questions (id, section_id, question_number, question_type, question_text, image_url, options, correct_answer, points) values
('c2600000-0000-4000-8000-001021010001', 'b2600000-0000-4000-8000-001021010000', 1, 'essay', 'The graph below shows how people in one European city travelled to work between 1980 and 2020.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-21.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"graph"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | 1980 | 1990 | 2000 | 2010 | 2020
Car | 32 | 45 | 54 | 47 | 35
Bus | 41 | 33 | 24 | 20 | 18
Train and metro | 18 | 16 | 16 | 19 | 20
Bicycle | 9 | 6 | 6 | 14 | 27

KEY FEATURES A STRONG ANSWER REPORTS:
- Bus was the most common way of travelling in 1980 (41%) and fell throughout the period to 18%, the lowest of the four in 2020.
- Car use rose to a peak of 54% in 2000 and then fell back to 35%, but was still the highest in 2020.
- Cycling was lowest until 2010 (6–14%) and then almost doubled to 27%, becoming the second most common.
- Train and metro use was the most stable (16–20%).', 1),
('c2600000-0000-4000-8000-001021020001', 'b2600000-0000-4000-8000-001021020000', 1, 'essay', 'Some people think that private cars should be banned from city centres. Others believe that such a ban would do more harm than good.

Discuss both these views and give your own opinion.', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001022010001', 'b2600000-0000-4000-8000-001022010000', 1, 'essay', 'The chart below shows the average number of minutes per day that adults in one country spent reading in 2022, by age group and type of material.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-22.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | 16–24 | 25–44 | 45–64 | 65 and over
Printed books | 8 | 11 | 19 | 34
Newspapers and magazines | 3 | 6 | 17 | 38
Text on screens | 52 | 41 | 28 | 14
Totals (calculated): 63, 58, 64, 86

KEY FEATURES A STRONG ANSWER REPORTS:
- Reading on screens falls steadily with age (52 to 14 minutes), while reading of printed books and newspapers rises with age.
- Screens are the main material for the three younger groups; for the over-65s both print types are far ahead (38 and 34 minutes).
- Newspapers and magazines show the widest gap between the youngest and oldest (3 against 38 minutes).
- In total the oldest group reads most (86 minutes); the other three groups are close together (58–64).', 1),
('c2600000-0000-4000-8000-001022020001', 'b2600000-0000-4000-8000-001022020000', 1, 'essay', 'In many countries, people read fewer books for pleasure than they did in the past.

What are the reasons for this?

What could be done to encourage people to read more?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001023010001', 'b2600000-0000-4000-8000-001023010000', 1, 'essay', 'The diagram below shows how olive oil is produced.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-23.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"process"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
1 olives harvested (Oct–Jan) → 2 leaves and stems removed → 3 washed in cold water → 4 crushed by steel rollers into a paste → 5 paste mixed slowly for 30–40 minutes at 27°C → 6 centrifuge separates it into solid waste (→ fuel or animal feed), water (→ cleaned and reused) and oil → 7 oil filtered → 8 stored in steel tanks at 15–18°C → 9 bottled in dark glass

KEY FEATURES A STRONG ANSWER REPORTS:
- Nine main stages, from harvesting to bottling: preparation, extraction, and finishing.
- The key stage is the centrifuge, which separates the paste into three products.
- Almost nothing is wasted: solids become fuel or animal feed and water is reused.
- A process should be described mainly in the present passive and in the correct order.', 1),
('c2600000-0000-4000-8000-001023020001', 'b2600000-0000-4000-8000-001023020000', 1, 'essay', 'Some people believe that governments should give financial support to traditional crafts and small producers. Others think that these should be allowed to disappear if they cannot make a profit.

Discuss both these views and give your own opinion.', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001024010001', 'b2600000-0000-4000-8000-001024010000', 1, 'essay', 'The maps below show the village of Ashcombe in 1990 and today.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-24.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"map"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
1990: main road running west–east; farmland in the north-west, north-east and south-west; 6 houses near the centre; village shop and primary school just south of the main road, east of the centre; river to the south crossed by a bridge; woodland in the south-east.
TODAY: north-west farmland → housing estate with 12 houses and a new road; north-east farmland → golf course; south-west farmland → supermarket with car park; village shop → café; primary school extended; eastern half of the woodland → campsite. Unchanged: main road, bridge, river, the 6 original houses.

KEY FEATURES A STRONG ANSWER REPORTS:
- All of the farmland has disappeared: it has been replaced by housing, a golf course, and a supermarket with a car park.
- The village has grown (12 new houses beside 6 old ones) and is now used more for shopping and leisure.
- The shop has become a café, the school has been enlarged, and half of the woodland is a campsite.
- The road, bridge, river and original houses are unchanged.', 1),
('c2600000-0000-4000-8000-001024020001', 'b2600000-0000-4000-8000-001024020000', 1, 'essay', 'In some countries, a growing number of young adults continue to live with their parents after they have finished their education.

Why is this the case?

Do you think this is a positive or a negative development?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001025010001', 'b2600000-0000-4000-8000-001025010000', 1, 'essay', 'The table below gives information about five museums in one city.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-25.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"table"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
Museum | Visitors in 2012 (thousands) | Visitors in 2022 (thousands) | Visitors under 25 in 2022 | Average length of visit in 2022 | Adult ticket in 2022
Science | 640 | 910 | 58% | 3 hrs 10 mins | $14
National History | 820 | 760 | 31% | 1 hr 50 mins | Free
Modern Art | 350 | 590 | 44% | 1 hr 25 mins | $18
Transport | 270 | 180 | 36% | 2 hrs 05 mins | $9
Maritime | 110 | 115 | 19% | 1 hr 15 mins | $6

KEY FEATURES A STRONG ANSWER REPORTS:
- The Science Museum overtook the National History Museum as the most visited (640 to 910 thousand, against 820 to 760).
- Modern Art grew fastest in proportion (350 to 590, about 69%); Transport lost a third of its visitors; Maritime hardly changed.
- The Science Museum has the youngest visitors (58% under 25) and the longest visits (3 hrs 10 mins); Maritime has the lowest figures for both.
- Price does not match popularity: the dearest museum (Modern Art, $18) grew strongly, while the free one lost visitors.', 1),
('c2600000-0000-4000-8000-001025020001', 'b2600000-0000-4000-8000-001025020000', 1, 'essay', 'Museums and art galleries should be free for everyone, even if this means that people have to pay higher taxes.

To what extent do you agree or disagree?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001026010001', 'b2600000-0000-4000-8000-001026010000', 1, 'essay', 'The charts below show what household waste consisted of in one country in 1990 and 2020. The table shows the average amount of waste produced per person.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-26.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
Material | 1990 | 2020
Food | 34% | 30%
Paper and card | 28% | 17%
Plastic | 8% | 24%
Glass | 11% | 7%
Metal | 7% | 4%
Other | 12% | 18%
Waste per person: 310 kg (1990), 465 kg (2020), i.e. up by half

KEY FEATURES A STRONG ANSWER REPORTS:
- Total waste per person rose by 50%, from 310 kg to 465 kg.
- Plastic tripled its share, from 8% to 24%, overtaking paper to become the second largest.
- Food stayed the largest category (34% and 30%), and in kilograms it actually increased because the total grew.
- Paper fell most (28% to 17%); glass and metal also fell; other waste rose from 12% to 18%.', 1),
('c2600000-0000-4000-8000-001026020001', 'b2600000-0000-4000-8000-001026020000', 1, 'essay', 'The companies that make products, rather than the people who buy them, should be responsible for the waste that these products create.

To what extent do you agree or disagree?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001027010001', 'b2600000-0000-4000-8000-001027010000', 1, 'essay', 'The graph below shows the sources of electricity in one country from 1990 to 2020, with projections until 2040.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-27.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"graph"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | 1990 | 2000 | 2010 | 2020 | 2030 | 2040
Coal | 62 | 52 | 38 | 20 | 8 | 2
Gas | 14 | 24 | 32 | 30 | 22 | 12
Nuclear | 24 | 23 | 24 | 26 | 24 | 22
Wind and solar | 0 | 1 | 6 | 24 | 46 | 64
2030 and 2040 are projections

KEY FEATURES A STRONG ANSWER REPORTS:
- Coal and wind/solar change places: coal falls from 62% to a projected 2%, wind and solar rise from nothing to a projected 64%.
- Gas rose to a peak of 32% in 2010 and is expected to fall to 12%.
- Nuclear is stable throughout, between 22% and 26%.
- In 2020 the four sources were close together (20–30%), with gas the largest.
- Figures after 2020 must be described as predictions.', 1),
('c2600000-0000-4000-8000-001027020001', 'b2600000-0000-4000-8000-001027020000', 1, 'essay', 'Some people suggest that rich countries should pay poorer countries to protect their forests and other natural areas instead of using them for economic development.

Do the advantages of this idea outweigh the disadvantages?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001028010001', 'b2600000-0000-4000-8000-001028010000', 1, 'essay', 'The diagram below shows how drinking water is produced from sea water.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-28.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"process"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
1 sea water passes metal screens (remove fish and seaweed) → 2 sand filters (remove small particles) → 3 high-pressure pump (about 60 bar) → 4 membranes that salt cannot pass through. Fresh water = 45%, brine = 55%. Fresh water → 5 minerals added → 6 storage tank → 7 homes and businesses. Brine → returned to the sea through a long pipe; energy recovered from the brine is used by the pump.

KEY FEATURES A STRONG ANSWER REPORTS:
- Seven stages: cleaning, separation under pressure, and preparation for use.
- At the membranes the flow divides: less than half (45%) becomes fresh water and 55% becomes brine.
- Two loops: brine goes back to the sea, and its energy goes back to the pump.', 1),
('c2600000-0000-4000-8000-001028020001', 'b2600000-0000-4000-8000-001028020000', 1, 'essay', 'In many parts of the world, there is not enough clean water for everyone who needs it.

What problems does this cause?

What measures could governments and individuals take to deal with the situation?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001029010001', 'b2600000-0000-4000-8000-001029010000', 1, 'essay', 'The charts below show the average monthly rainfall in one city and the number of trips made on the city’s hire bicycles in the same year.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-29.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec
Rainfall (mm) | 95 | 80 | 70 | 55 | 50 | 35 | 20 | 25 | 45 | 85 | 105 | 100
Trips (thousands) | 42 | 48 | 70 | 95 | 118 | 140 | 96 | 88 | 130 | 104 | 60 | 38

KEY FEATURES A STRONG ANSWER REPORTS:
- In general the two move in opposite directions: the wettest months (November–January) have the fewest trips.
- Trips peak at 140,000 in June, with a second peak of 130,000 in September.
- The exception is July and August: they are the driest months (20–25 mm), yet trips fall to 96,000 and 88,000.
- Lowest number of trips: 38,000 in December; heaviest rain: 105 mm in November.
- The reason for the summer fall is not given, so an explanation would be speculation.', 1),
('c2600000-0000-4000-8000-001029020001', 'b2600000-0000-4000-8000-001029020000', 1, 'essay', 'Employers should be required to give their staff time for physical exercise during the working day.

To what extent do you agree or disagree?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001030010001', 'b2600000-0000-4000-8000-001030010000', 1, 'essay', 'The plans below show the ground floor of a cinema now and the proposed plans for converting it into an arts centre.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-30.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"map"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
NOW: Screen 1 (320 seats) north-west, Screen 2 (180 seats) in the middle, storage and below it the manager’s office on the east side; lobby in the south with toilets on the left, ticket desk and snack bar on the right; entrance in the middle of the south side.
PROPOSED: Screen 1 → theatre with 250 seats; Screen 2 → divided into an art studio and a dance studio; storage → changing rooms; lobby → exhibition area; snack bar → larger café with outdoor seats on the east side; ticket desk moved slightly to the left. Unchanged: manager’s office, toilets, entrance, outer walls.

KEY FEATURES A STRONG ANSWER REPORTS:
- The building keeps its outer shape, entrance, toilets and office, but changes from showing films only to several kinds of arts activity.
- Screen 1 will become a theatre with fewer seats (320 to 250); Screen 2 will be split into two studios.
- Storage will become changing rooms, the lobby an exhibition area, and the snack bar a larger café with outdoor seating.
- The proposals should be described with future or "is to be" passive forms.', 1),
('c2600000-0000-4000-8000-001030020001', 'b2600000-0000-4000-8000-001030020000', 1, 'essay', 'Public money should be spent on facilities that most people use, such as parks and sports centres, and not on arts such as theatre and opera, which only a minority enjoy.

To what extent do you agree or disagree?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001031010001', 'b2600000-0000-4000-8000-001031010000', 1, 'essay', 'The chart below shows the proportion of different types of household in one country in three years, with a projection for 2031.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-31.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | 1971 | 1991 | 2011 | 2031 (projected)
One person | 17 | 27 | 34 | 41
Couple without children | 26 | 28 | 27 | 27
Couple with children | 48 | 34 | 27 | 21
Single parent | 4 | 8 | 9 | 8
Other | 5 | 3 | 3 | 3

KEY FEATURES A STRONG ANSWER REPORTS:
- One-person households more than double their share (17% to a projected 41%), becoming the largest type by 2011.
- Couples with children fall from almost half (48%) to a projected 21%.
- Couples without children hardly change (26–28%).
- Single parents doubled between 1971 and 1991 (4% to 8%) and then remained level; the 2031 figures are projections.', 1),
('c2600000-0000-4000-8000-001031020001', 'b2600000-0000-4000-8000-001031020000', 1, 'essay', 'In many countries today, more people than ever before are choosing to live alone.

Do the advantages of this trend outweigh the disadvantages?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001032010001', 'b2600000-0000-4000-8000-001032010000', 1, 'essay', 'The table below gives information about farming in four regions of one country in 1980 and 2020.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-32.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"table"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
Region | Number of farms 1980 | Number of farms 2020 | Average size (ha) 1980 | Average size (ha) 2020 | Farm workers 1980 | Farm workers 2020
North | 12,400 | 4,100 | 22 | 71 | 31,000 | 7,900
South | 18,900 | 11,200 | 14 | 23 | 52,000 | 30,500
East | 6,300 | 3,800 | 85 | 140 | 17,600 | 6,200
West | 9,800 | 9,100 | 19 | 20 | 21,400 | 22,700

KEY FEATURES A STRONG ANSWER REPORTS:
- Overall farms became fewer and larger and employed fewer people, except in the West, which hardly changed and gained some workers (21,400 to 22,700).
- The North changed most: farms fell by two thirds, average size more than tripled (22 to 71 ha), and workers fell by three quarters.
- The East had by far the largest farms in both years (85 and 140 ha).
- The South had the most farms and the most workers in both years.', 1),
('c2600000-0000-4000-8000-001032020001', 'b2600000-0000-4000-8000-001032020000', 1, 'essay', 'Some people fear that machines and computer programs will leave large numbers of people without work. Others argue that new technology always creates more jobs than it destroys.

Discuss both these views and give your own opinion.', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001033010001', 'b2600000-0000-4000-8000-001033010000', 1, 'essay', 'The diagrams below show how a hydroelectric station stores energy at night and produces electricity during the day.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-33.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"process"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
NIGHT (low demand): cheap surplus electricity from the national network drives a pump, which pushes water uphill through a pipe from the lower reservoir to the upper reservoir.
DAY (high demand): water flows down through the same pipe from the upper to the lower reservoir and turns a turbine connected to a generator, which supplies electricity to homes and factories.

KEY FEATURES A STRONG ANSWER REPORTS:
- The same water, reservoirs and pipe are used in both stages; only the direction of flow changes.
- At night the station uses electricity (pump, water moves up); in the day it produces electricity (turbine and generator, water moves down).
- It is a cycle that can be repeated every day, with the upper reservoir acting as a store of energy.
- The process should be described mainly in the present passive and in a clear order.', 1),
('c2600000-0000-4000-8000-001033020001', 'b2600000-0000-4000-8000-001033020000', 1, 'essay', 'Individuals can do very little to protect the environment. Only governments and large companies can make a real difference.

To what extent do you agree or disagree?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001034010001', 'b2600000-0000-4000-8000-001034010000', 1, 'essay', 'The graph below shows unemployment rates among adults with different levels of education in one country between 2000 and 2024.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-34.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"graph"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | 2000 | 2004 | 2008 | 2012 | 2016 | 2020 | 2024
No secondary qualifications | 11 | 10 | 12 | 21 | 17 | 15 | 13
Secondary qualifications | 6 | 5 | 6 | 11 | 8 | 7 | 5
University degree | 3 | 3 | 3 | 5 | 4 | 4 | 3

KEY FEATURES A STRONG ANSWER REPORTS:
- The lower the level of education, the higher the unemployment rate in every year.
- All three groups reached a peak in 2012 and then fell.
- The least qualified were hit hardest: 12% to 21% between 2008 and 2012, against 3% to 5% for graduates.
- By 2024 graduates were back at 3% and those with secondary qualifications at 5% (below the 2000 level), but the least qualified were still above their 2000 level (13% against 11%).', 1),
('c2600000-0000-4000-8000-001034020001', 'b2600000-0000-4000-8000-001034020000', 1, 'essay', 'In a number of countries, many university graduates are unable to find work that matches their qualifications.

What are the causes of this situation?

What can be done to improve it?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001035010001', 'b2600000-0000-4000-8000-001035010000', 1, 'essay', 'The charts below show how employees of one company spent their working time on days in the office and days at home. The table gives further information about the same employees.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-35.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
Activity | Office | Home
Individual work | 37% | 44%
Meetings | 28% | 34%
Email and messages | 17% | 15%
Informal conversation | 13% | 3%
Other | 5% | 4%
Length of working day: 8 hrs 10 mins / 8 hrs 55 mins
Productivity score: 6.2 / 7.1
Felt part of a team: 78% / 46%

KEY FEATURES A STRONG ANSWER REPORTS:
- Individual work and meetings take most of the time in both places, and both are larger at home (44% and 34% against 37% and 28%).
- The greatest difference is informal conversation: 13% in the office, 3% at home.
- At home the working day is 45 minutes longer and the productivity score higher.
- Far fewer employees feel part of a team at home (46% against 78%).', 1),
('c2600000-0000-4000-8000-001035020001', 'b2600000-0000-4000-8000-001035020000', 1, 'essay', 'More and more people now work from home for at least part of the week. Some people believe that this mainly benefits employees, while others think that it is employers who gain most.

Discuss both these views and give your own opinion.', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001036010001', 'b2600000-0000-4000-8000-001036010000', 1, 'essay', 'The plans below show the central square of a town now and how it will look after redevelopment in 2030.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-36.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"map"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
NOW: town hall in the north; roads on all four sides of the square; in the square a car park with 120 spaces, a statue and a taxi rank; shops to the west; an empty old market hall to the east; bus stops and post office on the south side.
2030: northern road → pedestrian street; western road → cycle path; eastern road → footpath; car park → garden with trees and benches; taxi rank → outdoor stage; empty market hall → food market; post office → entrance to an underground car park. Unchanged: town hall, shops, statue, southern road, bus stops.

KEY FEATURES A STRONG ANSWER REPORTS:
- The square will change from a place for vehicles to a place for people: three of the four roads will be closed to cars.
- The car park will become a garden and parking will move underground, with an entrance where the post office is now.
- An outdoor stage will replace the taxi rank, and the empty market hall will be used as a food market.
- The town hall, shops, statue, southern road and bus stops will remain.
- Future forms are needed for the 2030 plan.', 1),
('c2600000-0000-4000-8000-001036020001', 'b2600000-0000-4000-8000-001036020000', 1, 'essay', 'When an area of a town is going to be redeveloped, the opinions of the people who live there should be more important than those of planners and other experts.

To what extent do you agree or disagree?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001037010001', 'b2600000-0000-4000-8000-001037010000', 1, 'essay', 'The chart below shows the percentage of adults in one country who took part in six cultural activities at least once in 2005 and in 2023.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-37.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | Cinema | Public library | Museum | Live music | Theatre | Festival
2005 | 58 | 47 | 31 | 26 | 22 | 14
2023 | 43 | 25 | 36 | 39 | 17 | 33

KEY FEATURES A STRONG ANSWER REPORTS:
- The cinema was most popular in both years but fell from 58% to 43%.
- Three activities declined (cinema, library, theatre) and three grew (museum, live music, festival).
- The library fell most, from 47% to 25%, dropping from second to fifth place.
- Festivals rose most, from 14% (the lowest) to 33%; live music rose from 26% to 39% and became second.
- The gap between the most and least popular narrowed (44 points to 26).', 1),
('c2600000-0000-4000-8000-001037020001', 'b2600000-0000-4000-8000-001037020000', 1, 'essay', 'In some countries, traditional festivals have become occasions mainly for shopping and entertainment, and their original meaning is being forgotten.

Why has this happened?

Do you think this is a positive or a negative development?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001038010001', 'b2600000-0000-4000-8000-001038010000', 1, 'essay', 'The chart below shows how household spending on eight categories changed in one country between 2012 and 2022, and the share of total spending that each category represented in 2022.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-38.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"chart"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
Category | Change 2012–2022 | Share of spending in 2022
Housing | 34% | 31%
Health | 27% | 7%
Restaurants | 19% | 9%
Communication | 12% | 5%
Food | 8% | 16%
Transport | -6% | 13%
Clothing | -21% | 4%
Books and newspapers | -38% | 1%
Other categories: 14% of spending

KEY FEATURES A STRONG ANSWER REPORTS:
- Spending rose in five categories and fell in three.
- Housing rose most (+34%) and is also by far the largest share (31%), about twice as much as food (16%).
- Books and newspapers fell most (−38%) and are only 1% of spending; clothing fell by 21% to 4% of spending.
- Health rose by 27% but is still a small share (7%).
- A growth rate must not be confused with a share: large changes also occur in small categories.', 1),
('c2600000-0000-4000-8000-001038020001', 'b2600000-0000-4000-8000-001038020000', 1, 'essay', 'It has become common for people to borrow money in order to buy things that they do not really need.

What problems can this cause for individuals and for society?

What could be done to solve these problems?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001039010001', 'b2600000-0000-4000-8000-001039010000', 1, 'essay', 'The diagram below shows how food waste is turned into energy and fertiliser.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-39.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"process"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
1 food waste collected in sealed lorries → 2 plastic and metal removed → 3 crushed and mixed with water → 4 heated to 70°C for one hour → 5 sealed tank without oxygen, about 40°C, 3–4 weeks, bacteria break down the waste. Two products: liquid → fertiliser → spread on farmland; biogas → gas storage → (a) burned in an engine → electricity and heat (heat keeps the tank warm), (b) cleaned → fuel for buses.

KEY FEATURES A STRONG ANSWER REPORTS:
- A five-stage preparation and breakdown process followed by two separate product lines: fertiliser and biogas.
- The longest stage is the sealed tank (3–4 weeks at about 40°C); the hottest is the heating at 70°C for one hour.
- Biogas has two uses: electricity and heat, or fuel for buses.
- Part of the process is circular: heat from the engine keeps the tank warm.', 1),
('c2600000-0000-4000-8000-001039020001', 'b2600000-0000-4000-8000-001039020000', 1, 'essay', 'Some people think that schools should spend more time teaching practical skills, such as cooking and repairing things. Others believe that schools should concentrate on academic subjects.

Discuss both these views and give your own opinion.', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1),
('c2600000-0000-4000-8000-001040010001', 'b2600000-0000-4000-8000-001040010000', 1, 'essay', 'The graph below shows the amount of fish produced in one region between 1980 and 2020. The pie chart shows what the region’s fish farms produced in 2020.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', '/writing/task1-40.svg', '{"note":"Write at least 150 words.","minutes":20,"min_words":150,"task_type":"1","task_subtype":"graph"}'::jsonb, 'DATA SHOWN IN THE FIGURE:
 | 1980 | 1990 | 2000 | 2010 | 2020
Wild fish caught at sea | 62 | 68 | 66 | 59 | 51
Fish and shellfish from farms | 4 | 11 | 24 | 43 | 64
Farm production in 2020: Salmon 46%, Sea bass 21%, Trout 18%, Mussels 15%

KEY FEATURES A STRONG ANSWER REPORTS:
- Wild catches rose slightly to 68 thousand tonnes in 1990 and then fell to 51.
- Farm production rose sixteen-fold, from 4 to 64 thousand tonnes, and overtook wild fish between 2010 and 2020.
- Total production therefore grew from 66 to 115 thousand tonnes.
- Salmon made up almost half of farm production in 2020 (46%); the other three were between 15% and 21%.', 1),
('c2600000-0000-4000-8000-001040020001', 'b2600000-0000-4000-8000-001040020000', 1, 'essay', 'Some people believe that everyone should be encouraged to eat much less meat and fish in order to protect the natural world.

Do the advantages of this outweigh the disadvantages?', null, '{"note":"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.","minutes":40,"min_words":250,"task_type":"2"}'::jsonb, null, 1)
on conflict (id) do update set section_id = excluded.section_id, question_number = excluded.question_number, question_type = excluded.question_type, question_text = excluded.question_text, image_url = excluded.image_url, options = excluded.options, correct_answer = excluded.correct_answer, points = excluded.points;
commit;
