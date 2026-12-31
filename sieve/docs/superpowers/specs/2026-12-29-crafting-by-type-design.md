# Crafting by type

## Goal
Whoever opens the Workshop always knows three things: what they are making, what it still needs, and which of their materials is best for it.
Materials read as clear families (wood, metal, crystal ...) everywhere, not as one heap of small pictures.

Asked for: one thing at a time; materials sorted by type; parts that ask for a type only; the best option shown and sorted first; clear amounts;
bigger items in the inventory with an obvious type.

## The rule
**Type decides what fits. Properties only decide how good the result is.** No part has a minimum property or a hidden exclusion any more.

### Types
| Type | What is in it | Said of it |
|---|---|---|
| Wood | trees, giant trees | Springy. Giant trees are hard too |
| Fibre | reeds, shrubs, old foil | Light and springy |
| Plants | flowers, mushrooms, strange fruit | Light. Best for potions |
| Stone | stone | Hard, and easy to find |
| Metal | ore, veins, old plate, old spring, old cell | Hard and electric |
| Crystal | crystals, pearls, old lens | Clear, often electric |
| Sea | fish, water plants | Springy. Good for potions |
| Creature parts | what creatures leave | For weapons, armour and levels |

Anything else one can carry (notes, answers, grafts) goes under "Other" and fits only where anything fits.

### What each part takes
| Thing | Parts |
|---|---|
| Cutter | head: 4 stone, metal or crystal. grip: 3 wood or fibre |
| Small collector | body: 4 stone or metal. spring: 3 wood or fibre |
| Rod | shaft: 3 wood or fibre. line: 4 fibre or plants |
| Lamp | core: 2 metal or crystal. glass: 2 crystal |
| Scanner | lens: **4** crystal (was 3). coil: 3 metal or crystal |
| Boots | sole: 3 wood, fibre or sea. strap: 3 fibre or plants |
| Wing | spar: 5 wood or fibre. skin: 8 fibre or plants |
| Glove | palm: 4 wood, fibre or sea. thread: 6 fibre or plants |
| Builder | frame: 4 metal. core: 2 metal or crystal |
| Hoverbike | frame: 5 metal. engine: 3 metal or crystal. seat: 3 wood or fibre |
| Sea scooter | shell: 4 stone or metal. motor: 3 metal or crystal |
| Engine | ring: 12 metal. core: **9** metal or crystal (was 6) |
| Thrusters | nozzle: 10 metal. vane: 8 wood or fibre |
| Ship scanner | dish: 8 fibre or plants. lens: **7** crystal (was 5) |
| Cooker | plate: 6 metal. coil: **6** metal or crystal (was 4) |
| Refinery | drum: 10 metal. filter: **8** crystal (was 6) |
| Blade | edge: 6 of anything. core: 4 metal or crystal. frame: 5 stone or metal |
| Lance | edge: 5 of anything. core: 5 metal or crystal. frame: 8 wood or fibre |
| Maul | edge: 12 of anything. core: 6 metal or crystal. frame: 8 metal |
| Plating | shell: 8 metal or creature parts. lining: 6 wood, fibre or creature parts. weave: 6 fibre, plants or creature parts |

The raised amounts make up for the rare "4 or more" those parts used to want. The order in which things unlock stays as it is.
In the building menu, the frames of the two larger domes, the collector and the refiner ask for metal instead of a hardness.

A poor material may give a weak result, but never a broken one: the formulas in `plans.js` are clamped so that no number is worse than not having the thing,
and a cutter always has at least 1 band.

### Level and rarity
Two separate numbers, shown as words on every material:
- **Level**: what cutter takes it. "By hand", or Level 1 to 12. It is the hardness lines and the grades the game already has, under one name.
- **Rarity**: how good it is overall, by the sum of its five properties, the same measure for every type, so that any two materials can be compared:
  Common to 8, Uncommon 9 to 11, Rare 12 to 14, Epic 15 and 16, Legendary from 17. What is hard to get is never called common: rich veins and fine creature
  parts are at least Rare, grades 5 to 8 at least Epic, grade 9 and up Legendary; what others left behind is at least Uncommon.
  Refining raises the sum, so it can raise the rarity.

Neither decides what is best for a part: a Legendary clear crystal can make a poor engine. The page says both.

