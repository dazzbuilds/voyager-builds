# Voyager builds

Games made with [Voyager](https://x.com/startvoyager), one folder each.

| Project | What it is | Play |
|---|---|---|
| [GOR: the raid](gor-the-raid) | Winter action game in the browser, third person: an orc, a burning village, a frost troll and an ice serpent you end up riding | [Play in the browser](https://8080-agrnbyca2fp2i7gfiz72aa7hy4.instabox.tech) (computer with mouse and keyboard, opens after about 30 MB) |
| [Strawfall](strawfall) | First-person slingshot game: you are a small penguin, the only bird in the village who can't fly, and there are three bells to ring | [Play in the browser](https://dazzbuilds.github.io/voyager-builds/strawfall/) (computer with mouse and keyboard, opens after 17 MB) |

[![The ice serpent breaks out of the lake among the dead](gor-the-raid/docs/serpent-of-the-dead.webp)](gor-the-raid)

## Open source

The code is under the [MIT licence](LICENSE): use it, change it, build your own game with it. Characters, models, pictures, voices and music are not included, and work by others keeps its own licence. The exact list: [WHAT-IS-COVERED.md](WHAT-IS-COVERED.md).

## Adding a game

1. A folder of its own with a `README.md` (what it is, how to play, how to run, what came from Voyager), a `CREDITS.md` and two to four pictures in `docs/`.
2. Code goes into the repository. Heavy data (models, textures, sound) goes as a zip to a release named `<folder>-v1`, and `scripts/data.sh` in the folder fetches it. Only files that may be passed on: what may be used in a game but not handed out (Mixamo motions, for example) stays out. That keeps a clone small however many games there are.
3. One line in the table above.
4. Code or data by others that ends up in the repository gets a line in [WHAT-IS-COVERED.md](WHAT-IS-COVERED.md).
