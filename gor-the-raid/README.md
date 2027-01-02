# GOR: the raid

A winter action game in the browser. At night an ember flies out of a dying fire, and Gor follows it over the black ice to the First Wolf and the dead of his clan; then an ice serpent breaks up through the lake under the northern lights. He wakes to a burning village: fists in the longhouse, sneaking at the stores, axe fights, torch bearers at an open wall, war wolves, a frost troll, a seventy-metre ice serpent that is first fought and then ridden, and a warlord who has to be beaten in three different ways. About 8 to 12 minutes, 13 parts.

**[Play it](https://8080-agrnbyca2fp2i7gfiz72aa7hy4.instabox.tech)**: a computer with mouse, keyboard and a graphics card, in Chrome. On a first visit the title stands after about 30 MB; everything else comes behind it, while you read the keys or play. The page may need a few seconds to wake up.

![The ice serpent breaks out among the dead](docs/serpent-of-the-dead.webp)
![The storm of burning arrows](docs/fire-storm.webp)
![Riding the serpent](docs/ride.webp)

## Controls

Press **H** in the game at any time for the full guide.

| Key | Does |
|---|---|
| Mouse, W A S D, Shift | look, walk, run |
| Left mouse | strike; hold for a heavy blow |
| Right mouse, then left | aim, throw the axe |
| R | call the axe back; it cuts whoever stands in its way |
| Q | block; just before the blow lands: parry |
| Space | dodge |
| C | crouch, sneak |
| F | kick, also into a fire; from behind, unseen: silent kill |
| V | headbutt, also through a guard |
| X | rage, when the red vein is full |
| T, held | the Stillness: the world stands, he does not |
| Z | keep the eye on one enemy |
| E | act, when the sign shows |
| H, Esc, M | guide, pause, sound |

`?beat=volley` in the address starts at the fire storm. Others: `ember`, `lake`, `wolf`, `wake`, `yard`, `stores`, `ward`, `troll`, `ice`, `ride`, `duel`, `end`. With `?auto=1` a robot plays.

## What answers what

- Blows aim at a place on the other body, stay in it for a moment and mark it; while you strike one, the next one comes at your side.
- The troll's fists cannot be blocked. In its hand, strike the thumb; the scaffold falls on it if it is lured there.
- The serpent comes up where its shadow waits under the ice. When it misses, its teeth stick in the ice for a moment.
- On its back: drive the old harpoons home, hold on when it tenses, strike at the jaws when it turns its head.

## Made with Voyager

The three orc models were generated in Voyager from reference pictures. Further characters, voices, sound effects and music were generated there for this game too. Everything else is code: three.js, WebGL 2, TypeScript, no game engine. All sources are in [CREDITS.md](CREDITS.md).

## The code

The code is open source under the [MIT licence](../LICENSE); what that covers and what not is in [WHAT-IS-COVERED.md](../WHAT-IS-COVERED.md). The game's models, textures, motion and sound are **not** in this repository: some of them may be used inside a game but not passed on as files. Without them the code builds, but the game has nothing to show, so to play it, use the link above.

With the data archive at hand (Node 22 or newer):

    npm install
    npm run data -- <path to gor-the-raid-data.zip>   # unpacks it into public/
    npm run dev       # http://127.0.0.1:5210
    npm run build     # finished game in dist/
    npm run play      # serves dist/ and opens it

`npm run web` makes the packed version for the internet (needs Python with Pillow 11.3 or newer, for AVIF, and Chrome: it opens the game once to note which files and which graphics programs the title needs). `node play.mjs --dir web --host 0.0.0.0 --port 8080` serves it.

## Where things are

| Folder | What |
|---|---|
| `src/raid` | the story, part by part; fire storm, dream and ending |
| `src/me`, `src/fight` | the hero, his camera, blows, throw, enemies |
| `src/orcs` | bodies, cloth, hair, skin, wounds |
| `src/wyrm`, `src/spirit`, `src/ward`, `src/fort` | serpent, other world, village |
| `src/snow`, `src/winter`, `src/ice`, `src/gale`, `src/light` | deep snow, frozen lake, wind, light |
| `src/ui/guide.ts` | every word of the guide |
| `src/core/quality.ts` | keeps the picture sharp and smooth by itself |

## Checks

- `node scripts/keys_test.mjs <address> <out folder> ui,keys,parts,end`: real mouse and keyboard; every key does what the guide says, every part opens
- `node scripts/played.mjs "<address>?auto=1" <out.json>`: a robot plays from the first click to the last card

## Recording clips

The game can be filmed picture by picture, in 4K, with its own sound:

- `scripts/teaser.mjs`: records a scene at 60 pictures a second; real slow motion, because the game's own clock slows down. `&rays=1` adds light rays (`src/air/rays.ts`) that are too slow to play with.
- `scripts/join4k.py`, `scripts/collage.py`, `scripts/slow_sound.py`: join scenes, before and after side by side, sound for the slow takes.
- `scripts/bare.mjs <glb>`: a model on a turntable, from clay to colour.
