# Combat

An addition to exploring, not a replacement: fast, readable, tactile. One explores to get materials, forges a blade that suits a world, and wins shots and forms from what one beats there.

## What the player has to understand (and can see)
- Five properties of materials (`hard light springy electric clear`, craft/matter.js) are also the five ways to hurt. Nothing new to learn.
- Five kinds of body (`fight/hides.js`), each seen at a glance: **plated** weak to hard, **flesh** weak to light, **crystal** weak to springy, **jelly** weak to electric, **dark** weak to clear. Each shrugs off one other property. Weak x2, tough x0.5, in proportion to what a weapon is made of.
- A world has one or two kinds of body most of its beasts are made of (`genome.js hidesOf`). Its own materials are rarely what they are weak to: one brings those from elsewhere. That is the loop.
- What beasts leave closes the circle: plate is hard, sinew springy, splinters clear, membrane light, dark tissue electric. Sinew from flesh cracks crystal, crystal splinters burn the dark, dark tissue kills jelly, membrane cuts flesh. The edge of a weapon takes any material: its highest numbers are what it hurts with.
- Elements `fire ice shock acid`: burn, slow and freeze, stun, melt armour. Opposites hurt more, its own hurts little. Lit places on a body are weak spots (x1.6).

## The pieces
| | |
|---|---|
| `src/fight/hides.js` | bodies, `against(mix, hide, element, own)` |
| `src/fight/shots.js` | shots: base x element x traits x three upgrades x a second one fused in |
| `src/fight/arms.js` | everything in the air, both sides |
| `src/fight/fx.js` | streaks, arcs, signs on the ground, glow |
| `src/game/fight.js` | `Fight` (`game.fight`): actors, hits, hands, health, motes, what is kept |
| `src/game/sword.js`, `src/seeker/blade.js`, `src/audio/fray.js` | the fight on one's own body, the blade of light, the sound |
| `src/beasts/genome.js` | who lives on a world |
| `src/beasts/bodies/`, `gear.js` | silhouettes, weapons on bodies (`kit.js` says how one is made) |
| `src/beasts/moves.js`, `beast.js` | 38 moves, one mind and body |
| `src/beasts/wild.js` | who comes when and where, what they leave |

## Hands
Only while something hostile is near (`fight.armed`): left mouse three blows, right mouse shot 1, R shot 2, Q throw back (turns shots), Shift dash (nothing touches one for 0.26 s). Elsewhere the keys do what they always did. A blow that meets a shot sends it back, twice as strong. Hold F on a beast while it attacks: its form is learnt. 1 to 4: forms. K: the arsenal. Pad: X blow, RT shot 1, LT shot 2, B throw back, RB dash.