## The Workshop
Three steps. Each fills the page alone. Back goes one step back, and choices are kept.

**1. What to make.** Big cards under the tabs that exist now (Tools, Weapons, Vehicles, Ship; Refine stays). A card has the model, the name, one line on
what it does, and one state: *Ready to make*, *Can be improved*, *Built*, or what is missing (*Needs 3 more metal*). Ready ones come first.

**2. One part at a time.** The model stands at the side with this part lit. Above it: "Part 1 of 3".

    ENGINE                                     Part 2 of 3
    You need  3 x  METAL or CRYSTAL
    More electric: higher top speed

    BEST FROM WHAT YOU HAVE
      amber ore     Metal, Rare, Level 2       8 / 3   Top speed 90 km/h
    ALSO WORKS
      ice shard     Crystal, Common, Level 3   4 / 3   Top speed 81 km/h
    GOOD, BUT YOU NEED MORE
      storm quartz  Crystal, Epic, Level 3     1 / 3   Top speed 99 km/h   2 more
    KEEP FOR LEVELS
      deep iron     Metal, Rare, Level 4       9 / 3   Top speed 81 km/h

- "Good, but you need more" also names up to three materials one has met before, has none of now, and that would beat the best.
- Only what fits is listed. If nothing fits, it says what type to find and where.
- Each choice shows what it does to the finished thing, not its five property numbers. Those are one key away.
- E takes the chosen one and goes on to the next part. **Use best for everything** fills all parts and goes to step 3.

**3. Look and make.** The finished model, each part with its material and amount, and every number before and after. Worse numbers are marked.
Hold to make, as now. Pressing a part goes back to it.

### What "best" means
1. Heaps with enough pieces come before heaps with too few. Pieces another part already takes do not count.
2. Then by the real effect: the thing's numbers are worked out with each material, and the thing's first number decides. The others only decide between equals.
3. Then the heap with more pieces.

Matter of grade 4 and up, needed for levels, is listed under *Keep for levels* but is never BEST and never filled in by itself, so nobody spends it by accident.
If the best result is no better than what one owns, it says so.

## The inventory
- Under type headings with sign, name and number of kinds; one line says what the type is good for. Empty types are left out.
- Pictures twice the present size, with the name and the amount under each.
- Each type has its own sign and colour, on the heading and as a badge on every picture. The sign matters as much as the colour, for the colour-blind.
- Scrolls instead of turning pages. Keys, pad and touch all work.
- The Materials page, Refine and the ship's storage use the same grouped list. The cooker stays as it is: it already keeps plants, creature parts and minerals apart.

## Code
- `src/craft/types.js` (new, pure): `TYPES`, `typeOf(item)`, `takes(slot, item)`, `typeWords(slot)`, `mineLevel(item)`, `rarityOf(item)`. The only place that knows types.
- `src/craft/plans.js`: slots become `{ id, takes: [types] | 'any', n }`; `needs`, `not` and `any` go.
- `src/craft/rank.js` (new, pure): `rank(plan, slot, items, picks) -> [{ item, have, enough, stats, rare, best }]`.
- `src/craft/bench.js`: `fits`, `shapes`, `preview`, `can` use the two above.
- `src/ui/shelf.js` (new): the grouped, scrolling list, used by satchel, materials, refine, storage and the part step.
- `src/ui/bench.js`: rewritten as the three steps. The model drawing in it (`formOf`, `Table`) moves unchanged to `src/ui/form.js`.
- Everything that reads `needs` follows: goals, the sign at the foot of the screen, scan marks, `uses.js`, `build.js`.
- `CRAFT.md` is brought up to date.

Saves: made things keep their stats, and items are untouched. Types are worked out, not stored, so nothing has to be converted.

## Tests
- Every kind of item has exactly one type, and every plan can be made from materials of its types.
- No material of an accepted type gives a broken or worse-than-nothing number.
- `rank`: too few comes last, rare is never best, shared heaps count once, the first one really gives the best numbers.
- The first world still has all that the first cutter needs.
- The existing craft, bench, refine, goals, build, path, marks and ride tests are brought up to date and pass.
- The three steps and the inventory are looked at in the browser: wide, narrow and touch.

## Not in this
The cooker's rules, levels 5 to 12, how refining works (it now improves a result instead of unlocking a part), and the old machines out in the world,
which still ask for a property.
