# Combat

An addition to exploring, not a replacement: fast, readable, tactile. What one beats leaves parts of itself, and of those one builds one's weapons: a top, a middle, a bottom. Forms are learnt from beasts.

## What the player has to understand (and can see)
- Five properties of materials (`hard light springy electric clear`, craft/matter.js) are also the five ways to hurt. Nothing new to learn.
- Five kinds of body (`fight/hides.js`), each seen at a glance: **plated** weak to hard, **flesh** weak to light, **crystal** weak to springy, **jelly** weak to electric, **dark** weak to clear. Each shrugs off one other property. Weak x2, tough x0.5, in proportion to what a weapon is made of.
- A world has one or two kinds of body most of its beasts are made of (`genome.js hidesOf`). Its own materials are rarely what they are weak to: one brings those from elsewhere. That is the loop.
- What beasts leave closes the circle: plate is hard, sinew springy, splinters clear, membrane light, dark tissue electric. Sinew from flesh cracks crystal, crystal splinters burn the dark, dark tissue kills jelly, membrane cuts flesh. What a weapon hurts with comes from its cards (`mixOf` in craft/weapon.js).
- Elements `fire ice shock acid`: burn, slow and freeze, stun, melt armour. Opposites hurt more, its own hurts little. Lit places on a body are weak spots (x1.6).

## The pieces
| | |
|---|---|
| `src/fight/hides.js` | bodies, `against(mix, hide, element, own)` |
| `src/craft/trio.js` | the three parts: what each is and does, what they make together, what one owns, levels and prices. Pure |
| `src/craft/tree.js` `lodes.js` `legends.js` | modules and prisms, where they lie, the legendary parts and where those are. Pure |
| `src/fight/powers.js` | what the legendary parts do |
| `src/craft/weapon.js` | how the fight reads a weapon: kinds, cards, keys, power. Pure |
| `src/craft/modules.js` | which beast leaves what (`yields`), what comes after a kill (`drop`), who here has it (`sources`). Pure |
| `src/fight/hand.js` | what the three keys do, the same code in the game and in the preview of the weapon page |
| `src/fight/moves.js` `bits.js` `earth.js` | the poses of every blow; the weapon in the hand and its pieces; what a heavy blow does to the ground |
| `src/fight/cards.js` `chain.js` | what cards add to a blow; shots that fork and let go of others |
| `src/fight/aim.js` | whom a blow goes to, how far it carries one there, how the view follows |
| `src/fight/looks.js` | eleven looks, each a sword, a spear and a hammer |
| `src/fight/shots.js` | every shot that flies, a beast's or one's own, in numbers |
| `src/fight/arms.js` | everything in the air, both sides |
| `src/fight/fx.js` | streaks, arcs, signs on the ground, glow |
| `src/game/fight.js` | `Fight` (`game.fight`): actors, hits, hands, health, motes, what is kept |
| `src/game/sword.js`, `src/audio/fray.js` | the fight on one's own body, the sound |
| `src/beasts/genome.js` | who lives on a world |
| `src/beasts/bodies/`, `gear.js` | silhouettes, weapons on bodies (`kit.js` says how one is made) |
| `src/beasts/moves.js`, `beast.js` | 53 moves, one mind and body |
| `src/beasts/wild.js` | who comes when and where, what they leave |

## Hands
Three keys, the same for every weapon: **E** hit, **F** the special attack once the weapon has one, **Space** dash (nothing touches one for 0.26 s). Pad: X, Y, B. They mean this only while an enemy is marked and two seconds longer (`input.fight`), or with a weapon taken out; elsewhere they do what they always did.
A blow goes to whoever is marked before it falls. Hold R on a beast while it attacks (pad LB): its form is learnt. 1 to 3: weapons, 4 to 6: forms, X and Z: potions.

## How they fight
Each kind has a `style` (`STYLES` in `beasts/genome.js`, from its gear, frame, size and temper), and it steers the distance it keeps, how it comes and goes and which attacks it has. About 63 in 100 kinds only strike: brawler, charger, stalker, guardian (a shield ahead: go round it), swarm, grappler, diver. 14 do both (skirmisher), 23 shoot (gunner, lobber, sniper, trapper): these keep away, back off and are weak up close, and only one shoots at a time. Every attack is told at least 0.35 s before. `shoots(spec)`: whether anything flies from it. Test: `dev/temper.test.mjs`.

