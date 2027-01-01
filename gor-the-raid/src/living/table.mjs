// node src/living/table.mjs     every number of numbers.ts as a table for the README
import { open } from './load.mjs'; const { NUMBERS, LIVES, TASTE, COUNT } = await open(false), r = (n, x) => `| ${n} | ${x.v} | ${x.l} | ${x.why || 'as above'} |`, H = t => `\n**${t}**\n\n| Number | Value | Label | Source or reason |\n|---|---|---|---|`
console.log(H('Air, senses, needs, herd, hunt, grip, visitor, Triceratops')); for (const [k, x] of Object.entries(NUMBERS)) console.log(r(k, x))
console.log(H('What a kind can do')); for (const [k, l] of Object.entries(LIVES)) if (l.view.why || l.run || l.smells.v) for (const [n, x] of [['field of view, degrees', l.view], ['smells a hunter at, m', l.smells], ['full pace, m/s', l.run], ['seconds at full pace', l.sprint]]) if (x) console.log(r(`${k}: ${n}`, { ...x, why: x.why || 'guess after the kinds above' }))
console.log(H('How much a hungry hunter would like it, all equally near')); for (const [k, x] of Object.entries(TASTE)) console.log(r(k, { ...x, why: x.why || 'between the others' }))
console.log(H('How many live on the 7 hectares')); for (const [k, x] of Object.entries(COUNT)) console.log(r(k, { ...x, why: x.why || 'guess' }))
