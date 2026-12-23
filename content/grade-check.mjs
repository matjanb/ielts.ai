// Grades sample essays with the site's own examiner to see how strict it is.
//   node --env-file=.env.local content/grade-check.mjs
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url))
registerHooks({ resolve(spec, ctx, next) {
  if (spec === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true }
  if (spec.startsWith('@/')) return { url: pathToFileURL([root + spec.slice(2) + '.ts', root + spec.slice(2) + '/index.ts'].find(existsSync)).href, shortCircuit: true }
  return next(spec, ctx)
} })
const { gradeWriting } = await import('../lib/ielts/writingGrader.server.ts')
const w = JSON.parse(readFileSync(new URL('writing.json', import.meta.url)))[0]

const strong = `The line graph illustrates how the proportions of commuters using four means of transport changed in a European city over the four decades from 1980 to 2020.

Overall, the bus lost its position as the dominant way of getting to work and ended the period as the least popular, whereas cycling, after a slow start, recorded the most striking growth. Although the car was still the leading choice in 2020, it had long since passed its peak.

In 1980, 41% of workers took the bus, compared with 32% who drove. These positions were reversed within a decade: car use climbed to 45% in 1990 and reached a high of 54% in 2000, by which time bus travel had dropped to just 24%. From then on, however, driving became steadily less common, and its share stood at 35% in 2020, only slightly above its original level. The decline of the bus continued throughout, albeit more gently, to 18%.

The bicycle followed a very different path. Having accounted for a mere 9% of journeys in 1980 and 6% in both 1990 and 2000, it more than doubled to 14% in 2010 and then almost doubled again to 27%, overtaking both forms of public transport. Rail travel, by contrast, barely changed, fluctuating between 16% and 20% over the whole period.`
const samples = {
  't1 strong': strong,
  't1 strong, 2 small slips': strong.replace('45% in 1990', '48% in 1990').replace('just 24%', 'just 27%'),
  't1 strong, wrong data': strong.replace('41% of workers took the bus, compared with 32% who drove', '41% of workers drove, compared with 32% who took the bus').replace('These positions were reversed within a decade: car use climbed to 45% in 1990 and reached a high of 54% in 2000', 'This gap widened: car use climbed to 60% in 1990 and reached a high of 72% in 2000').replace('stood at 35% in 2020', 'stood at 50% in 2020').replace('to 18%', 'to 5%').replace('27%, overtaking', '40%, overtaking').replace('between 16% and 20%', 'between 25% and 35%'),
  't1 medium, no overview': `The graph shows how people travelled to work in one European city between 1980 and 2020. There are four types of transport in the graph.

In 1980 the car was 32% and in 1990 it was 45%. After that it increased to 54% in 2000. Then it decreased to 47% in 2010 and 35% in 2020. The bus was 41% in 1980 and it decreased to 33% in 1990. In 2000 it was 24% and in 2010 it was 20% and in the end it was 18%.

The train and metro was 18% in 1980. It was 16% in 1990 and 2000 and then it increased to 19% and 20%. The bicycle was 9% in 1980 and it decreased to 6% in 1990 and 2000. After that it increased to 14% in 2010 and it increased a lot to 27% in 2020.

So we can see that many people use different transport to go to work and the numbers are changing every ten years in this city.`,
  't1 weak': `This graph is about transport of people. People go to work with car, bus, train and bicycle in Europe city. Many people like car because it is fast and comfortable. In 1980 bus is 41 and car is 32. After car is more big and bus is go down. In 2000 car is very big 54 percent. After it go down because petrol is expensive and people want be healthy. Bicycle is small in first years but after it is more. In 2020 bicycle is 27. Train is same same all years, it is not change. I think bicycle is good for health and goverment must to make more road for bicycle. In my city also many people use car and it have big traffic. So all people must use bus and bicycle for nature.`,
  't2 strong': `Few urban policies divide opinion as sharply as the proposal to keep private cars out of city centres altogether. While some regard it as the only realistic cure for congestion and foul air, others fear that it would punish residents and drain the life from the very streets it is meant to improve. I believe that a ban is justified, but only where a credible alternative is already in place.

Those who favour a ban usually begin with public health. Exhaust fumes are concentrated precisely where the most people walk, work and wait for buses, so removing private vehicles benefits far more people than it inconveniences. There is also the question of space: a parked car occupies an area that could hold a dozen bicycles or a café terrace. Where shopping streets have been closed to traffic, traders who predicted disaster have often found that visitors on foot linger longer and spend more.

Opponents, however, raise objections that deserve a serious answer. A nurse finishing a shift at three in the morning cannot rely on a tram that stopped at midnight, and a person with limited mobility may be unable to walk from the edge of the zone. Small businesses may also lose customers from outlying towns with no rail link. In such circumstances, a sudden prohibition simply shifts the cost of cleaner air onto those least able to bear it.

In my view, these arguments concern how a ban is introduced rather than whether it should be. If exemptions are granted to disabled drivers and night workers, and if the money is first invested in frequent, affordable transport, most of the harm described above disappears, while the gains in health and public space remain.

In conclusion, although an ill-prepared ban could indeed do more harm than good, a gradual one supported by reliable public transport would make city centres healthier and more pleasant for the majority.`,
  't2 medium': `Nowadays many cities have a problem with traffic. Some people think private cars should be banned from city centres, but other people think it will make more harm. In this essay I will discuss both views and give my opinion.

On the one hand, there are some advantages of banning cars. Firstly, the air will be more clean because cars produce a lot of gases which are bad for health. For example, in big cities many people have problems with breathing. Secondly, there will be less traffic jams, so buses can go faster and people can come to work on time. Also, the streets will be more safe for children and old people.

On the other hand, a ban can create problems. Many people need their cars to go to work, because public transport is not good in every city. For example, if a person lives far from the centre, he must change two or three buses. Moreover, shops and restaurants in the centre can lose customers, because people will prefer to go to big shopping malls where they can park the car.

In my opinion, cars should be banned in the city centre, but the government should improve public transport first. If there are many buses and metro stations, people will not need cars and they will be happy with this decision.

In conclusion, banning cars has both advantages and disadvantages. I think it is a good idea if the public transport is developed well, because it is good for the environment and for the health of people.`,
  't2 weak': `In this days car is very big problem in city. Some people say car must be ban and some people say no. I will write about this.

First, car is bad because it make smoke. Smoke is bad for people and children is sick. Also car make noise and people can not sleep. In my city is many car and always traffic. If no car it will be good and clean.

But car is also good. Car is fast and you can go everywhere. If you have family you need car because bus is not comfortable. Also when is winter it is cold and you do not want to wait bus. People buy car with many money and they want use it.

I think car is good and bad. Government must do something about this problem. They must make more road and more bus. Also people must buy electric car because it no have smoke. In conclusion car have good side and bad side and every people must think about nature and about future of our children.`,
  't2 memorised, off topic': `It is an undeniable fact that technology plays a pivotal role in the contemporary world. In this day and age, this issue has sparked a heated debate among people from all walks of life. This essay will shed light on both sides of the coin before reaching a logical conclusion.

To begin with, there are a plethora of merits which cannot be overlooked. First and foremost, technology enhances the quality of life in a multitude of ways. For instance, a recent study conducted by a renowned university revealed that 80% of people benefit from smartphones. As a result, individuals can broaden their horizons and stay abreast of the latest developments in every field of knowledge.

On the flip side of the coin, every rose has its thorns. Excessive use of gadgets can lead to a sedentary lifestyle and detrimental effects on mental health. Moreover, the younger generation is becoming increasingly addicted to social networks, which has adverse repercussions for society as a whole and for family relationships in particular.

To recapitulate, having weighed up all the aforementioned arguments, I am inclined to believe that the advantages of technology outweigh its drawbacks by a wide margin. It is high time that governments and individuals joined forces to tackle this burning issue and to ensure a brighter future for the generations to come, because prevention is always better than cure.`,
}
const jobs = Object.entries(samples).flatMap(([name, content]) => {
  const t = name.startsWith('t1') ? '1' : '2'
  return (t === '1' ? [null, w.task1.reference] : [null]).flatMap(reference => [1, 2].map(() => ({ name: name + (reference ? ' +figure' : ''), args: { content, taskType: t, prompt: (t === '1' ? w.task1 : w.task2).text, reference } })))
})
const out = {}
await Promise.all(jobs.map(async j => {
  try {
    const { scored: s, feedback: f } = await gradeWriting(j.args)
    ;(out[j.name] ??= []).push(`${s.band_score} (${s.task_achievement}/${s.coherence_cohesion}/${s.lexical_resource}/${s.grammatical_accuracy})`)
    if (process.argv[2] === '-v') console.log(j.name, '|', f.criteria?.task?.evidence?.slice(0, 400), '\n')
  } catch (e) { (out[j.name] ??= []).push('ERR ' + e.message.slice(0, 80)) }
}))
console.log('overall (task/coherence/lexical/grammar)')
for (const j of new Set(jobs.map(x => x.name))) console.log(j.padEnd(36), out[j].join('   '))
