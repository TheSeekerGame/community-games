# The Sieve

Explore a foggy, endless universe in a small dark ship. Land on worlds large enough to be lost in, gather
plants, fell trees with a cutting beam, scan strange animals, fish, brew potions, and build better tools from what
you find. Fight what hunts there with blades you make, shots you win and forms you learn. Drink coffee at the window on the way to the next star.

The universe is a hollow pyramid of suns laid out on a prime number spiral. It has no end: past the first
million, new suns are worked out as you fly.

It runs in the browser from static files: no build step, no server of its own, nothing to install.
Set in the universe of [The Seeker](https://github.com/TheSeekerGame/the-seeker) as a compatible
extension, not an official release.

**[Play](https://theseekergame.github.io/community-games/sieve/)**

An early version.

## Play locally

```bash
node tools/serve.mjs 8160
```

Then open http://localhost:8160. Any static server works; modules do not load from `file://`.
Needs WebGL 2 (current Chrome, Edge, Firefox or Safari). Headphones recommended.

## Controls

| On foot | |
|---|---|
| WASD, mouse | walk, look |
| E | use, pick; hold to cut or scan |
| F | scan the area |
| Space | hold to run, tap to jump; swim up |
| X, Z | drink a potion; X in water: swim down |
| Q | take out a weapon, again for the other one |
| 1 2 | the same, and put it away |
| 4 5 6 | take a form you have learnt, again to change back |
| E, F, Space | with a weapon out: hit, special attack, dash |
| K | workbench, on the ship |
| C | sit |
| Tab | hold for the compass; with E, back to the ship |
| H | get on or off the hoverbike, once you have built one |
| G, V, U | lamp; first or third person; hide the display |

| In the ship | |
|---|---|
| Mouse | steer |
| W, S | throttle up, down; it stays where you set it |
| A, D | roll in space, a banked turn near the ground |
| Space | hold to boost |
| R, X | up, down |
| C | hold to look around |
| 1 2 3 | cockpit, see-through cockpit, outside view |
| V | next view |
| E | go to the star or planet you point at. Between stars the ship stops where you can see the whole system |
| L | land, lift off |
| M | map; in space the star map |

| On the map | |
|---|---|
| Arrows | jump to the next star, planet or place that way |
| WASD | turn the view; on the ground map move over it |
| Mouse | drag to move, near a planet to turn (the right button always turns); wheel to zoom; click to choose, again to go in |
| Stars, System, Planet, Ground | the tabs at the top: straight to that map |
| Space, X, M | nearer, further, one map out |
| E | go to what is chosen |

I equipment, J worlds, Q back, Esc pause. Gamepad and touch work too.

## SEEKER NET and your wallet

The terminal aboard the ship lists SEEKER NET seekers. Up to three can come along and talk.

- **Yours**: connect a wallet (MetaMask, Rabby, any EIP-6963 wallet) and it shows the seekers that address
  holds. You can also type any address, only to look.
- **All**: the whole collection. Nobody needs to own a seeker to bring one along.

What the game can ask a wallet for is exactly one thing, in `src/crew/wallet.js`, and only when you press the
button: `eth_requestAccounts`, which shares your address. Nothing is signed. There is no transaction, approval,
permit, message to sign or network switch anywhere in the code, and `dev/wallet.test.mjs` fails if one appears.
The game never asks for a seed phrase or a private key. Your address stays in this browser, and is sent only to
the public RPCs of Robinhood Chain to read what it holds; Disconnect forgets it.

The page carries a Content Security Policy: only its own files may run, and it may connect only to those two
RPCs (`rpc.mainnet.chain.robinhood.com`, `robinhood.drpc.org`). MetaMask may show a warning on github.io
addresses in general.

## Where things are

`DESIGN.md` is the idea, `CRAFT.md` how gathering, tools and potions work, `ARCHITECTURE.md` the contracts
between the parts. `src/core` holds the number line and small tools, `src/universe` suns and worlds from their
numbers, `src/planet` ground and plants, `src/gfx` light, air and the frame, `src/craft` tools and materials,
`src/essence`, `src/life`, `src/ruins`, `src/ship`, `src/seeker`, `src/crew`, `src/space`, `src/audio`, `src/ui`
what their names say, and `src/game` the loop that joins them. `dev/` has viewers and tests
(`node dev/craft.test.mjs`), `tools/shot.mjs` takes pictures of any page in headless Chrome, `tools/check.sh`
checks every module's syntax and names, `tools/preload.mjs` refreshes the preload list in `index.html` after
files are added or removed.

## Credits and licenses

Contributors: [antoni-minkiewicz](https://github.com/antoni-minkiewicz), close-up mining, and ideas for clearer crafting.

Code: MIT OR Apache-2.0, at your option. SEEKER NET art from
[TheSeekerGame/collections](https://github.com/TheSeekerGame/collections) (MIT OR Apache-2.0); parts
of the companions, chain reader, wallet and reverb adapted from Low Pass and Soundings
([community-games](https://github.com/TheSeekerGame/community-games), MIT OR Apache-2.0). three.js: MIT. noble-secp256k1 (signatures of the guilds' messages): MIT. The drawn look is brought up to the screen after AMD FidelityFX Super Resolution 1.0: MIT.
Tektur, Chakra Petch: SIL OFL 1.1. Notices are in `licenses/`.

> Includes or adapts assets from The Seeker by The Seeker contributors, licensed CC BY 4.0:
> https://creativecommons.org/licenses/by/4.0/ . Original project:
> https://github.com/TheSeekerGame/the-seeker . Changes were made where applicable.
