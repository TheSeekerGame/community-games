# The Sieve: design

A slow journey through a universe that is a hollow pyramid of suns. You fly a small dark
ship, land on worlds that are large enough to be lost in, sit down, drink coffee, gather
what grows there, and drink that too. What you drink changes you, and who you are decides
what the next world shows you.

Set in the universe of [The Seeker](https://github.com/TheSeekerGame/the-seeker), as a
compatible extension. Not an official release.

How the game begins (gathering, tools, the analyser, cooking) is in `CRAFT.md`, and comes before anything here where
the two disagree: the doors, the ringing and the drinks below belong to the late game.

## Three sentences to hold every decision against

1. **Beautiful first, slightly eerie, never explained.** Fog, distance, low light, a warm
   window. If a feature makes noise and no mood, cut it.
2. **You become a path nobody else has walked.** Never "stronger": *different*.
3. **One rule, everywhere.** Everything in the game is made of the same stuff and combines
   by the same operation, so every system feeds every other one.

The mathematics is the skeleton, not the skin. It is never named, taught or shown as
formulas anywhere in the game. A curious player may slowly notice that it is there.

## The skeleton (hidden)

- Whole numbers are wound into a square spiral and lifted to a height of their square root:
  a hollow four-sided pyramid. **Primes are suns** (1,077,871 of them). Numbers that divide
  are the dark gaps. From inside, the sky at night is three vast faint triangular walls of
  stars, streaked with diagonals, meeting at a tip; and on one side, outside the wall,
  nothing at all.
- A sun's worlds are its place in the list of primes, that number's place, and so on to the
  first number that divides. So every whole number is a world with exactly one home sun.
  Its odd prime factors are its moons.
- **Eight natures.** An odd prime leaves one of eight remainders by 16. Each is a nature, and
  a musical interval (the odd harmonics 1 3 5 7 9 11 13 15 folded into one octave). A world's
  nature is its prime factors; a sun's colour is its own remainder, so the diagonals of the
  sky are streaked with colour and neighbouring lanes hold related worlds.
- Natures combine as those remainders multiply. That closes on itself (eight stay eight,
  forever), and with the names below it reads as plain alchemy:

| | |
|---|---|
| Tide + Spark = Loam (lightning in water: life) | Ember + Glass = Haze (heat on ice: mist) |
| Haze + Gale = Spark (cloud and wind: lightning) | Ember + Spark = Glass (lightning in hot sand) |
| Tide + Gale = Glass (wind on water: ice) | Ember + Haze = Tide (warm fog: rain) |
| Tide + Loam = Haze (marsh: mist) | Tide + Ember = Spark (steam: charge) |
| Gale + Gale = Still (the eye of the storm) | Gale + Loam = Ember (wind over peat: fire) |

| nature | harmonic | what it is like | what it does to you, a little / a lot |
|---|---|---|---|
| **Still** | 1 | stone, bone, weight, silence | walk the lake beds / the watchful ones pass you by |
| **Tide** | 3 | water, salt, moon, return | swim like a fish / walk on water |
| **Ember** | 5 | warmth, bloom, dusk light | flowers open as you pass / you give light |
| **Haze** | 7 | mist, smoke, forgetting | creatures do not startle / you thin out and drift |
| **Gale** | 9 | wind, dust, feather, distance | glide / ride the air upward |
| **Glass** | 11 | edge, reflection, elsewhere | see far / step through, a dozen meters at once |
| **Loam** | 13 | growth, rot, many-in-one | things grow in your footprints / you climb anything |
| **Spark** | 15 | charge, nerve, storm | run / old machines wake as you come near |

Powers of two carry no nature at all. Those worlds are **silent**: white, flat, mirrored,
unforgettable, and very few.

## The loop: you are what you drink

Everything has an **essence**: a *chord* (how much of each nature) and a *seed*. You too.

1. **Land.** A world has common life that everyone sees, and **veils**: life that is only
   there for someone with enough of its nature in them. You see the veils you are tuned to.
2. **Gather.** Flowers, crystals, water, fish, the note of a creature. What you get is the
   thing *crossed with you*, and with the hour and the weather. The same flower picked by two
   people, or at noon and in the rain, is not the same thing.
3. **Brew.** Aboard, the coffee machine takes up to three things and a cup of water. Drink it
   at the window. This is a **ring**: it is crossed into you for good. You shift. Something
   you could do fades, something else arrives.
4. **Look again.** Out of the window the same world has changed: a veil has opened, another
   has closed. New things to gather, which only exist because of who you have become.

**Depth** is the longest chain of causes behind a thing: a ring made of a thing that could
only be found by someone who had already become what an earlier ring made of them... Depth
never raises a number that makes you win. It is how far from everyone else you have gone.

**The Answer.** On every world there is one thing that grew for exactly who you are now. You
hear it before you see it. It is there once per ring. It is how the path never runs out.

The same operation is used for everything else you can do with a thing:

| Pour a brew into | and it |
|---|---|
| the **cup** | becomes part of you |
| the **fork** (your one tool) | changes how you gather, and what the fork's ring does |
| the ship's **heart** | pulls toward suns of its own natures: the way there is twice as fast. Every sun can be reached by any ship |
| **soil** (aboard or on a world) | grows there, crossed with that place: a new species, yours |
| the **hook** | is bait: the catch is the water crossed with the bait crossed with you |

So: worlds change you, you change what worlds yield, what they yield changes the ship and
where it can go, what you plant changes the worlds.

**Letting go.** You can pour a ring out, at any water. It gives nothing back. Someone who is
almost only Still sees things nobody else does, too.

### Made to be shared later

World = pure function of its number. Everything a player did = a **ledger** of small events
(gathered this, here, then, being this). Self, satchel and gardens are *replayed* from it. So
a thing carries its own provenance and anyone, or a server, can re-derive and verify it.
Deep, strange things are valuable because the path to them is long and nobody else walked it.

## What you do with your hands

One tool: a **tuning fork**, black metal with a pale core. Hold to ring it. The ring beats
against the thing's own note; the beating slows as they match; let go when it is still.
Nearer natures are easier. That one act opens flowers, frees crystals, calms creatures, sets
the hook, wakes ruins and pushes away what comes too close.

- **Creatures** are grown, not listed: bodies, gaits, colours and habits from their essence.
  Most ignore you. Some follow. Some are very large, far off, in the fog.
- **The Singular**: one per world, rare to meet, tracked by signs. Ring it three times and it
  gives its note. Then choose: *take the note* (a deep essence; it goes on without it, dim,
  silent, for good) or *leave it*. Leaving gives nothing. The game says nothing about it.
- **Counters**: tall thin figures that come on some worlds, some nights, when much has been
  taken. They count. One that reaches you takes something out of your satchel. They cannot be
  killed. They can be rung away, fed, hidden from in fog, or stood very still for.
- **Ringing outward** shows what is hidden. *Things from elsewhere* (a door, a staircase, a knot that
  turns through itself, somebody still sitting on the bench) stand in the world unseen and come
  through for a while. Record one and it is in the book, turns over the table aboard, and never
  quite leaves its place again. *Buried cases* hold something that grew on another real world, and
  put that world in the book: the treasure is also a place to go.
- **Fishing**: sit by any water. **Planting**: anything, anywhere.
- **Remainders**: what is left of those who lived here. Few words. *It counted us. We came out
  uneven. It left.*
- **Sitting down** is a real verb: the view settles into a composed shot, the HUD leaves, the
  music opens, the companion talks or doesn't. There is coffee in the thermos.

## Aboard

The ship is real space: walk up the ramp from the ground, sit, take off, stand up again with
the planet turning in the window. Coffee machine, still, garden, water column with what you
have caught, shelf, bunk, heart. The interior becomes a museum of your own path.

**SEEKER NET**: any of the 2,222 seekers can be invited (nobody needs to own one). Connecting a wallet shows your own first: it shares an address and signs nothing.
Up to three live aboard, one walks out with you. They talk; you listen. Each has a voice made
of its traits, a long story told in parts over the journey, and it notices what you do. Dry,
brief, a bit cheeky, sometimes unexpectedly tender. Live charge from the chain sets how awake
they are. Works offline from a snapshot.

## The look

Drawn at about 400 lines and scaled by whole pixels, with ordered dithering: the old-machine
grain stays. The pixels saved pay for light: HDR, real scattering air, volumetric fog with
shafts, cloud shadows, soft shadow, water that reflects, bounce light, small glowing things at
night. Models have real form: smooth where smooth, creased where creased.

- One focal point. Muted fields, a few accents. The Seeker's cloak is the only gold.
- Distance is paler and quieter. Silhouettes first. No outlines. No neon.
- Every world: two or three hues in clear relation, one accent it is remembered for.
- Night is dark but never unreadable; life lights up.
- Big slow things far away. Emptiness is allowed.

## The sound

Everything from one root (42 Hz, music on 55.125 Hz). The score is a drone, your chord and the
world's chord. As you change, your music changes. Low swells, no bells. Wind, rain, water,
creatures and the ship sit inside the same tuning.

## Performance budget

60 fps on an integrated-GPU laptop at default quality. Per frame: under 6 ms of main thread,
under 250 draw calls, under 350k triangles, no allocation in hot paths, world building in
workers. Quality steps down by itself and says nothing.
