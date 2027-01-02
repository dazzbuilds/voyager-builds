# Voyager builds

Games made with [Voyager](https://x.com/startvoyager), one folder each.

<table>
<tr>
<td width="50%"><a href="https://dazzbuilds.github.io/voyager-builds/only-one-cat/"><img src="only-one-cat/docs/two-cats.webp" alt="The giant cat bites into the sardine, and so does the small one in the fountain"></a></td>
<td><h3>Only One Cat</h3>A village whose fountain contains the same village, 50 times smaller. The small cat on its rim is the giant cat on the horizon, it is hungry, and you are holding the sardine.<br><br><b><a href="https://dazzbuilds.github.io/voyager-builds/only-one-cat/">Play in the browser</a></b><br>about 2 minutes, best on a computer, also has touch controls, opens after about 26 MB<br><br><a href="only-one-cat">Code and how it was made</a></td>
</tr>
<tr>
<td width="50%"><a href="https://dazzbuilds.github.io/voyager-builds/strawfall/"><img src="strawfall/docs/owl.webp" alt="Osgood the owl says: Ah. The pedestrian."></a></td>
<td><h3>Strawfall</h3>First-person slingshot game: you are a small penguin, the only bird in the village who can't fly, and there are three bells to ring.<br><br><b><a href="https://dazzbuilds.github.io/voyager-builds/strawfall/">Play in the browser</a></b><br>computer with mouse and keyboard, opens after 17 MB<br><br><a href="strawfall">Code and how it was made</a></td>
</tr>
<tr>
<td width="50%"><a href="https://8080-agrnbyca2fp2i7gfiz72aa7hy4.instabox.tech"><img src="gor-the-raid/docs/serpent-of-the-dead.webp" alt="The ice serpent breaks out of the lake among the dead"></a></td>
<td><h3>GOR: the raid</h3>Winter action game, third person: an orc, a burning village, a frost troll and an ice serpent you end up riding.<br><br><b><a href="https://8080-agrnbyca2fp2i7gfiz72aa7hy4.instabox.tech">Play in the browser</a></b><br>computer with mouse and keyboard, opens after about 30 MB<br><br><a href="gor-the-raid">Code and how it was made</a></td>
</tr>
</table>

More are on the way, all January 2027.

## Open source

The code is under the [MIT licence](LICENSE): use it, change it, build your own game with it. Characters, models, pictures, voices and music are not included, and work by others keeps its own licence. The exact list: [WHAT-IS-COVERED.md](WHAT-IS-COVERED.md).

## Adding a game

1. A folder of its own with a `README.md` (what it is, how to play, how to run, what came from Voyager), a `CREDITS.md` and two to four pictures in `docs/`.
2. Code goes into the repository. Heavy data (models, textures, sound) goes as a zip to a release named `<folder>-v1`, and `scripts/data.sh` in the folder fetches it. Only files that may be passed on: what may be used in a game but not handed out (Mixamo motions, for example) stays out. That keeps a clone small however many games there are.
3. One row in the table above, with a picture.
4. Code or data by others that ends up in the repository gets a line in [WHAT-IS-COVERED.md](WHAT-IS-COVERED.md).
