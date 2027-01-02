# Only One Cat

There is a village in the fountain. It is this village.

A small browser game about the Droste effect, the picture that contains itself. In the square of a white village stands a fountain, and in the fountain lies the same village, 50 times smaller and alive. So the small cat on the rim is also the giant cat on the horizon. It is hungry, and you are the one holding the sardine.

**[Play it](https://dazzbuilds.github.io/voyager-builds/only-one-cat/)**: about 2 minutes, sound on, nothing to install. Best on a computer with mouse and keyboard; it also has touch controls. Opens after about 26 MB.

![The giant cat bites into the sardine, and so does the small one in the fountain](docs/two-cats.webp)
![The only way is under the cat](docs/under-the-cat.webp)
![From straight above: the village, its fountain, and the cat walking around it](docs/from-above.webp)

## Controls

| Key | Does |
|---|---|
| W A S D or arrows, Shift, Space | walk, run, jump |
| Mouse | look around |
| E or Enter | take, drop, lift: whatever the line at the bottom says |
| Touch | left half walks, right half looks, the round button acts |

## How it works

There is one scene, drawn up to four times into every picture, each time 50 times bigger or smaller. Move the small cat and the sky moves. Looking into the fountain, the camera flies in and comes out 50 times smaller, behind the same woman, without a cut: one point is the same in every world, and half way the camera is moved to the next bigger one, where everything looks exactly the same.

## Made with Voyager

The cat, the woman, the sardine, the boat, the jar, the leaves and flowers, the music and most sounds were made in Voyager. The village was built by scripts in Blender. The cat's movements are code: it looks over the edge, ducks and leaps, and its mouth finds the fish at every bite. All sources are in [CREDITS.md](CREDITS.md).

## Run it yourself

Node 22 or newer, and the GitHub CLI signed in for the data.

    npm install
    npm run data      # models, textures, sound: 30 MB into public/
    npm run dev       # http://127.0.0.1:5260
    npm run build     # finished game in dist/
    npm run play      # serves dist/ and opens it

## Open source

The code is under the [MIT licence](../LICENSE). The cat, the woman, the village, the sounds and the music are not: see [WHAT-IS-COVERED.md](../WHAT-IS-COVERED.md).

## Where things are

| Files in `src/` | What |
|---|---|
| `core.js`, `lod.js`, `quality.js` | one scene at several sizes, light, sky, speed |
| `camera.js` | third person, and the dive into the fountain |
| `cat*.js`, `mind.js` | the cat: body, poses, the leap, and what it wants |
| `hero.js`, `input.js`, `physics.js` | the woman, keys and touch, walking and falling |
| `play.js`, `hud.js` | the story and the few words on the screen |
| `sea.js`, `village.js`, `plants.js`, `props.js` | water and everything that stands around |
| `things.js`, `smash.js` | things that can be carried, eaten or broken |
| `sound.js` | sound, small and giant |