## Potions
X and Z drink what hangs at the belt, in the middle of anything (`game/potions.js`, rules in CRAFT.md). `potions.E` works in `fight.js`: `harm()` (elements, damage, healing, the first hit out of the shadow), `kit()` (shots split, repeated, sooner ready), `_strike()` (speed, a giant's reach), `update()` (time slower for the other side, nobody to see). On a pad, armed: up and the right stick.

## What `Fight` offers to the interface
- `fight.hud(s)` puts `s.fight = { hp, max, hurt 0..1, armed, cool [shot1, shot2, throw back] seconds left, slots, foe, nums }` or null. `fight.kit(i)?.cool` is the whole wait. `foe` is a beast: `hp max shield elite gauge { ice stun shock } burn acid frozen stun spec { name hide element cls level } mid reach up`. `nums`: `{ p, up, n, t seconds, k: 2 weak, 1, -1 tough, 0 small, x, tint }`, gone after 0.9 s. `fight.hurtFrom`: where the last hit came from.
- `fight.shots` (each `{ name, base, element, traits, power, level, n, mods [3], child, tint }`), `fight.slots [key, key]`, `keyOf`, `words(shot)`, `stats(ready(shot, {}))`, `modOf(item)`, `modWords`, `canFuse`, `fuse`, `costOf` of `fight/shots.js`. `fight.set(slot, shot)`, `fight.mod(shot, i, item)`, `fight.join(a, b)`, `fight.scrap(shot)` change things and save; each returns true if it happened.
- `fight.forms [{ spec, name, world }]`, `fight.form` (index or -1), `fight.wear(i)`, `fight.learn` `{ beast, k 0..1 }` while one is scanning.
- `fight.blade()` -> `{ id, name, dmg, reach, rate, heavy, mix, element, tint }`: the weapon in the hand. `fight.weapons` -> ids of those made (`blade`, `lance`, `maul`; plans in craft/plans.js, made in the workshop on the page Weapons), `fight.wield(id)` takes one. `mix` holds the five properties, adding up to 1.

## Events (all `fight-`...)
`armed eased` · `rouse { by }` a beast has seen one · `wind { by, move }` it is about to · `swing { by, size }` · `fire { by, S, pos }` · `strike { n 0..2 }` · `hit { on, pos, k factor, dmg, hide, element }` · `turned { n }` shots sent back · `hurt { dmg, element }` · `dash` · `ring-out` · `shoot { shot, S }` · `no-shot` · `fell { by, beast, size }` · `stun { on }` · `mote` · `shot | shot-again | shot-level { shot }` · `matter { name, n, spec }` · `form { form }` learnt · `wear { form | null }` · `down`

## Numbers
Health 100, back by itself after 6 s without a hit. Blows 10, 12, 22. Beasts: small 30, medium 75, large 190, mighty 950, more on dangerous worlds. Hits on one 8 to 30. When one is beaten one wakes aboard, and half of what was gathered on that trip is gone (`_lose()`).

## Forms

- Learnt by holding the scanner (F) on a beast with `spec.copy` while it fights: about 3-6 s, twice as fast while it is at a move, a hit costs a part. `fight.learn` `{ beast, k, known }`.
- `src/fight/forms.js` `Worn` is that very beast (its spec is kept, size 1.3-2.1 m) driven by the walker: `strike()` its near moves in turn, `special()` one of the others, told in about a third of the time. `fight.wear(i)`, -1 is oneself. Kept in the save as `forms`, at most 8.

## Death

- One trip is `src/game/trip.js`: from the ramp or the door of a dome until one is back in either. What was gathered on it is carried (`carried()`), and is safe the moment one is home: in the ship, in the seat, or in a dome (`g.housed`). Test: `dev/trip.test.mjs`.
- `_down()` in `game/fight.js`: all goes black; half of each material carried is lost (`trip.lose()`, saved at once), a single piece never. Shots, forms, gear and what is aboard stay (the user's decision, 2026-12-28). On the black it stands what was lost (`ui/tally.js`, kind `lost`); it waits for a key, the game reads none meanwhile (`ui.busy`), then one wakes in the ship with full health.
- Home with something: the same page, kind `home`, over a dimmed picture; it goes by itself, any key hurries it, one can walk meanwhile. A handful from beside the door (under a minute, three kinds or fewer, nothing new) is only said in the list. Events: `trip-home { rows, won, t, kills, where }`, `tally { what: 'rise' | 'burn' | 'drop', i, fresh, kind }`.
- The way back (hold T; the map uses the same, `trip.homeward(h)`) takes 2.4 s. A hit breaks it off, and the key has to be let go first. Events `home-go`, `home-cut`, `home-gone`.

## What is left, and what comes out

- A beast comes apart a moment after the last blow (`BREAKS` in `beasts/beast.js`, event `fight-shatter`). `src/fight/remains.js` cuts its skin into 2 to 18 pieces, once for each kind; they fall, and then lie as one still mesh with one cheap material (`huskMat`). Nothing runs for it. Records `{ s, p, f, k, r }` are kept with the world (`memory.remains`, the last 90), meshes only within 190 m (56 at most), and they are laid out again exactly the same.
- `src/fight/loot.js`: what it leaves leaps out as a small body of its own, lies a second and flies to the hand. The bodies are `src/craft/pieces.js` (`pieceOf(item)`), the same ones as in the list and the summaries, drawn over the finished picture by `src/gfx/showcase.js`.
- `src/ui/feed.js`: the list in the lower right corner (on a phone higher, above the buttons), for everything gathered (`face.gain(item, n)`), new weapons too. The count goes up piece by piece while they fly in.

## Hands and the bar (2026-12-28, after the user's first play)

- `1 2 3` take a weapon out at any time, near a beast or not; the same key puts it away (`draw`, `away`, `drawn`, `ready` in `game/fight.js`). On a pad RT, then left and right, down; on glass the `weapon` button and the small pictures low on the screen. It goes away by itself where one cannot fight (aboard, building, swimming, riding).
- `4 5 6` are the forms laid on those keys (`laid`, `formAt`, `lay`), again: oneself.
- The page (`ui/arsenal.js`) has the same bar on top. One thing is chosen; `E` or a second press puts it where its shadow lies, a key of play puts it onto that key, it can be dragged. No leaves, no tables: strong against, weak against.
- How much the game helps to hit is `AIM` in `game/fight.js`: much on glass (and the view follows whom one attacks, never against the thumb), some on a pad, little with a mouse.
- Nobody is ever hunted down: who runs and does not hit back is let go after some seconds (`tire` in `beasts/beast.js`). The first beast waits 130 to 190 m from the first landing (`_first` in `beasts/wild.js`).
- With keys every place in the bar has its key and one word: hit, shoot, push, dash, and after a gap the weapons (from the second on) and the forms. The tool one sets out with is called `starter blade` here and drawn as one (`gunName`, `gunPix`).
- Low in the corner stand the keys nobody can guess (satchel, weapon, put away, arsenal), each until it has been used three times (`face.js` `_corner`).
- Creatures: by day about 18 at once in six groups, by night 32 in twelve (`MOST`, `HERDS`), most of them of kinds that only the night has. By day only the nearest group that hears one comes closer (`comes`); by night all of them close in from far off, slowly, and stop in a ring round the ship. In the morning those of the night walk away and go, one at a time, far off or behind one's back (`_dawn`). If nothing has been near for 40 s on foot or 18 s on the hoverbike, one that can be seen is put on the way ahead (`_alone`).
