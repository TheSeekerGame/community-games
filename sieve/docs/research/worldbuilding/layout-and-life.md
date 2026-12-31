# Layout and life

Where things go, how things grow, and how a place gets a past. Biomes have [their own file](biomes.md).

## Path first, then rooms
**What.** Spelunky fills its rooms from hand-drawn plans, with chance inside: a ladder here one time in four, an obstacle picked from a set.
**Why.** Every room is sound, and none is quite the same.
**Here.** The cave skeleton already makes sure there is a way. Use hand-drawn plans at room scale for square, built places.
**Cost.** Under a millisecond (guess). **Effort.** Medium, mostly drawing 8 to 12 plans. **Where.** White Mines (`salt`), Emptied Rooms (`dust`), ruins.
**Source.** [How Spelunky builds levels](https://tinysubversions.com/spelunkyGen2/).

## Wave Function Collapse
**What.** Give it tiles and rules about which may touch. It fills a grid by deciding the most certain cell and removing what no longer fits. It can paint itself into a corner and must start again.
**Why.** Local detail looks designed.
**Here.** Not for open ground: each cell depends on others, so a single point cannot answer. It also only knows neighbours, so large areas feel alike unless something else plans them. An infinite version works in overlapping blocks and gives the same result in any order, at about four times the work.
Good for *small closed* sets: the brickwork of one ruin or the pattern of one floor, about 20 by 20 cells, in a worker, with a plain fallback.
**Effort.** Medium to large, because the tile set is the work. **Verdict.** Try room plans before this.
**Sources.** [WFC explained](https://www.boristhebrave.com/2020/04/13/wave-function-collapse-explained/), [infinite in blocks](https://www.boristhebrave.com/2021/11/08/infinite-modifying-in-blocks/).

## Planning in layers
**What.** A coarse layer decides over large pieces and may look at its neighbours. A finer layer reads it. Every piece comes out the same in any order. It is the middle road between formulas, which cannot plan, and simulation, which cannot be cut up.
**Here.** The general answer to "every point alone": put the decision in a cell that is itself a pure function, and let points ask the cell. Biome regions, pits, one river, roads between relics.
**Cost.** A lookup when cached. **Effort.** Medium. **Sources.** [Simulation, functions and planning](https://blog.runevision.com/2015/08/procedural-world-potentials-simulation.html), [LayerProcGen](https://github.com/runevision/LayerProcGen) (C#, MPL-2.0; take the idea).

## Even scatter
**What.** *Blue noise* means spread evenly without a grid. *Poisson disc* sampling adds points one by one and refuses any that are too close. A *jittered grid* moves each grid point a little: easy, but visibly uneven.
**Here.** Bridson's fast method goes point after point, so pieces of ground would not match at their edges. Use the rank rule in [biomes.md](biomes.md#spacing-and-competition).
**Cost.** Small. **Effort.** Medium. **Where.** Trees, glass rods, Lodestone's hanging stones, relics.
**Sources.** [Bridson](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph07-poissondisk.pdf), [Red Blob Games on jittered grids](https://www.redblobgames.com/x/1830-jittered-grid/).

## Space colonisation
**What.** Fill a shape with points of "food". Branches grow towards the nearest food and eat it. Crowns and roots fill their space without crossing.
**Why.** Branches look as if they wanted something.
**Here.** Per point no, baked yes. The 2007 paper needed seconds to minutes per tree with fine steps. We need far less: 300 to 600 food points and 150 to 300 joints. That should stay under 100 ms in a worker (guess, not timed). Bake two or three trees per planet and vary them by turning and scaling.
**Effort.** Medium. **Where.** Root Halls: put the food where the rooms should be and carve along the roots. Thunder Roots: the same code with straighter, jerkier steps. Broken crowns in Stillwood.
**Source.** [Runions and others, 2007](https://www.algorithmicbotany.org/papers/colonization.egwnp2007.pdf).

## L-systems
**What.** A short rule that rewrites itself: "a branch becomes a branch with two twigs". Read as drawing commands, it makes plants.
**Here.** Good for plants that *repeat*: ferns, coral, reeds, frost flowers. Space colonisation is better for trees that must fill a space. Four rewrites are usually plenty (own knowledge).
**Cost.** Tiny, once per species. **Effort.** Small. **Where.** Underglass's frost flowers, salt blooms, ferns. **Source.** [L-system](https://en.wikipedia.org/wiki/L-system).

## Reaction-diffusion
**What.** Two made-up chemicals spread and feed on each other. From almost nothing come spots, stripes, coral and dividing cells. Two numbers choose the pattern.
**Why.** The eye knows it from animals and corals. It reads as *grown*.
**Here.** It needs many steps on a grid, so never per point. Run it once in a worker on a 128 or 256 pixel square whose edges wrap, and use it as a ground texture. A few seconds at most (guess), then keep it. Hide the repeats with hexagons, see [rendering.md](rendering.md#hiding-repeats).
**Effort.** Small to medium. **Where.** Saltern's pool floors, lichen on Halfway's border, Lowtide's table tops, creature skins.
**Sources.** [Karl Sims](https://www.karlsims.com/rd.html), [Turing patterns](https://en.wikipedia.org/wiki/Reaction%E2%80%93diffusion_system).

## Caves from distance fields
**What.** A *distance field* says for each point how far the nearest wall is. Shapes join softly by a smooth minimum. One karst method finds passages as the cheapest ways through rock layers, then builds the cave from such shapes.
**Here.** The game carves this way already. What is new is *how ways are chosen*: give rock layers a cost and let the way follow the soft one. Then halls line up on one level and shafts cross the hard layers. That is a visible cause.
**Cost.** One path search on the coarse skeleton, a few milliseconds (guess). **Effort.** Medium. **Where.** Breathing Wells, Black Lakes. Not Living Halls: those are frozen.
**Sources.** [Karst networks](https://perso.liris.cnrs.fr/aparis/public_html/projects/paris2021_Karsts.html), [smooth minimum](https://iquilezles.org/articles/smin/).

## Water at its own level
**What.** In Minecraft each underground area has its own water level.
**Here.** Let each basin of a cave have its own level, so one goes from pool to pool. **Cost.** None. **Effort.** Small. **Where.** Black Lakes, White Mines. **Source.** [World generation](https://minecraft.wiki/w/World_generation).

## Text from grammars
**What.** A list of sentence pieces that fill each other in.
**Here.** Fine for names, labels and rumours. Risky for long text: players see the seams soon. Keep it under two sentences and use true facts of the real planet.
**Cost.** None. **Effort.** Small. **Source.** [Tracery](https://github.com/galaxykate/tracery), JavaScript, Apache-2.0. Ours can be 30 lines.

## Storylets
**What.** Small pieces of story, each with a condition and an effect. The game offers those whose conditions hold.
**Why.** The story fits what the player did, without a tree of branches.
**Here.** Rumours and log entries: "has been to a Husk, has no lamp, is within one jump of a Stillwood". **Cost.** None. **Effort.** Small for the engine, large for the writing.
**Sources.** [Short](https://emshort.blog/2019/11/29/storylets-you-want-them/), [Kreminski and Wardrip-Fruin](https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf).

## History, effect first
**What.** Caves of Qud does not simulate the past. It picks an event, then reads the ruler's state to find a reason. A theme, such as ice, runs through all of one ruler's events. Pieces are found out of order.
**Here.** Per star: one people, one theme, about five events. Each leaves *one* thing one can see. Relics on its planets draw from that list, so finds on two planets answer each other.
**Cost.** None at run time. **Effort.** Medium. **Where.** `src/ruins/`, the planned `src/life/relics.js`, the logbook.
**Source.** [Grinblat and Bucklew, 2017](https://pcgworkshop.com/archive/grinblat2017subverting.pdf).
