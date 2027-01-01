# Strawfall

You are the bird. And you're the only one who can't fly.

Strawfall is a first-person slingshot game in the browser. You are Tuft, a small penguin in a cove full of birds who can all fly, and who like to mention it. Ring three bells, any way you can: walk, talk, climb into one of the slings, ride the log flume, knock over a mountain of planks, or go down the snow slide on your belly.

It is an original game: its own name, birds, village, story, lines, sounds and music.

**[Play it](https://dazzbuilds.github.io/voyager-builds/strawfall/)**: a computer with a mouse and a keyboard, in Chrome. The village opens after about 17 MB; the finer pictures and birds, another 35 MB, arrive while you play.

![Osgood the owl says: Ah. The pedestrian.](docs/owl.webp)
![A flight across the village, seen through the bird's eyes](docs/flight.webp)
![The snow slide](docs/snow.webp)

## Controls

A computer with a mouse and a keyboard. Sound on.

| Key | Does |
|---|---|
| W A S D or arrows, Shift, Space | walk, run, jump |
| Mouse, dragged | look around |
| Click | talk to a bird, climb into a sling, open what the sign names |
| Mouse held, then let go | pull the sling back, fire |
| S | climb out of the sling |
| E, then 1 2 3 | talk, choose an answer |
| Enter or Esc | skip the opening |
| V | back to the village |

**On the mountain:** pick a bird with the mouse or 1 to 6, hold to pull, let go to fire. R starts again.
**On the snow slide:** steer with the mouse or A and D. Click or Space jumps, and once more in the air.

`?mode=crag` in the address opens the mountain, `?mode=slide` the snow slide.

## Made with Voyager

Every bird started as one picture and became a 3D model in Voyager. The twig houses, slings, slide and egg nest, all voices, sounds and music were made there too, and the fallen trees, lanterns and old skis on the slide are free pieces from its library. Everything that moves is calculated in code: walking, blinking, breathing, water, snow, footprints. All sources are in [CREDITS.md](CREDITS.md).

## Run it yourself

Node 22 or newer, and the GitHub CLI signed in for the data.

    npm install
    npm run data      # models, textures, sound: 60 MB into public/
    npm run dev       # http://127.0.0.1:5240
    npm run build     # finished game in dist/
    npm run play      # serves dist/ and opens it

## Open source

The code is under the [MIT licence](../LICENSE). The birds, houses, voices, sounds and music are not: see [WHAT-IS-COVERED.md](../WHAT-IS-COVERED.md).

## Where things are

| Files in `src/` | What |
|---|---|
| `main.js`, `hud.js`, `post.js` | start, signs, the finish of the picture |
| `cove*.js` | the village: ground, houses, sea, slings, walking, flying, talking, story |
| `crag*.js`, `sim.js` | the mountain level and its physics |
| `slide*.js` | the snow slide: track, ride, flying snow |
| `flock.js`, `birds.js`, `joints.js` | the six birds and how they move |
| `steps.js`, `steplist.js`, `tex.js` | what loads before the village opens, and what follows while you play |
| `covelines.js` | every word they say |
