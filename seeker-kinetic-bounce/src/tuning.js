// Every number of the game rules in one place. These are starting values (spec §9) and are
// tuned after play tests. Units: pixels, simulation ticks (96 per second), beats (64 ticks).
// y grows downward, so "up" is −y. Speeds are per tick: 2.5 px/tick = 240 px/s.
export const T = {
  // The state of the rules: a number that rises with every change to the shaft, the simulation
  // or these numbers. A run entered in the lists counts only among runs of the same rules
  // (test/replay.test.mjs holds a run's fingerprint and fails when the rules change unnoticed).
  RULES: 7,

  // rhythm: everything derives from 12
  TPS: 96,             // simulation ticks per second
  ANIM: 8,             // ticks per animation frame (12 fps)
  BEAT: 64,            // ticks per beat (90 BPM)
  MAX_CATCHUP: 8,      // most ticks simulated per displayed frame

  // view
  VIEW_W: 180, VIEW_MIN_H: 300, VIEW_MAX_H: 400,   // 300: a 930 px high window still shows it three times
  WALL: 10,            // cave wall on each side
  MODULE: 6,           // spatial module
  M: 12,               // pixels per metre

  // the seeker
  R: 5,                // hit radius
  SPEED: 2.5,          // 240 px/s
  STRAIGHT: 48,        // ticks of straight flight (0.5 s, 120 px)
  GRAV: 0.0390625,     // 360 px/s²
  VFALL: 3.125,        // 300 px/s
  BUFFER: 4,           // a press this many ticks before a landing still counts

  // winding up: while the button is held the block turns faster, letting go launches
  WIND: 1,             // 0 switches it off: a press launches at once, and holding does nothing
  WIND_TAP: 10,        // ticks: for this long after the button went down the block stands still, so a tap launches where the aim pointed
  WIND_RAMP: 32,       // ticks in which a held block eases from its own speed to the wound one
  WIND_BEATS: 1.5,     // a wound block turns once in this many beats (once a second)
  WIND_PULSE: 16,      // ticks between two sparks and clicks of a block that is wound
  CLEAR: 2,            // extra distance from the launch block before it can be touched again
  NEAR: 64,            // blocks farther away in y are not tested
  AIM_MARKS: 8, AIM_FIRST: 7, AIM_STEP: 8, AIM_TITLE: 4,     // pearls of the aim: how many, the first one's distance beyond R, their spacing, how many the title shows

  // the flood
  FLOOD_BASE: 20, FLOOD_STEP: 3, FLOOD_MAX: 40,   // px/s: 20 + 3 × (grade − 1), at most 40; the grade of a stage: stages.js
  FLOOD_FAR: 150, FLOOD_CATCHUP: 3,               // farther below than this: three times as fast; so its fog stays at the lower edge of the picture
  FLOOD_START: 320,                               // below the first block
  FLOOD_WARN: 100,                                // nearer than this it is heard and gleams: on every beat, on every half beat at half the distance
  // the flood breathes: a breath of 16 beats, 12 calm at 75 % of its speed, then 4 of swell at 175 % (on the mean the same);
  // the swell is announced 2 beats ahead, if the flood is nearer than BREATH_NEAR
  BREATH: 16, BREATH_SWELL_BEATS: 4, BREATH_CALM: 0.75, BREATH_SWELL: 1.75, BREATH_WARN: 2, BREATH_NEAR: 300,
  GEYSER_STRAIGHT: 56,                            // without a target: 140 px straight + 80 px ballistic ≈ 220 px
  GEYSER_MIN: 60, GEYSER_REACH: 360,              // the geyser's target is a block this far above the seeker
  GEYSER_OVER: 24,                                // its arc tops out this far above the target's upper edge
  GEYSER_GRACE: 16,                               // ticks of invulnerability beyond the computed arrival
  FLOOD_RECEDE: 120,
  // climbing together: the fog stays within this of whoever leads, and rushes there this fast (px/s)
  TOGETHER_LEAD: 260, TOGETHER_RUSH: 150,
  PRUNE: 320,                                     // things this far below the surface are removed

  // lives
  HEARTS: 3,
  INVULN: 128,         // 2 beats

  // camera
  CAM_ANCHOR: 0.6,     // the seeker sits at 60 % of the view height from the top
  CAM_FLOOD: 40,       // the lower edge is never more than this below the flood surface
  CAM_EASE: 0.06,      // share of the remaining distance per tick
  SPACE_DRIFT: 4,      // the backdrop sinks by itself: picture pixels a second, of which the nearest stars take half
  SPACE_FOLLOW: 0.04,  // and a little faster while the seeker climbs: this share of the camera's way up

  // world
  START_SIZE: 30, START_BEATS: 8,
  SIZES: [18, 24, 30],
  GEN_AHEAD: 480,                 // the world exists at least this far above the seeker
  GAP_MIN: 64, GAP_MAX: 92,       // distance between route blocks, centre to centre
  // the first 35 m of a run: shorter hops and more rocks beside the route to fall on, so that a run does not end before it has begun
  EASY_START: 420, EASY_GAP: [54, 78], EASY_SIDE: [0, 1, 1, 2],
  GAP_CLEAR: 18,                  // free space between two blocks at their closest (the seeker fits, with air around him)
  FORM_CLEAR: 12,                 // inside a formation the rocks may stand this close: it is built by hand; and so may ice and its neighbours
  LEAN: 0.87,                     // the route leans at most 50° away from straight up
  ROUTE_TRIES: 8,                 // leans tried for a route rock that would touch a rock set before it

  // stages
  // a stage, from its first block to the first block of the next: 150 m at first, 15 m more with every stage, 240 m from the seventh on
  STAGE_FIRST: 1800, STAGE_GROW: 180, STAGE_LEN: 2880,
  // from where an element is found, as stage + share of the stage's way: stage 1 is plain rock, then one new thing
  // every half stage (the flying enemies come with stage 3, between the caps and the ice)
  INTRO: { rail: 2, cap: 2.5, bumper: 3, ice: 3.5, spike: 4, plate: 4.5, bomb: 5 },      // the bumper stone comes only in the pieces; the ember bomb after the shaft of light
  FIRST_FALL_M: 12,                // below this height the flood throws the seeker back without taking a heart
  HARD_STAGE: 5.5,                 // from this grade on the difficulty no longer grows (1080 m up: with stage 7)
  GAP_MIN_END: 84, GAP_MAX_END: 120, // route gaps at full difficulty
  FAST: [0.1, 0.6],                // share of blocks turning in 3 or 2 beats: stage 1 → HARD_STAGE
  SLOW: [0.15, 0.08],              // share turning slowly, in 8 beats (never two in a row on the route); all others turn in 4
  SPECIAL: [0.2, 0.5],             // share of special elements on the route: stage 2 → HARD_STAGE
  SIDE_BLOCKS: [0, 0, 0, 1, 1],    // side blocks per stretch of route: one of these, at random
  P_MOTES: 0.7,                    // share of route stretches with points of light
  P_CAP: 0.35,                     // share of side blocks that are mushroom caps
  P_SIDE_SPIKES: 0.25,             // share of side rocks with spikes
  P_TWO_SPIKES: 0.35,              // share of spiked blocks with two spiked sides
  ICE_ROOM: 300,                   // no ice this close below the end of a stage
  FORM_STAGE: 2,                   // from this stage on one formation in every stage,
  FORM_AT: [0.06, 0.16],           // beginning between these shares of the stage's way
  DRY_STAGE: 3,                    // from this stage on one dry stretch in every stage as well,
  DRY_BELOW: [740, 840],           // due this far below the string: above the formation, and ending well below the string
  DRY_AFTER: 140,                  // and not before the route has climbed this far above the end of a formation (or of a piece)
  PIECE_STAGE: 3,                  // from this stage on one piece in every stage as well (narrows, a sliding gap, a way by the wall),
  PIECE_AT: [0.36, 0.48],          // due between these shares of the stage's way: after the formation, before the dry stretch;
  PIECE_ROOM: 2000,                // a stage with a shorter way (3 and 4) has its piece in place of its formation
  LIGHT_XS: [62, 112, 66, 108, 86], LIGHT_DY: 62,   // the shaft of light after every Surface: five calm rocks, each this much higher

  // elements
  MOTE_R: 3, MOTE_STEP: 9, TRAIL_STEP: 7,      // points of light: how near they are taken, their spacing along the route, and along a trail to a power-up
  MOTE_BEND: 3, MOTE_CURVE: [5, 8], P_MOTE_CURVE: 0.2,      // a row of them bends at most 3 px off the straight line; one in five 5 to 8 px (a flight takes what is 8 px near)
  RAIL_LEN: [24, 36], RAIL_BEATS: [4, 8],
  CAP_W: 24, CAP_H: 6, CAP_TILT: 0.3,
  ICE_SIZE: 24, ICE_TURN: 2,       // beats per turn: one full turn before it shatters
  ICE_TICKS: 128,                  // 2 beats of standing in total
  SPIKE_KICK: 24,                  // straight ticks after being thrown off a spiked side
  PLATE_W: 48, PLATE_H: 12,
  // the ember bomb: a rock of the route that lights when the seeker lands on it and blows up three beats later;
  // who still stands on it loses a heart and is thrown off; the rock is gone for good
  BOMB_SIZE: 24, BOMB_TURN: 4,     // beats per turn: three quarters of a turn before it blows, any way at all when wound up
  BOMB_TICKS: 192,                 // 3 beats from the landing to the blast
  BOMB_TICK: [24, 8], BOMB_EASE: 0.86,   // its ticks: the first this long after the landing, each gap shorter by this share, down to the second
  BOMB_KICK: 24,                   // straight ticks of the flight the blast throws him into
  // The winged rock: a rock that flies where it likes, a rare sight. It wanders around the
  // place it was put, never the same way twice in a row; who lands on it travels with it,
  // up or down, by luck alone.
  FLYER_STAGE: 3,                  // none before this stage
  FLYER_GAP: [0.7, 1.3],           // height between two of them, in lengths of the stage: about one in a stage
  FLYER_SIZE: 22, FLYER_TURN: 4,   // its edge, and the beats of a turn
  FLYER_X: 46, FLYER_Y: 88,        // how far it wanders from its place, sideways and up or down
  FLYER_BEATS: [[7.3, 3.1], [11.7, 4.3]],      // the beats of its two swings sideways and of its two swings up and down (each rock a little off these)
  P_BOMB: 0.26,                    // share of the free rocks of the route that are bombs, from its level on: two or three in a stage

  // the tether catapult at the end of a stage
  GATE_NEAR: [48, 96],             // the last route block sits this far below the string
  CEIL_GAP: 36, CEIL_H: 216,       // the ceiling above the string and how thick it is drawn
  NODE_X: 16,                      // the two tether nodes, measured from each wall side
  TETHER_PULL: 24,                 // how far the string is drawn back
  CATA_SPEED: 5, CATA_TICKS: 64,   // 320 px in one beat
  FIRST_ABOVE: 440,                // the first block of the next stage, above the string

  // power-ups
  POWERS: ['shell', 'attune', 'still', 'visor', 'surge', 'heart'],
  POWER_R: 8,          // a power-up that floats free is taken from this far
  // a power-up sits on a block of its own beside the route and is taken by landing there
  GIFT_SIZE: 24, GIFT_REACH: 90,       // the block, and how far its centre lies from the route block it is reached from, at most
  GIFT_TRIES: 10,                      // places tried before the power-up is left floating on the route instead
  // where a power-up that is due is put: near (as above), far, or at a wall; these are the shares of near and far
  P_GIFT: [0.17, 0.3],                 // (some far and wall places find no room and end up near: about 40, 30 and 30 in a hundred come out)
  GIFT_FAR: [96, 118],                 // far: the centre of its block lies this far from the route block it is reached from,
  GIFT_APART: 84,                      // and at least this far from the next route block
  P_GUARD: 0.4, GUARD_ABOVE: 26,       // from the stage of the enemies on a bat guards this share of the far ones, flying this far above the block's centre
  // at a wall: it floats where a flight from one route block to the next by way of the wall leaves the wall
  BANK_MIN: 84, BANK_MAX: 132,         // that way is this long, centre to wall to centre: worth a flight, and straight all along
  BANK_OFF: 12,                        // the power-up floats this far along the way after the wall
  BANK_TRIES: 6,                       // stretches of route it waits for such a place before it takes another one
  BANK_CLEAR: 30,                      // no growth on that wall this close to where the flight meets it
  P_WREATH: 0.4,                       // share of plain side rocks with a wreath of light around them
  WREATH: 6,                           // points of light in a wreath: a seeker standing on the block sweeps them up as it turns
  POWER_GAP: [720, 1080],          // one about every 60 to 90 m of route
  HEART_FIRST: [5760, 6620], HEART_GAP: [7490, 9790],     // px of climb: up to the first heart (480 to 550 m), then from heart to heart
  ATTUNE_TICKS: 1024, ATTUNE_R: 48, ATTUNE_PULL: 3,   // 16 beats
  STILL_TICKS: 768, STILL_RATE: 0.5,                  // 12 beats
  VISOR_TICKS: 1536, VISOR_LOOK: 420,                 // 24 beats; how far ahead the flight is followed
  SURGE_DIST: 720, SURGE_SPEED: 7.5,                  // 60 m at three times the flight speed

  // The creatures. biome: where a kind lives (−1: everywhere); from: the first stage it may come
  // in; hurts: a touch costs a heart (it carries red embers). cross: it flies from wall to wall
  // (speed in px per tick, wave in px, beats per wave); r: its hit radius.
  CREATURES: {
    bat: { biome: -1, from: 3, hurts: true, cross: true, speed: 0.5, wave: 4, beats: 1, r: 4 },           // 48 px/s; the figure is 20 × 7 px
    // six small ones in loose order: each hits by itself, at these places around the middle of the flock
    swarm: { biome: 0, from: 5, hurts: true, cross: true, speed: 0.375, wave: 3, beats: 2, r: 2.5, flock: [[-17, -6], [-5, -11], [10, -5], [-10, 5], [4, 8], [19, 6]] },      // 36 px/s
    raven: { biome: 3, from: 4, hurts: true, cross: true, speed: 0.4167, wave: 14, beats: 4, r: 5 },      // 40 px/s, in long arcs
    // it rises and sinks by `rise` to either side of its place; r: its bell; threads: their half width, and from where to where below the middle of the bell they hang
    jelly: { biome: 1, from: 2, hurts: true, own: true, rise: 30, beats: 8, r: 5, threads: [3.5, 4, 13] },      // own: it comes by itself, not in the place of a bat
    // it flutters within `roam` of its place (picture only) and eats a point of light within `reach` every `beats`, while the seeker is within `wake` of its height
    moth: { biome: 1, from: 2, hurts: false, roam: 13, beats: 3, reach: 48, wake: 260 },
    wisp: { biome: 2, from: 3, hurts: false, r: 3 },      // it stands where a point of light would
    // Those that lurk. range: how far from the height of its place one of them can hit.
    // it hangs on a thread (this long, below the edge of its rock) and swings by `swing` radians to either side, once in `beats`
    spider: { biome: 2, from: 3, hurts: true, lurk: true, r: 5, thread: [26, 34], swing: 0.42, beats: 1.5 },
    // it walks around its rock once in `beats`, `off` above its faces
    newt: { biome: 0, from: 9, hurts: true, lurk: true, r: 4, beats: 6, off: 3, size: 24 },
    // on a wall: it reaches d into the shaft and is h high; every `beats` it snaps `snap` further for `hold` beats
    crab: { biome: 2, from: 7, hurts: true, lurk: true, d: 9, h: 15, snap: 6, beats: 4, hold: 0.5 },
    // on a perch at a wall: a landing within `near` of its height wakes it; `warn` beats later it glides at `speed` to the other wall
    owl: { biome: 0, from: 5, hurts: true, lurk: true, r: 5, near: 70, warn: 1, speed: 0.625, perch: 7, range: 90 },      // 60 px/s
    // it drifts on its height (20 px/s); a seeker within `column` of it and up to `below` under it makes it dive `drop` at `fall` px a tick, `warn` beats later, and climb back in `rise` beats
    hawk: { biome: 3, from: 4, hurts: true, cross: true, speed: 0.2083, wave: 0, beats: 1, r: 5, column: 8, below: 120, warn: 1, drop: 140, fall: 7.5, rise: 4, range: 140 },
    // it drifts towards a seeker who stands (14 px/s), never further than `leash` from its place, and back when he is more than `far` away
    void: { biome: 0, from: 9, hurts: true, lurk: true, r: 7, speed: 0.1458, leash: 90, far: 160, range: 90 },
    // Its head leads `links` links through the shaft, out of one wall and into the other (34 px/s; `reach`: how far into the
    // walls it goes, where it is out of sight), winding by `wave`. Every `puff` beats it breathes on the rock nearest to a
    // point `ahead` of its head, within `breath`: that rock is iced for `frost` beats.
    wyrm: { biome: 2, from: 7, hurts: true, cross: true, speed: 0.354, wave: 5, wind: 0.0333, reach: 70, links: 10, r: 5, puff: 8, frost: 4, ahead: 26, breath: 60, range: 12 },
    // It hovers `off` from a wall. Every `beats` its beam reaches to the other wall: `dark` beats nothing, `warn` beats a thin line, then the beam.
    observer: { biome: 3, from: 8, hurts: true, lurk: true, r: 12, beats: 4, dark: 1.7, warn: 0.8, off: 22, range: 14 },
    // It grows out of a wall (d into the shaft, h high from its root down). Half of every `beats` it breathes in: a seeker in flight
    // within `reach` of its mouth (that far from the wall and below its root) is drawn to its wall, `pull` a tick, `most` of the flight speed in all.
    opi: { biome: 1, from: 6, hurts: false, beats: 8, reach: 120, pull: 0.02, most: 0.25, mouth: [8, 22], d: 34, h: 56, drop: 14 },
    // Out of the fog: they come with a swell of the flood, wherever the flood then is, and hang on its line for `beats`.
    // fog: they are not put into the shaft. high: how far above the line; links: the circles of a body; span: the width of a leap.
    squid: { biome: -1, from: 4, hurts: true, fog: true, r: 6, beats: 4, high: 54 },
    tentacle: { biome: -1, from: 6, hurts: true, fog: true, beats: 8, high: 46, links: 26 },
    eel: { biome: -1, from: 8, hurts: true, fog: true, beats: 2.5, span: 56, high: 40, links: 16 },
  },
  ENEMY_STAGE: 3, ENEMY_INTO: 0,   // none before this stage (and this share of its way)
  ENEMY_GAP: [480, 290],           // height between two creatures that cost a heart: at ENEMY_STAGE → at HARD_STAGE
  ENEMY_SPREAD: 0.2,               // that gap varies by this share
  CAST: 2, P_BAT: 1 / 3,           // a stage shows this many of its biome's kinds that cross the shaft; the bat takes this share of the places
  LURK_REACH: 110, LURK_ROOM: 8,   // one that lurks finds its rock within this of its height; the room it keeps from every other rock
  WALL_LAG: 80, WALL_APART: 14,    // one on a wall is put this far behind the growths; the room it keeps from a growth (three times that from its own kind)
  P_TWICE: 0.5, JELLY_ROOM: 12, WISP_ROOM: 18,      // a kind that keeps to a place comes twice in a stage this often; the room a jelly keeps from every rock, and a wisp
  ENEMY_CLEAR: 60,                 // none this close to a string, a ceiling or the first block of a stage
  ENEMY_FIRST: [120, 400],         // a height that falls into that stretch moves this far above the first block
  ENEMY_MARGIN: 14,                // they turn around this far from the cave walls
  LURK_NEAR: 220,                  // something comes out of the fog only when the flood is this near below the seeker
  NEAR_SOUND: 220,                 // a creature that warns says so when the seeker is within this of its height
  SLIP_TICKS: 64, SLIP_PUSH: 0.3,  // on an iced rock he holds this long (a beat), then slips off it at this share of the flight speed
  ENEMY_KNOCK: 0.6, ENEMY_LIFT: 0.4,   // shares of the flight speed: away from the enemy, and off the block

  // growths on the cave walls
  HAZARD_GAP: [220, 120],          // height between two tries for a growth: at stage 1 → at HARD_STAGE; some find no room
  HAZARD_SPREAD: 0.3,              // that gap varies by this share
  HAZARD_D: [10, 14], HAZARD_H: [12, 18],      // how far a growth reaches into the shaft, and how high it is
  HAZARD_BELOW: 120, HAZARD_ABOVE: 60,         // none this close under a string, none this close over a first block
  HAZARD_START: [360, 480],                    // the first growth of a run comes this far above its first block: 30 m are free
  HAZARD_FIRST: [80, 200],                     // a height that falls into that stretch moves this far above the first block
  HAZARD_ROOM: 16,                 // free space to the circle a block sweeps: the seeker's width and 6 px
  HAZARD_LAG: 50,                  // growths come this far below the last route block whose surroundings are settled
  HAZARD_STEP: 16,                 // a growth without room tries this much higher, up to three times
  HAZARD_PUSH: 0.6,                // the least speed away from the wall after touching a growth

  // effects
  SHAKE_MAX: 3,
  SFX_GRID: 4,                     // sounds start on this grid of ticks (1/24 s)
  NUDGE_TICKS: 8, RING_TICKS: 12,  // a block gives way under a landing and springs back; the ring of an impact widens
  CARD_TICKS: 192,                 // 3 beats: how long the panel of a power-up stays

  // scoring
  PT_METER: 10, PT_MOTE: 5, PT_SURGE: 25, PT_HEART: 500,
  // at the string of a stage n: PT_STAGE × n for reaching it, PT_UNHURT × n if no heart was lost in it,
  // and what is left of its time bonus: (PT_TIME[0] + PT_TIME[1] × n) on its first block, running out evenly
  PT_STAGE: 500, PT_UNHURT: 500, PT_TIME: [4000, 2000],
  BONUS_PACE: 30,                  // px a second: climbing a stage at this pace, the time bonus has just run out at the string
  PT_CLEAN: 50, CLEAN_R: 3,        // a landing this close to the middle of a side is clean: that many points times the multiplier
  // Set by measured runs: bronze is about every second run of an average player in a hurry,
  // silver wants patience or skill, gold comes in one of twenty runs of a patient average player.
  // the sprint in the shaft of the day: two stages on time, every hit costs 3 s instead of a heart
  SPRINT_STAGES: 2, SPRINT_PENALTY: 288,
  SPRINT_MEDALS: [['gold', 5760], ['silver', 7200], ['bronze', 8160]],      // ticks, the faster the better: 1:00, 1:15, 1:25 (measured with plan 38)
  MEDALS: [['gold', 120000], ['silver', 40000], ['bronze', 15000]],      // measured with plan 36: bronze every second run of a hasty average player, gold half of the skilled ones
  CHAIN: [[21, 5], [13, 4], [8, 3], [3, 2]],      // chain length → multiplier (Fibonacci thresholds)
};
