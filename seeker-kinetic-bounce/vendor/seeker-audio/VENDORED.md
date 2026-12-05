# SEEKER Audio in this game

These files are taken unchanged from SEEKER Audio, the music studio of The Seeker:
<https://github.com/TheSeekerGame/seeker-audio>, commit `7f53c40f544f98ba19efa5e9b825eb529ff935cf`
(2026-10-18). They keep their places from that repository, so their imports of one another work
as they are. Code: MIT OR Apache-2.0, see `LICENSE.md`, `LICENSE-MIT` and `LICENSE-APACHE` here.

The game plays its music with them: the sequencer, the instruments, the effects and the master
(`worklet/dsp/`), the tuning and the settings of the instruments (`js/`), the effects made of Web
Audio nodes, reverb and echo (`js/audio/fx.js`, `js/audio/space.js`), the check of a song
(`js/state.js`) and the automatic balance (`js/audio/balance.js`, `js/audio/loudness.js`). Not
taken: the studio itself, its song generator, its own worklet entry (`worklet/processor.js`; the
game has its own in `src/music/processor.js`) and the sound sources of the instrument `cloud`.

Nothing here is edited. `test/vendor.test.mjs` compares every file with the id git gives it in
that commit (`git hash-object`). To move to a newer SEEKER Audio: copy the files again, replace the
commit above and the ids below, and listen to every piece.

| File | Git blob |
| --- | --- |
| `LICENSE-APACHE` | `d645695673349e3947e8e5ae42332d0ac3164cd7` |
| `LICENSE-MIT` | `6076154a02e1e91f5ae615cf49284d029857e565` |
| `LICENSE.md` | `0f088eef9bfc84469625b467184eee750ff475d4` |
| `js/audio/balance.js` | `3060968777567b5fa64a8ad3ee603dbc18072e20` |
| `js/audio/fx.js` | `fbc182f8fe6335d38f5d75104420cda38f6e7557` |
| `js/audio/loudness.js` | `0c13b794aa17669632037a6924ae807f80bb7148` |
| `js/audio/space.js` | `2b0657cc9b00afd85bc24ae95a8b54039d5b7164` |
| `js/instruments.js` | `5eba51422fe70b6de4e646f9928ff32cae5df440` |
| `js/moods.js` | `060368077a637990fc3beec7b134a7a3fbb131da` |
| `js/state.js` | `27c63b81b5cc1ac3a99f8c847329181966745e75` |
| `js/tuning.js` | `14663dc3bce11c4a72bc99dfca55fd4920bd7f19` |
| `worklet/dsp/core.js` | `add8e9ee3a3ac68745b86d6795a0abc3d3e2e285` |
| `worklet/dsp/effects.js` | `6f933c3ab1f00423eee8176f6d36c92952ac7362` |
| `worklet/dsp/engines/bass.js` | `1178f52ce100e3057029227aa53dbeed4fe54b5b` |
| `worklet/dsp/engines/bells.js` | `c96ad941ddf9175d926f2dbdb5e8fc1485a78796` |
| `worklet/dsp/engines/choir.js` | `d11336c12a334d4dc46c1cebdf42f9e75c22ec30` |
| `worklet/dsp/engines/cloud.js` | `5857bb92682672e43599b2f780566c5480fa9e64` |
| `worklet/dsp/engines/drums.js` | `c8d6d4316b3d6612a5be1a0f511a00fc8ef1201a` |
| `worklet/dsp/engines/index.js` | `d83508cc7dc128292d990539e066025188264ccf` |
| `worklet/dsp/engines/keys.js` | `f9a808a92c6c0556e108cc6870af4c3bcc86771d` |
| `worklet/dsp/engines/organ.js` | `98a23d2139abd88460e8ffe5a5624c04cf7869ce` |
| `worklet/dsp/engines/pad.js` | `43d144ce6481170f9d69e1c8e5af80a7f34a45c5` |
| `worklet/dsp/engines/strings.js` | `2513db6ade9ce46e159ae49ec183cca8cabee9d9` |
| `worklet/dsp/engines/wind.js` | `c9b233455d22a99eb4f276ee9c736087fb04fff5` |
| `worklet/dsp/poly.js` | `bf72b03119cdfeba3ef4c154aab92685e182a26a` |
| `worklet/dsp/song.js` | `9cd5caf05d9875e7ef8e736566649bdb2a5ecd9a` |
