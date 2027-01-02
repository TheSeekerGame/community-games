# Community games

Games made in the universe of [The Seeker](https://github.com/TheSeekerGame/the-seeker).
Each one lives in its own folder, runs in the browser from static files, and is playable
at <https://theseeker.xyz/games/>.

| Game | | Play |
| --- | --- | --- |
| [Low Pass](lowpass/) | A slow survey flight over an endless fog forest on The Seeker's planet: scan the artifacts that rise out of the fog, keep a Codex, stay awake with coffee, and witness the moment a SEEKER NET seeker moves on chain. | [play](https://theseeker.xyz/lowpass/) |
| [The Sieve](sieve/) | Explore a foggy, endless universe in a small dark ship: gather, fell trees with a cutting beam, scan strange animals, fish, cook, and build better tools from what you find, with your SEEKER NET seekers aboard. | [play](https://theseeker.xyz/sieve/) |
| [Soundings](soundings/) | A quiet ice-fishing game on the frozen sea of The Seeker's planet, with SEEKER NET seekers at your side. | [play](https://theseeker.xyz/soundings/) |
| [Dweller](dweller/) | A dark side-scroller: stay in the shadow, avoid the light, reach the rainbow crystal. | [play](https://theseeker.xyz/dweller/) |
| [Resonance Vault](seeker-resonance-vault/) | A tactical match-three descent through six icy chambers. Thaw frost, borrow creature powers, and uncover Theorem relics. By [@QuillshiftGame](https://x.com/QuillshiftGame). | [play](https://theseeker.xyz/seeker-resonance-vault/) |
| [SEEKER - kinetic bounce](seeker-kinetic-bounce/) | A one-button arcade climb: cling to turning rocks and launch from one to the next, up an endless shaft, world after world, while the Fog of Nothing rises below. Alone, against bots, or in a battle royale of up to four. By [@eskabe_btc](https://x.com/eskabe_btc). | [play](https://theseeker.xyz/seeker-kinetic-bounce/) |

## Adding a game

Put it in its own folder with an `index.html` and keep every path relative (it is
played at `theseeker.xyz/<folder>/`). Then add it to the launcher:

1. A cover in `assets/covers/<folder>.png`: a 16:9 picture of the game itself (about
   960 x 540; pixel art at a whole multiple of its pixels, so it stays crisp).
2. A card in `index.html`, copied from one of the others: its folder, title, a line for
   the card, a longer line for the featured banner (`data-tagline`), its tags and where
   its source is. The featured banner and its selector are made from the cards, in
   their order.
3. A row in the table above.

No build step: [theseeker.xyz](https://github.com/TheSeekerGame/theseeker-xyz) takes `main` as
it is, a few minutes after every push. The old address, `theseekergame.github.io/community-games/`,
leads there and brings the players' saves along (`.github/moved/`).

## License

Code is MIT or Apache-2.0, at your option; project-owned assets are CC BY 4.0; fonts
are SIL Open Font License 1.1. See [LICENSE.md](LICENSE.md).
