// What each thing a seeker carries does for you when it walks beside you: one small kindness each,
// none needed, none better than another. A seeker with one thing does it twice as well as one with
// two, so nobody is worth more for carrying more.
//
//   does   'light'  it lights (kind: beam, soft, blink, dusk)      crew.js and bot.js do these themselves
//          'point'  it turns toward something and lingers there (to: singular, ship, water, ruin, giant, answer, down, seat, creature)
//          'sense'  it stirs before something comes (of: counter, storm, bite); said on the bus as `crew-sense`
//          'ease'   a little help the game may read: crew.ease[of], 0..0.2, 0 when nobody helps
//          'show'   something you can simply see (of: wind, spark, trail)
//   say    what it does, for the player
// What crew.ease names mean: glide (fall slower), jump (higher), warm (weather bites less), breath (longer under
// water), hush (small things startle less), calm (startled things settle sooner), ring (the fork rings longer), tune
// (the right note is wider), guard (Counters hesitate), lamp (your lamp reaches further), names (known from further
// off), wake (old machines wake sooner), bold (small animals come closer), land (the ship settles softer), quiet
// (the wind drops when you sit), cup (coffee stays warm), echo (a creature's note carries further).
export const HELP = {
  // heads
  Beacon: { does: 'point', to: 'ship', say: 'Blinks quicker when it faces the ship. There is always a way back.' },
  Dish: { does: 'point', to: 'singular', say: 'Turns, slowly, toward the rarest thing alive here.' },
  'Heat Sink': { does: 'ease', of: 'warm', say: 'Takes the edge off the heat, and gives it back when it is cold.' },
  'Ice Crystals': { does: 'point', to: 'water', say: 'Leans toward the nearest water.' },
  Mushrooms: { does: 'light', kind: 'soft', of: 'hush', say: 'Glow in the dark. Small things mind you less in that light.' },
  Periscope: { does: 'point', to: 'giant', say: 'Watches the far fog for very large things.' },
  Propeller: { does: 'ease', of: 'glide', say: 'Stirs the air. You fall a little slower.' },
  'Rabbit Ears': { does: 'point', to: 'singular', say: 'Hear the rarest voice of a world before you do.' },
  'Sonic Emitter': { does: 'ease', of: 'calm', say: 'One low tone, now and then. Startled things settle.' },
  'Work Lamp': { does: 'light', kind: 'beam', say: 'Lights the way at night.' },
  // flanks
  'Plug Cable': { does: 'ease', of: 'wake', say: 'Old machines wake a little sooner beside it.' },
  'Robot Arms': { does: 'ease', of: 'cup', say: 'Hold your coffee. It stays warm.' },
  'Solar Wings': { does: 'light', kind: 'dusk', say: 'Open to the sun, and give some of it back after dusk.' },
  Speakers: { does: 'ease', of: 'echo', say: 'Repeat, very quietly, the last note they heard.' },
  'Sword and Shield': { does: 'ease', of: 'guard', say: 'Stands where you would rather it did. What counts, hesitates.' },
  'Thruster Pods': { does: 'ease', of: 'jump', say: 'A small push when you jump.' },
  'Wrench Arm': { does: 'ease', of: 'ring', say: 'Keeps the fork tight. It rings a little longer.' },
  // backs
  Banner: { does: 'show', of: 'wind', say: 'Shows where the wind is going.' },
  'Battery Pack': { does: 'ease', of: 'lamp', say: 'Lends your lamp a little reach.' },
  'Coolant Tank': { does: 'ease', of: 'breath', say: 'Shares its air under water.' },
  'Exhaust Pipes': { does: 'show', of: 'trail', say: 'Leave a thin warm thread behind, so you do not walk in circles.' },
  'Signal Mast': { does: 'sense', of: 'storm', say: 'Blinks red before the weather turns.' },
  Sword: { does: 'point', to: 'ruin', say: 'Leans toward old stones.' },
  'Tesla Coil': { does: 'show', of: 'spark', say: 'Crackles where there is Spark about.' },
  // floating objects
  Keyboard: { does: 'ease', of: 'names', say: 'Types down every name. You know things from further off.' },
  'Classic Keyboard': { does: 'point', to: 'ruin', say: 'Has read everything twice. Would like to read more.' },
  'Compact Keyboard': { does: 'point', to: 'creature', say: 'Takes short notes on anything with legs.' },
  'Split Keyboard': { does: 'ease', of: 'tune', say: 'Holds two notes in mind at once. Yours, and the other one.' },
  Numpad: { does: 'sense', of: 'counter', say: 'Knows when something is counting.' },
  Mouse: { does: 'ease', of: 'bold', say: 'Small animals come closer. It is the shape.' },
  Trackball: { does: 'point', to: 'down', say: 'Always knows the gentle way down.' },
  Joystick: { does: 'ease', of: 'land', say: 'Steadies the ship as it settles.' },
  Gamepad: { does: 'sense', of: 'bite', say: 'Its thumbs twitch just before a fish bites.' },
  'Fader Deck': { does: 'ease', of: 'quiet', say: 'Turns the wind down a little when you sit.' },
  'Dial Deck': { does: 'ease', of: 'tune', say: 'Its needles rest when two notes agree.' },
  Datasette: { does: 'ease', of: 'echo', say: 'Records the calls of creatures and plays them back, softly.' },
  'Floppy Drive': { does: 'point', to: 'seat', say: 'Remembers the last place you sat down.' },
  'Codex Slate': { does: 'point', to: 'answer', say: 'Underlines what grew for you.' },
};
export const helpOf = (traits) => ['Head', 'Flank', 'Back', 'Floating Object'].map((k) => traits[k]).filter((v) => HELP[v]).map((v) => ({ by: v, ...HELP[v] }));
