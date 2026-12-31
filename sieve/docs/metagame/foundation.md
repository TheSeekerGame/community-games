# Foundation: what every part of the new universe agrees on

Status: proposal, 2026-12-30. Nothing here is built yet. The specs in `docs/superpowers/specs/2026-12-30-*.md` go into detail.
Where a spec and this file disagree, this file wins until both are changed.

## What the player should feel
Space is mostly dead, and that is why a green planet is an event. Leaving is a decision. Places become familiar because one
has been there, remembers them and can find them again.

## The one story behind the rules
Never told outright in the game. Told in pieces, by ruins, crew and the ship itself.

1. **Something counted the worlds.** The Counters went from planet to planet. What could be counted out evenly was taken.
   What came out uneven was left. So most planets are empty, some keep only their matter, few still live.
2. **Life leaves a residue.** Oil is what is left of a world that lived. Deserts have it because they were once green.
3. **A jump is a fold.** The ship does not cross the distance. Its heart holds one note until here and there are the same place.
   The screen says "quantum jump"; crew and ruins say "fold".
4. **The heart must settle.** After a fold the ship is still slightly in both places. It takes hours to become one ship again.
   Fold before that and it comes out uneven: parts of it do not quite arrive. That is jump damage.
5. **Fuel is what the heart rings against.** Something has to be used up for the note to hold: residue, ice, or fresh growth.
6. **A small ship has a small heart.** It holds a short note and settles slowly. Larger hearts reach further and settle sooner.

## Rules all specs share
**Planet families** (planets only. The rare dark and silent worlds stay as they are. Moons keep their surface; moons nobody has landed on get empty, silent caves)
- Counted (barren) 50%. Hollow (rich, no life) 25%. Harsh 20%. Living 5%: today's green planets.
- The family is a fixed draw from the planet's number. Its natures choose the type within the family.
- The first planet has two versions: today's for every save that exists, and a new, larger one with biomes for new journeys. Neither changes after that.
- Planets are half as large again as today, from the first release of new types on. Moons are not.
- A planet somebody has landed on keeps the version they landed on, in that save. Not landed on: always the newest. A planet named by an opened buried case also keeps its version, because the player holds something from it.
- Every material that progress needs can be found within a fair distance of the start.

**Travel**
- *Hop*: to a planet or moon of the same star. Costs a little fuel. No waiting.
- *Jump*: to another star. Costs fuel, and the heart must then settle.
- Both ask first, on one card, and can be cancelled.
- Settling runs on the real clock, also while the game is closed. Starter ship: 4 hours. Best ship with the best heart coil: 20 minutes. Going back to the star just left needs half the wait.
- Jumping early is allowed. It is never blocked, but risks damage, more the earlier it is; the card says how much.
- Jump cost rises slowly with distance. Each ship has a longest jump; far stars take several, or a better ship. The nearest star is always allowed.
- Nobody gets between stars without an accepted jump. Flown by hand, the ship holds at the system's edge and the card opens.
- *Guild artefacts* are the exception: any ship with a built engine can go, for a flat price, and is always brought back to the star it left.
- The tutorial's first jump finds the heart settled. The wait is explained after it, not before.

**Never stuck**
- Rescue always comes. It ignores settling, costs metal and cargo, and can be owed. There is no money in the game.
- Damage makes a ship worse, never destroys it, and can always be repaired with common metal.
- While the heart settles there is always something to do: the planet, its moons, caves, repairs, scans.

**Knowing a planet**, five steps
1. *Unknown*: a light. 2. *Hinted*: the family is guessed, for free, for stars close by. 3. *Scanned*: type, dangers and main
resources, for a price. 4. *Visited*. 5. *Charted*: three caves entered, three ruins and all great places found, or as many as it has. Rumours lie on top of these steps; they are not a step.

**Ships**
- New players begin in a smaller starter ship. Today's ship is the next one up. Existing saves keep today's ship.

## Words to use
quantum jump (screen), fold (lore); heart; settling; hop; fuel; residue; Counted, Hollow, Harsh, Living.
On screen, plain words come first: "barren" may stand beside "Counted".

## Limits from the codebase
- A world follows only from its number, its sun and its generation (below). No `Math.random()` for anything that shapes a world.
- One generation number, `world.gen`, decides which version of surface and caves a world has. It is saved on first landing. Today's `KEPT` and `land` do not mean "visited"; only `visits > 0` does. Details in the planet types spec.
- `dev/endless.test.mjs` compares old worlds with recorded sums, and must keep passing.
- The save already uses `tank` for the water column. `ship` is taken too. Fuel, heart and damage live in `vessel`, the map's memory in `atlas`.
- 60 fps on an integrated GPU: under 250 draw calls and 350k triangles, no allocation per frame, heavy work in workers.
- Static files, no build step, everything made in code. House rules in `ARCHITECTURE.md`, mood in `DESIGN.md`.
