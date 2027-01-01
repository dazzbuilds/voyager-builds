// What is said: talking with a bird (its opening, your answers, its replies) and the shouts when things happen. One voice at a time.
import { CAST, LINES, TALK, ON, plain } from './covelines.js'

export const length = id => .7 + plain(LINES[id].text).length * .058
export function covetalk({ say, birds }) {
  let talk = null, clock = 0, busy = 0, shout = -9, line = null, waiting = [], lastOf = {}, bells = 0, why = ''
  // the line is heard, its bird's beak moves as long as the sound
  const speak = (id, by) => { const L = LINES[id], sec = say?.(id) || length(id); const b = L.who === 'penguin' ? null : by && by.kind === L.who ? birds.say(by, sec) : birds.say(L.who, sec); busy = sec; line = { id, sec, who: CAST[L.who].name, kind: L.who, text: plain(L.text), bird: b }; return sec }
  const end = () => { if (!talk) return; birds.release(talk.bird); talk = null }
  const offer = () => { const list = TALK[talk.bird.kind].say; talk.options = talk.left.map(i => plain(LINES[list[i][0]].text)); talk.idle = 0 }
  const api = {
    now: null,
    open(bird) { if (talk || !bird || !TALK[bird.kind]) return false; birds.hold(bird); waiting = []; talk = { bird, left: TALK[bird.kind].say.map((_, i) => i), queue: [TALK[bird.kind].open], options: null, last: false, idle: 0 }; busy = 0; line = null; show(); return true },
    choose(i) { if (!talk?.options || i < 0 || i >= talk.left.length) return false; const k = talk.left[i], seq = TALK[talk.bird.kind].say[k]; talk.left.splice(i, 1); talk.queue = [...seq]; talk.last = seq[0] === 'a7' || !talk.left.length; talk.options = null; busy = 0; line = null; show(); return true },
    // event: a key of ON ('house', 'near', ...), a key of ON.me ('fly', 'wall', ...), or what the flying and breaking report ({ type, ... })
    on(event) {
      const e = typeof event === 'string' ? { type: event } : event || {}; let key = e.type, list, urgent = false
      if (key === 'hit') key = e.what === 'house' ? 'house' : e.what === 'bird' ? 'near' : e.what === 'tower' ? (clock % 2 < 1 ? 'wall' : 'hit') : 'hit'
      else if (key === 'launch') key = 'fly'; else if (key === 'splash') key = lastOf.water === 'sea' ? 'splash' : 'sea', lastOf.water = key; else if (key === 'flume') key = 'slide'; else if (key === 'land') key = e.speed > 4 ? 'hit' : 'good'
      if (key === 'bell') { bells = Math.min(3, bells + 1); list = [ON.bell[bells - 1]]; urgent = true } else if (key === 'all') { list = ON.all; urgent = true } else list = ON[key] || ON.me[key]
      if (!list) return false
      let pool = list.length > 1 ? list.filter(id => id !== lastOf[key]) : list
      // the one whose house it was does the shouting
      if (key === 'house' && birds.popped) { const own = pool.filter(id => LINES[id].who === birds.popped.kind); if (own.length) pool = own }
      const id = pool[Math.random() * pool.length | 0]
      if (urgent) { lastOf[key] = id; waiting.push(id); return true }
      // a crash into a house is worth more than the near miss a moment before it
      const better = key === 'house' && why === 'near' && clock - shout < 1
      if (talk || waiting.length || (!better && (busy > 0 || clock - shout < 4))) return false
      why = key; lastOf[key] = id; shout = clock; speak(id, birds.popped); show(); return true },
    step(dt) {
      clock += dt; busy = Math.max(0, busy - dt)
      if (busy <= 0) {
        line = null
        if (waiting.length) { shout = clock; speak(waiting.shift(), birds.popped) }
        else if (talk) {
          if (talk.queue.length) speak(talk.queue.shift(), talk.bird)
          else if (talk.last) end()
          else if (!talk.options) offer()
        }
      }
      // you walk away, or keep it waiting for too long
      if (talk) { const b = talk.bird, you = birds.you; if ((talk.options && (talk.idle += dt) > 30) || (you.known && Math.hypot(b.p.x - you.x, b.p.z - you.z) > 4.5) || !b.hold) end() }
      show() },
    // stop talking at once (the story was skipped)
    hush() { end(); waiting = []; busy = 0; line = null; show() },
    bird: () => talk?.bird || null, line: () => line, speak(id, by) { const s = speak(id, by); show(); return s }
  }
  function show() { api.now = line ? { who: line.who, kind: line.kind, id: line.id, text: line.text, options: [] } : talk?.options ? { who: CAST[talk.bird.kind].name, kind: talk.bird.kind, id: null, text: '', options: talk.options } : null }
  return api
}
