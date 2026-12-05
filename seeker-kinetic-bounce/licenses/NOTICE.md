# Third-party material in this game

## The Seeker

`assets/seeker/*.png` are sprite sheets of the Seeker from The Seeker, used unchanged as files;
the game crops, rotates and mirrors them when drawing. While loading it gives each of his
sprites a dark outline and a lighter upper edge, and it draws what he carries over them.

`assets/creatures/*.png` are sprite sheets of creatures from The Seeker, used unchanged as
files: the big bat (`bats/big/Fly`), the small bat (`bats/small/Fly`), the small spider
(`spider/small/tier1/Idle`), the void (`void/body`, `void/face`), the observer
(`observers/laser/Fly`), the opi (`opi/Prepare`, `opi/InhaleLeft`) and the squid (`squid/Idle`,
`squid/Jump`, `squid/AirJump`, `squid/Fall`). The game crops, mirrors
and turns them when drawing: the opi, which stands on the ground in its sheet, grows out of a
wall in the game. While loading it turns the eyes of the bats red, gives the bats a
lighter upper edge and lightens the body of the void; it turns the mark of the squid red, lifts
its dark body a little and gives it a lit edge; it draws red eyes on the spider and a
red pupil on the void. Every other creature of the game is drawn by the game itself.

> Includes or adapts assets from The Seeker by The Seeker contributors, licensed CC BY 4.0:
> https://creativecommons.org/licenses/by/4.0/
> Original project: https://github.com/TheSeekerGame/the-seeker
> Changes were made where applicable.

License text: `The-Seeker-CC-BY-4.0.txt`.

`assets/font/PixelFont2.png` is the bitmap font of The Seeker, licensed under the SIL Open Font
License 1.1. License text: `The-Seeker-OFL-1.1.txt`. That file is The Seeker's own
`LICENSE-OFL-1.1`, unchanged, with the copyright notice it carries there; as of November 2026
The Seeker gives no other notice for the fonts in its `assets/font/`.

SEEKER - kinetic bounce is a fan-made game inspired by the style of The Seeker.
It is not an official release of the project.

## SEEKER Audio

`vendor/seeker-audio/` holds the synthesizer of SEEKER Audio, the music studio of The Seeker
(<https://github.com/TheSeekerGame/seeker-audio>): its sequencer, instruments, effects and
master, its tuning and its automatic balance. The files are unchanged; `VENDORED.md` in that
folder names the commit and lists them. They are licensed under either of MIT or Apache-2.0, at
your option; the license texts lie beside them (`LICENSE.md`, `LICENSE-MIT`, `LICENSE-APACHE`).

## Low Pass and noble-secp256k1

The lists of the best follow Low Pass, a game of The Seeker's community games
(<https://github.com/TheSeekerGame/community-games>, folder `lowpass/`, commit `2dc29d3`), licensed
under either of MIT or Apache-2.0, at your option:

- `src/net/schnorr.js` and `src/net/keccak.js` are its files (`src/net/schnorr.js`,
  `src/core/keccak.js`), unchanged but for a line that says where they come from.
- `src/net/nostr.js`, `src/net/wallet.js` and `src/net/chain.js` are adapted from its
  `src/net/nostr.js`, `src/net/wallet.js` and `src/chain/chain.js`; each says at its top what was
  changed. Low Pass names SeekerCraft and Soundings (the same repository) and The Seeker's
  collections (<https://github.com/TheSeekerGame/collections>) as the sources of the wallet link
  and of the reads of the chain.
- `tools/relay.mjs` is its test relay.

License texts, with the copyright notice of that repository: `community-games-MIT.txt` and
`community-games-APACHE.txt`.

`vendor/noble-secp256k1.js` is noble-secp256k1 2.1.0 by Paul Miller
(<https://github.com/paulmillr/noble-secp256k1>), the file as Low Pass ships it, unchanged,
under the MIT License. License text: `noble-secp256k1-MIT.txt`.

## The game's own code

Everything in `src/`, `tools/` and `test/`, together with `index.html` and `style.css`, is
licensed under either of MIT (`LICENSE-MIT`) or Apache-2.0 (`LICENSE-APACHE`), at your option.
The blocks, backdrops, the fog, the growths on the cave walls, signs, effects, the lettering
of the name, the icon and all sound are made in code and fall under the same terms. So do the
four pieces of the soundtrack (`src/music/tracks/`): they are the game's own work, written as
data for the synthesizer of SEEKER Audio.