### Clans
On a world nobody has been to (`isNew`) the enemies are kin (`beasts/clan.js`, carried in `spec.clan`): 10 to 13 kinds of two to four bodies, one change done to every body (`FORMS`: more heads, more limbs, one part huge, parts that float apart, a second body, stretched, pieces that circle it), one growth (`GROWS` x `HOWS`), one livery, a leaning in gear and styles, and two or three ways of their own (`clan-ways.js`: out of the ground or from above; stand still while one looks; bound in pairs; ring; burst, split, feed or leave a pool when they die). It leans on `world.idea` and on the colours life wears there. Six worlds in ten have one stranger thing as well (`beasts/wonders.js`: two camps that fight each other, parts that break off, a pack that becomes one body, a carried piece of ground); one in ten has an old one, and over some a very large relative flies (`oldOf` in `genome.js`, `_rarely` in `wild.js`). `beasts/graft.js` knows no body by name: it finds the parts on the rig. How light each hide is stays the same everywhere, so it can be told apart.

## How a weapon is built
- **Three parts, nothing else** (`craft/trio.js`; the user's choice, decisions 109 to 112): the **top** is how one hits, the **middle** how long the weapon is and its special attack, the **bottom** one thing more. One part does one thing and says it in one line (`says`). No skins: a weapon looks like its parts.
- The kind follows from the top and from how long the middle is (`FORM`, `LONG`): a blade is a Sword or a Glaive, a claw a Mace or a Hammer, a spike a Dagger or a Spear, a horn an Axe or a Great Axe, an arm blade a Sickle or a Scythe, jaws Claws or a Fork, a rotor a Saw, a tentacle a Whip. Each uses one of the eight sets of movements (`KINDS` in `craft/weapon.js`).
- A part is an id: `claw|code`, `m:leap+stun|code`, `l:disc+ricochet|code`. What it does stands in it, the code (`craft/parts.js`) says off whom it came: hide, element, colours, tier, shape. Plain ones are made (`MAKE`), or left by people where it is hard to be (`sword.ring`, `game/looks.js`: one a place).
- `build(trio, S)` gives the plain weapon the fight reads (`assemble` in `craft/weapon.js`: keys, cards, crown), with `.trio`, `.name`, `.nums`. How it looks: `fight/looks.js` (`join` puts the native top on the middle), `fight/limbs.js` (middles, bottoms), `fight/heads.js` (tops).
- A part one has can be on every weapon and piece of armor at once; its level goes with it. One more of the same is a level more, an upgrade as well (`raise`). Five levels a part make a full weapon (15 steps, as the enemies are measured by); past that every level gives a little, without end.
- Weapons are made for good at the crafting bench on the ship (CRAFT.md), as many as one likes (`craft`, 12 metal); another part costs 4 metal, the old one comes back (`alter`). Two are worn (`S.worn`), Q changes the one in the hand (`swapped`); in the bag lie the others (`rest`).
- **Armor** (`src/craft/armor.js`, a test: `dev/armor.test.mjs`): four pieces one makes at the same bench. The material gives health (`MATTERS`), the creature part, a bottom part of a weapon, says what happens (`does`), the kind of piece says when: boots on a dash, vest on damage, gloves on every fifth hit, visor on the first hit on an enemy (`KINDS`, `ON`). The effects go through `fight/gifts.js` like those of the parts (`Gifts.arm`, `dash()`), the hand asks for them with `W.body()`. Boots make one jump higher, gloves pick all plants of a kind. Models on the bones of the figure: `gear-model.js armorParts`, `seeker/body.js wears()`; to look at them: `dev/armor.html`.
- The page of all one wears (`ui/kit.js`, `kit.css`, window `bag`, key I) and the bench for armor (`ui/smith.js`, window `smith`). Test of both: `dev/kit.test.mjs`.
- The page (`ui/forge.js`): the weapon alone, turning, with a line to each part (`preview.js desk()`, `spot()`). A new one, or the one chosen on the page Modify. Press a place: what one has, what can be made for more, who here drops one. What is pointed at is tried on at once. V: the figure shows what the part does (`ui/scenes.js` says how many dummies and what is pressed). T: one fights oneself.
- `craft/weapon.js` still knows the longer tree (`apply`, `fitting`, `open`, `offer`): the tests build all kinds of weapons with it, the game only `assemble`.
- What a beast leaves follows from what it is (`yields` in `craft/modules.js`, `partsOf` in `trio.js`): gear gives the top, attacks the middle, what it shoots, its body and what is odd about it the bottom. Strong ones leave a second word on the middle and rarer bottoms. The first three kinds one beats always leave something, a new kind often, the others seldom, and what one has not got comes first. `module` { item } on the bus. Tests: `dev/trio.test.mjs`, `dev/modules.test.mjs`, `dev/forge.test.mjs`; all parts to look at: `dev/trio.html`.
- The first enemy always leaves a part. Until one has it (`wild.green`) one armored enemy waits near the ship, the goal leads to it, and no other comes: one at a time, small or medium, no strong ones, nobody for 45 s after a kill (`REST`), and dying costs nothing. Strong ones (`ELITES`) come only once a weapon has six levels (`wild.young`). Test: `dev/wild.test.mjs`.
- A store from before the three parts starts anew (`lift`); one with them keeps everything.

### Staffs
A top can send something off instead of cutting: `s:<what>.<shape>|code` (`isCast`, `sentBy`, `shapeOf`). It makes a Rod or a Staff (`CASTS`); every swing lets go what it says, and it bends to whoever one looks at, up to 22 m. Beasts that shoot leave them, and crystal ones with a spike. From afar a weapon does about 0.6 to 0.8 of what a blade does close by.

### Prisms and modules: `craft/tree.js`, `ui/branches.js`
- Each of the three parts has a tree of its own, empty at first. A **module** changes everything after it, a **prism** splits into two, three, four or five, and each branch goes on by itself. Every order is allowed and does something. How many go in: two more than the level of the part, eight at most (`room`).
- The tree of the top is let go with every swing (a blade sends sparks once it has a prism or a module that flies), the middle's with the special, the bottom's with every third hit. `compile` makes nodes of it, `weapon.fly = { hit, move, low }`, `chain.js` walks them. Every branch gets a smaller share of the damage, so that five are stronger than one but not five times.
- One module found can be in all three weapons, but twice in one weapon only if one has two. Taking out is free.
- They lie as large crystals on some worlds (`craft/lodes.js`: `vein` high in the mountains, `cave`, `sea`, `guard` next to a giant), about two kinds a world, and need a cutter of the level in `BAND`. The page says where the nearest one is. With a rod of level 2 or 3 a fish now and then carries one too.
- `node dev/tree.test.mjs` makes random trees on random weapons and compares what they do.

### Legendary parts: `craft/legends.js`, `fight/powers.js`, `game/legend.js`
- 38 powers, each does what no other part can. One on a weapon. About one land world in six has one, always the same (`legendOf`), marked on the map and gone once one has it (`known.legends`).
- Four ways: **giant** (the ancient one, `wild.ancient`), **rock** (the heart of the rock, cutter 10, the prism of five lies here too), **fish** (over the deepest water, at its hour, rod 3, five pulls; `craft/waters.js` finds deep water by a shore), **place** (on the highest peak, under a light one sees from afar).
- `Powers` hangs on the hits, kills, dashes and specials of `cards.js` and `hand.js`; what a power itself sends off is marked `own` and wakes no power again. `node dev/legends.test.mjs [each]` plays all of them against five and compares.

## Potions
X and Z drink what hangs at the belt, in the middle of anything (`game/potions.js`, rules in CRAFT.md). `potions.E` works in `fight.js`: `harm()` (elements, damage, healing, the first hit out of the shadow), the `Hand` (shots split and repeated, speed, a giant's reach), `update()` (time slower for the other side, nobody to see). On a pad, armed: up and the right stick.

## What `Fight` offers to the interface
- `fight.hud(s)` puts `s.fight = { hp, max, hurt 0..1, armed, keys, dash { left, all }, move { id, name, left, all } or null, foe, nums }` or null. `left` and `all` are seconds of the wait. `foe` is a beast: `hp max shield elite gauge { ice stun shock } burn acid frozen stun spec { name hide element cls level } mid reach up`. `nums`: `{ p, up, n, t seconds, k: 2 weak, 1, -1 tough, 0 small, x, tint }`, gone after 0.9 s. `fight.hurtFrom`: where the last hit came from.
- `fight.forms [{ spec, name, world }]`, `fight.form` (index or -1), `fight.wear(i)`, `fight.learn` `{ beast, k 0..1 }` while one is scanning.
- `fight.blade()`: the weapon in the hand. `{ id: its kind, slot, weapon }`. `fight.racks`: the places that have one (`1`, `2`, `3`). `fight.hand` is the `Hand`, `fight.cur` what `Aim` says, `fight.on` the beast it says it of.

## Events (all `fight-`...)
`armed eased` · `drawn away { id }` · `rouse { by }` a beast has seen one · `wind { by, move }` it is about to · `swing { by, size }` · `fire { by, S, pos }` · `strike { id, n 0..2 }` one's own blow · `move { id, name }` the special · `hit { on, pos, k factor, dmg, hide, element }` · `turned { n }` shots sent back · `hurt { dmg, element }` · `dash` · `fell { by, beast, size }` · `shatter` · `stun { on }` · `mote` · `matter { name, n, spec, item }` · `form { form }` learnt · `wear { form | null }` · `down`

## Numbers
Health 100 and what the armor adds (`C.body.life`), back by itself after 6 s without a hit. What a blow does is `WEAPON` in `craft/weapon.js`, how much a beast can take in `beasts/genome.js` and `beast.js`, more on dangerous worlds. When one is beaten one wakes aboard, and half of what was gathered on that trip is gone (`_lose()`).

## Forms

- Learnt by holding R on a beast with `spec.copy` while it fights: about 3-6 s, twice as fast while it is at a move, a hit costs a part. `fight.learn` `{ beast, k, known }`.
- `src/fight/forms.js` `Worn` is that very beast (its spec is kept, size 1.3-2.1 m) driven by the walker: `strike()` its near moves in turn, `special()` one of the others, told in about a third of the time. `fight.wear(i)`, -1 is oneself. Kept in the save as `forms`, at most 8.

## Death

- One trip is `src/game/trip.js`: from the ramp or the door of a dome until one is back in either. What was gathered on it is carried (`carried()`), and is safe the moment one is home: in the ship, in the seat, or in a dome (`g.housed`). Test: `dev/trip.test.mjs`.
- `_down()` in `game/fight.js`: all goes black; half of each material carried is lost (`trip.lose()`, saved at once), a single piece never. Weapons, forms, gear and what is aboard stay (the user's decision, 2026-12-28). On the black it stands what was lost (`ui/tally.js`, kind `lost`); it waits for a key, the game reads none meanwhile (`ui.busy`), then one wakes in the ship with full health.
- Home with something: the same page, kind `home`, over a dimmed picture; it goes by itself, any key hurries it, one can walk meanwhile. A handful from beside the door (under a minute, three kinds or fewer, nothing new) is only said in the list. Events: `trip-home { rows, won, t, kills, where }`, `tally { what: 'rise' | 'burn' | 'drop', i, fresh, kind }`.
- The way back (hold T; the map uses the same, `trip.homeward(h)`) takes 2.4 s. A hit breaks it off, and the key has to be let go first. Events `home-go`, `home-cut`, `home-gone`.

## What is left, and what comes out

- A beast comes apart a moment after the last blow (`BREAKS` in `beasts/beast.js`, event `fight-shatter`). `src/fight/remains.js` cuts its skin into 2 to 18 pieces, once for each kind; they fall, and then lie as one still mesh with one cheap material (`huskMat`). Nothing runs for it. Records `{ s, p, f, k, r }` are kept with the world (`memory.remains`, the last 90), meshes only within 190 m (56 at most), and they are laid out again exactly the same.
- `src/fight/loot.js`: what it leaves leaps out as a small body of its own, lies a second and flies to the hand. The bodies are `src/craft/pieces.js` (`pieceOf(item)`), the same ones as in the list and the summaries, drawn over the finished picture by `src/gfx/showcase.js`.
- `src/ui/feed.js`: the list in the lower right corner (on a phone higher, above the buttons), for everything gathered (`face.gain(item, n)`). The count goes up piece by piece while they fly in.

## Hands and the bar (2026-12-28, after the user's first play)

- `1 2 3` take a weapon out at any time, near a beast or not; the same key puts it away (`draw`, `away`, `drawn`, `ready` in `game/fight.js`). On a pad RT, then left and right, down; on glass the `weapon` button and the small pictures low on the screen. It goes away by itself where one cannot fight (aboard, building, swimming, riding).
- `4 5 6` are the forms laid on those keys (`laid`, `formAt`, `lay`), again: oneself.
- How much the game helps to hit is `AIM` in `game/fight.js`: much on glass (and the view follows whom one attacks, never against the thumb), some on a pad, little with a mouse.
- Nobody is ever hunted down: who runs and does not hit back is let go after some seconds (`tire` in `beasts/beast.js`). The first beast waits 130 to 190 m from the first landing (`_first` in `beasts/wild.js`).
- With keys every place in the bar has its key and one word: hit, dash, the special once there is one, and after a gap the weapons and the forms.
- Low in the corner stand the keys nobody can guess (bag, small collector, weapon, put away, tools), each until it has been used three times (`face.js` `_corner`).
- Creatures: by day about 18 at once in six groups, by night 32 in twelve (`MOST`, `HERDS`), most of them of kinds that only the night has. By day only the nearest group that hears one comes closer (`comes`); by night all of them close in from far off, slowly, and stop in a ring round the ship. In the morning those of the night walk away and go, one at a time, far off or behind one's back (`_dawn`). If nothing has been near for 40 s on foot or 18 s on the hoverbike, one that can be seen is put on the way ahead (`_alone`).
