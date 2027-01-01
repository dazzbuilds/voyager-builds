// Everything that is said in the cove. Our own birds, our own words. [how it is said] is for the voice only and never shown.
// file of a line: public/s/say/<id>.ogg
export const CAST = {
  penguin: { name: 'Tuft', voice: 'vox_2SD6ZPQ27Y8809S83ZY5SBRXKW', pitch: 1.12 },     // you: small, grumpy, cannot fly
  goose: { name: 'Mayor Marge', voice: 'vox_0907AJCQJ498CV2V6BFJG14ATW', pitch: 1.08 },
  owl: { name: 'Osgood', voice: 'vox_3ZTX4ARV6C8D7RP0XBMY75V7JT', pitch: 1.05 },
  jay: { name: 'Pip', voice: 'vox_5XBG9JKDX29TQ8SY74M3ASZR7K', pitch: 1.18 },
  crow: { name: 'Soot', voice: 'vox_55Z8AVG3NK8868MC47KSHFBT6G', pitch: 1.06 },
  cockatoo: { name: 'Duchess', voice: 'vox_4GCTQZF59S93XBPHAYF8V6PJJW', pitch: 1.12 } }
const L = (who, text) => ({ who, text })
export const LINES = {
  // waking up
  o1: L('jay', '[whispering] Still asleep. Unbelievable.'), o2: L('goose', '[bossy, calling out] Out of bed! It is flying day! Everybody flies!'), o3: L('owl', '[dry, unhurried] Not everybody.'),
  o4: L('penguin', '[grumpy, just woken up] Yeah, yeah. I heard that.'), o5: L('crow', '[sly] Special delivery. One stick, two rubber bands, no refunds.'), o6: L('penguin', '[flat] This is a terrible idea. Move over.'),
  // you, in the air and after
  y1: L('penguin', '[shouting, thrilled] I am absolutely flying!'), y2: L('penguin', '[panicked] Wall. Wall. Wall!'), y3: L('penguin', '[dazed] Ow. Worth it.'), y4: L('penguin', '[muttering] I meant to land there.'),
  y5: L('penguin', '[smug] And that is how a brick does it.'), y6: L('penguin', '[spluttering] Cold! Cold! Lovely, actually.'), y7: L('penguin', '[delighted yell] Wooooah, slippery!'), y8: L('penguin', '[bored] Soot! Sling, please.'),
  // the goose
  g0: L('goose', '[brisk] Tuft! Wings straight, chin up. Oh. Well. Chin up.'), g1: L('goose', '[proud] Three bells hang in this cove. Ring them all, and the big sling reaches the mountain.'), g2: L('goose', '[sceptical] You? Dear, you have the wings of a spoon.'), g3: L('goose', '[softening] Fine. Knock down one roof and you are sweeping it.'),
  // the owl
  w0: L('owl', '[slow] Ah. The pedestrian.'), w1: L('owl', '[thoughtful] Flying is only falling with better manners.'), w2: L('owl', '[deadpan] Pull further back. Regret it later.'), w3: L('owl', '[dry] I was asleep for most of my life. I recommend it.'),
  // the jay
  j0: L('jay', '[fast, teasing] Hey, hey! Did you walk here? With your feet?'), j1: L('jay', '[bragging] I did nine loops before breakfast. Nine!'), j2: L('jay', '[excited] Bet you cannot hit the bell on the sea rock.'), j3: L('jay', '[laughing] Oh, I am so watching this.'),
  // the crow
  c0: L('crow', '[low, conspiratorial] Psst. Need a lift?'), c1: L('crow', '[sly] Whistle anywhere, and I drop you a sling. Do not ask where I get them.'), c2: L('crow', '[amused] The log flume starts by your door. Nobody told you, because it is funnier.'), c3: L('crow', '[pleased] A pleasure doing crimes with you.'),
  // the cockatoo
  d0: L('cockatoo', '[theatrical] Careful, darling, the feathers are fresh.'), d1: L('cockatoo', '[wistful, grand] I once flew over the snow gap. The slide behind it ruined my hair.'), d2: L('cockatoo', '[haughty] If you must crash, crash beautifully.'), d3: L('cockatoo', '[delighted] Finally, somebody with a sense of drama!'),
  // your answers
  a1: L('penguin', '[determined] I am ringing all three.'), a2: L('penguin', '[sarcastic] Thanks. Very moving.'), a3: L('penguin', '[curious] Any advice?'), a4: L('penguin', '[annoyed] Feet are underrated.'), a5: L('penguin', '[confident] Watch me.'), a6: L('penguin', '[suspicious] What does it cost?'), a7: L('penguin', '[grumpy] I was just leaving.'), a8: L('penguin', '[curious] What is up there?'),
  // what they shout when things happen
  h1: L('goose', '[outraged] My roof!'), h2: L('cockatoo', '[shrieking] I was in the bath!'), h3: L('owl', '[weary] Do come in.'), h4: L('jay', '[cackling] He hit the house! He hit the actual house!'), h5: L('crow', '[impressed] That one was insured. Probably.'),
  n1: L('jay', '[startled] Whoa! Watch it, brick!'), n2: L('goose', '[indignant] Right of way! Right of way!'), t1: L('crow', '[admiring] Now that is demolition.'), t2: L('owl', '[deadpan] It took a week to build.'), s1: L('cockatoo', '[amused] Four points. The splash was vulgar.'),
  b1: L('goose', '[surprised] Was that a bell?'), b2: L('jay', '[amazed] That is two! He got two!'), b3: L('goose', '[overjoyed, shouting] Three bells! The penguin flies!'), b4: L('owl', '[quietly moved] Well. Everybody, then.') }
// talking: near a bird you may speak. Each opens with a line, you pick an answer, they reply
export const TALK = {
  goose: { open: 'g0', say: [['a8', 'g1'], ['a1', 'g2', 'a5', 'g3'], ['a7']] }, owl: { open: 'w0', say: [['a3', 'w2'], ['a4', 'w1'], ['a2', 'w3']] },
  jay: { open: 'j0', say: [['a4', 'j1'], ['a5', 'j2'], ['a1', 'j3']] }, crow: { open: 'c0', say: [['a6', 'c1'], ['a3', 'c2'], ['a5', 'c3']] }, cockatoo: { open: 'd0', say: [['a8', 'd1'], ['a3', 'd2'], ['a1', 'd3']] } }
export const ON = { house: ['h1', 'h2', 'h3', 'h4', 'h5'], near: ['n1', 'n2'], tower: ['t1', 't2'], splash: ['s1'], bell: ['b1', 'b2', 'b3'], all: ['b4'], me: { fly: ['y1'], wall: ['y2'], hit: ['y3', 'y4'], good: ['y5'], sea: ['y6'], slide: ['y7'], call: ['y8'] } }
export const plain = t => t.replace(/\[[^\]]*\]\s*/g, '')
