/* Owner W3. ONE table: every number of the plants that a weaker machine may set lower (W19 sets them for each tier).
   All are read anew for every picture, so they may change while walking; only those marked "start" must be set before create().
   What goes first, so that it still looks like this forest: beyond, smooth, real, look, thin; twigs last (crowns lose their fine leaves).
   To try some by hand: ?dial=beyond:.5,real:9 */
export const dials = {
  /** m: trees have real twigs with real leaves up to here, then a sharp picture of each twig. Expensive: about 300 triangles a twig against 2. At 8.5 m the picture (128 points per metre) is still finer than the screen (1080 lines: about 110) */ real: 8.5,
  /** only for tests (cull.mjs): 1 = draw the parts of tall trees outside the picture too */ loose: 0,
  /** m: the same for shrubs, young trees and vines. They stand beside the way at eye height: a flat twig nearer than 12 m is seen by a walker */ shrub: 12,
  /** m: leaves with smooth outline and drops up to here, twig by twig */ smooth: 3.5,
  /** m: up to here every twig of a crown is drawn; farther fewer, each larger by as much */ thin: 30,
  /** m: from here on several twigs share one picture (bunch.ts), all of them `over` metres farther; not nearer than `shrub`, 0 = never. The leaves stay as many, the empty points between them become half */ bunch: 20, over: 8,
  /** start: share of such a picture that is covered by leaves at most (one twig: .16). More is faster, but above .4 the leaves melt into one large leaf */ full: .27,
  /** start: 1 = the twigs that hang only high in the crown (list.json `crown`) are pictures at every distance; their light shape has a few large flat leaves and looks like loose squares from below (W2) */ sprays: 1,
  /** share of the twigs of a crown that are drawn as pictures, the others larger by as much */ twigs: 1,
  /** the same share in the mirror picture of the water, and in the shadows (25 Dec: 1.5 instead of .6; with .6 a far twig card was drawn 2.6 times larger and its straight side fell on the T. rex as an upright line) */ mirror: .4, shade: 1.5,
  /** times: distance up to which trees have thin branches (1 = 42 m) */ body: .8,
  /** times: distance up to which trees have a trunk in space and twigs (1 = 100 m), then flat far pictures */ crown: 1.1,
  /** times: distance from which on wood has fewer triangles (lighter.ts; 1 = wrong by less than half a point of 1080 lines), 0 = never */ wood: 1,
  /** times: distance up to which low plants and shrubs are drawn */ low: .8,
  /** share of low plants and shrubs that stay farther away than 25 m; they come back one by one between 35 and 25 m */ beyond: 1,
  /** 1 = what is drawn is chosen only when the view has left the one it was chosen for (hold.ts), 0 = anew for every picture (tests) */ hold: 1,
  /** 1 plants move in the wind and give way, 0 they stand still */ wind: 1,
  /** 2 everything, 1 without drops, spots and moss, 0 also without the small directions of leaf and bark */ look: 2,
  /** start: size of leaf, twig and bark pictures, 1 or .5 (a quarter of the memory). Far pictures stay */ pictures: 1,
}
export type Dials = typeof dials
/* winter: the drawn bare twigs carry far more fine wood than the real ones without their leaves, so they come sooner */ if (!new URLSearchParams(location.search).has('summer')) { dials.real = 5; dials.shrub = 5.5; dials.smooth = 2.5 }
for (const s of (new URLSearchParams(location.search).get('dial') ?? '').split(',')) { const [k, v] = s.split(':'); if (k in dials) dials[k as keyof Dials] = +v }
