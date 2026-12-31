# Principles: why generated worlds feel good

This is theory, not method. Read it before the technique files.

How sure each one is:
- **Study**: people were tested. Read the limits.
- **Practice**: experienced makers say so. Useful, not proven.
- **Opinion**: a good argument, untested.

Almost none of the studies were done in games. No principle here is a law.

---

## 1. Different is not the same as noticeably different
**Idea.** Ten thousand bowls of oatmeal are all unique, and nobody cares. Kate Compton separates two goals. *Differentiation*: things next to each other do not look identical. *Uniqueness*: a thing has a character one remembers. Not everything needs the second.
**Sure?** Practice. [Compton, "So you want to build a generator"](https://galaxykate0.tumblr.com/post/139774965871/so-you-want-to-build-a-generator).
**Here.** Two Tallies need only be differentiated. Tally against Quarry must be unique. That matters most for the four Counted types, which are half of all planets.
**Test.** Show someone eight planets for five seconds each. An hour later, ask which they remember and how they would name them.

## 2. Small rules make small worlds
**Idea.** Rabii and Cook link three things: how much a generator "knows", how many outputs it has, and how intricate its most complex output can be. More seeds from the same rules do not add richness. More knowledge in the rules does.
**Sure?** A mathematical proof about generators. That it matches what players feel is their argument, not a test. [Why Oatmeal is Cheap](https://ar5iv.labs.arxiv.org/html/2305.02131).
**Here.** A new number range for Husk's plates buys little. A new rule, such as "one plate has sunk and holds a lake of mist", buys much.
**Test.** For each feature ask: is this a new rule or a new range?

## 3. Look at the whole range, not at one lucky seed
**Idea.** *Expressive range* means the style and variety of everything a generator makes. Measure two qualities for hundreds of outputs and plot them. Peaks show what it repeats. Holes show what it never makes.
**Sure?** Method shown on one 2D platform-level generator. [Smith and Whitehead, 2010](https://www.pcgworkshop.com/archive/smith2010analyzing.pdf). It shows variety, not quality.
**Here.** Plot "how rough" against "how far one can see" for 200 seeds of each type. If Powder and Stillwood cover the same area, one of them must change.
**Test.** Can be automated. See the checklist.

## 4. The order of meeting things matters
**Idea.** What a player has already seen haunts what they see next. A generator feels poorer once its trick is known.
**Sure?** Opinion, short paper. [Kreminski, "Generator's Haunted"](https://www.pcgworkshop.com/archive/kreminski2023generator.pdf).
**Here (own idea).** Do not let the first three planets near home be the same type. Check it over the real map, not only over odds.
**Test.** Simulate 1000 journeys of ten jumps. Count how often one type comes three times in a row.

## 5. Visible cause
**Idea.** A place is believable when one can read what made it: this groove points downwind, this shore is where the sea once stood. Dwarf Fortress works this way. It makes height, rain, temperature and drainage first, and biomes arise from them.
**Sure?** Practice for the method. [Interview on making Dwarf Fortress](https://gamedeveloper.com/design/interview-the-making-of-dwarf-fortress). That players *feel* the cause is **(own idea)**.
**Here.** Leeward does this well: one wind shapes hills, stones and sound. Geode does not yet: nothing says why one dome in three stands open.
**Test.** Show a picture and ask "what made this?" A cause should come back within ten seconds, even a wrong one.

## 6. Traits that go together
**Idea.** If colour, shape, sound and weather are each rolled alone, every mixture appears and none means anything. If one hidden fact drives them all, the player can learn to predict. Minecraft shares the same noise values between terrain and biomes for this reason: they fit each other.
**Sure?** Practice. [Minecraft world generation](https://minecraft.wiki/w/World_generation).
**Here.** Give each planet three facts first: age, wind, and what once flowed. Old means worn craters, thick dust and a low hum. Young means sharp rims and bare rock.
**Test.** Hide the picture and play only the sound. Can one guess the type?

## 7. Few systems that meet beat many that do not
**Idea.** Breath of the Wild has simple rules between elements and materials, and they combine. Sylvester adds the other half: what never reaches the player's understanding is wasted, however clever.
**Sure?** Practice. [On the chemistry rules of Breath of the Wild](https://www.thumbsticks.com/gdc-17-breath-of-the-wild-science-lies), [Sylvester, "The Simulation Dream"](https://gamedeveloper.com/design/the-simulation-dream).
**Here.** Wind should move dust, turn singing stones on, carry the storm and push the glider. That is one system met four times.
**Test.** Draw systems as dots and join those that change each other. A dot with no line is decoration. Say so and keep it cheap.

## 8. Clear enough to read, rich enough to explore
**Idea.** Stephen and Rachel Kaplan proposed four qualities of places people like: *coherence* (it hangs together), *complexity* (enough in it), *legibility* (I could find my way), *mystery* (there is more if I go on).
**Sure?** Weak as a law. A 2004 review found the results did not repeat reliably, as told by [Van der Jagt and others](https://eprints.whiterose.ac.uk/99427/3/Van%20der%20Jagt_2014%29LUP%20Manuscript_final%20draft%20before%20publication.pdf). In one forest study, [legibility and coherence helped and mystery went with *lower* liking](https://api.openalex.org/works/doi:10.1177/0013916504264138) (abstract only). Dark woods can be mysterious and unpleasant.
**Here.** Use the four words as questions, not as scores. The fog floor of Lowtide has mystery. Without legibility, meaning table tops one can steer by, it will only annoy.
**Test.** Put a tester down, let them walk two minutes, turn them round. Can they point back to the ship?

## 9. Somewhere to see from, somewhere to hide
**Idea.** Jay Appleton, 1975: we like places with *prospect* (a wide view) and *refuge* (a sheltered spot). See without being seen. [Appleton](https://en.wikipedia.org/wiki/Jay_Appleton).
**Sure?** Mixed. A 2016 review found support for prospect, and for both in nature studies, but also evidence against. [Dosen and Ostwald](https://api.openalex.org/works/doi:10.1186/s40410-016-0033-1) (abstract only).
**Here.** The mouth of a cave above a plain has both. Storm planets need it most: a lee side, an overhang, a hollow trunk in Stillwood. Then shelter is a place and not a number.
**Test.** From 200 random points, is there a spot with a roof or a wall within 400 m, and a wide view within 600 m?

## 10. Five things that make a mental map
**Idea.** Kevin Lynch asked people to describe their cities. Five things kept coming back: *paths, edges, districts, nodes, landmarks*. [The Image of the City](https://en.wikipedia.org/wiki/The_Image_of_the_City).
**Sure?** Study of three American cities, about 1960. Moving it to alien ground is **(own idea)**.
**Here.** Biomes are districts, their borders are edges, dry rivers and herd trails are paths, great places are landmarks. Nodes are what we lack most: a place where paths meet. Blackwell's pool with bones and tracks could be one.
**Test.** After ten minutes let the tester draw a map. Count which of the five appear.

## 11. Large, medium, small, and room to rest
**Idea.** Modellers build in three sizes. Large shapes make the outline, medium ones give character, small ones give life. Leave quiet areas between the busy ones.
**Sure?** Practice. [Yang, on primary, secondary and tertiary shapes](https://steveyang.readthedocs.io/Modeling/123/).
**Here.** The usual fault of noise is equal detail at every size, everywhere. Keep about two thirds of a view quiet **(own number)**. Dustsea does this: level dust, then a black mountain.
**Test.** Shrink the picture to 64 pixels and turn it grey. Does the outline still say which type it is?

## 12. Not too simple, not too wild
**Idea.** People often prefer middling complexity.
**Sure?** Study, with real limits. Abstract shapes: [a "Goldilocks" effect](https://perception.jhu.edu/files/PDFs/22_SkeletalAesthetics/SunFirestone_InPress_SkeletalAesthetics_Perception.pdf). Fractals: 443 people, liking peaked around dimension 1.2 and fell as patterns got busier, with clear differences between people. [Street and others, 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4877522). Flat black-and-white pictures, not worlds.
**Here.** Do not tune ground to a magic number. Use it as a warning light: a skyline far busier than all others is probably noise.
**Test.** Can be automated as a comparison between types, not as a pass mark.

## 13. A pattern, then one break
**Idea.** Schmidhuber argues that interest lies in what we are just learning to predict. Fully regular is dull. Fully random is dull too, because nothing can be learned. A clear pattern with one exception sits between.
**Sure?** Opinion with a formal model. [Driven by Compression Progress](https://arxiv.org/abs/0812.4360). "Pattern plus one break" is our short form, not his.
**Here.** Tally is the model case: endless ruled lines, one groove out of step, something lying there. Every type should have its own version.
**Test.** Finish this sentence for each type: "Everywhere it is ..., except at ..."

## 14. Leave gaps
**Idea.** People find meaning in loose signs. This is *apophenia*. Caves of Qud uses it on purpose: it picks an event first, then finds a reason in the ruler's life, and scatters the pieces. Harvey Smith asks for pull instead of push: let players put it together.
**Sure?** Practice. [Grinblat and Bucklew on Qud](https://pcgworkshop.com/archive/grinblat2017subverting.pdf), [Smith on environmental storytelling](https://niemanstoryboard.org/2011/01/14/harvey-smith-on-environmental-storytelling-and-embedding-narrative/), [Sylvester](https://gamedeveloper.com/design/the-simulation-dream).
**Here.** In the Emptied Rooms: footprints that go in, and none that come out. No text explains it.
**Test.** Ask two testers what happened. Two different good stories is a pass. "Nothing" is a fail.

## 15. Things that pull
**Idea.** Disney's parks use a "weenie": a tall thing in the distance that makes you walk. Breath of the Wild refines it. Triangular hills hide and slowly reveal, and each view offers a next place.
**Sure?** Practice. [On weenies](https://gamedeveloper.com/design/what-mario-learned-from-mickey-mouse---part-3-decision-making-and-weenies), [translated notes on Breath of the Wild's terrain](https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399).
**Here.** The ground curves away fast. At the planned radius of 39 km a standing person sees about 360 m of level ground, and about 2.8 km from a 100 m hill. A 60 m relic is seen from about 2.5 km. Tall and thin beats wide and low.
**Test.** Can be automated: from 200 points, how often is at least one tall thing above the skyline?

## 16. Tension and rest
**Idea.** A journey needs quiet so that the loud part is loud. Shadow of the Colossus has 16 fights, cut down from 48, and mostly wind and water between them. Journey was built around an emotional arc with a mountain always ahead. People judge a past experience mostly by its strongest moment and its end, and length hardly matters.
**Sure?** Practice for games: [Shadow of the Colossus](https://en.wikipedia.org/wiki/Shadow_of_the_Colossus), [Journey](https://en.wikipedia.org/wiki/Journey_(2012_video_game)). Study for the peak and the end: [174 effect sizes](https://ideas.repec.org/a/eee/jobhdp/v170y2022ics0749597822000334.html) (abstract only). Those are not about games.
**Here.** Each planet visit should have one peak and a good leaving. Give take-off a last look back. Keep barren planets empty and do not fill them with small pickups.
**Test.** Write down heartbeat moments over 20 minutes. More than one a minute is noise. None is boredom.

## 17. Awe wears off
**Idea.** Familiar scenes give less awe. In a small VR test, people felt less for a forest they knew than for a canyon they did not.
**Sure?** One study of 40 students. [PMC9992215](https://pmc.ncbi.nlm.nih.gov/articles/PMC9992215/).
**Here.** Supports making living planets rare. It also warns against using the biggest effect on every type.
**Test.** Is there any effect a player meets on more than a third of all planets that was meant to be special?

## 18. Hand-made anchors in made ground
**Idea.** Spelunky draws its rooms by hand and lets chance fill in parts, so every room is sound and none is quite the same.
**Sure?** Practice. [How Spelunky builds levels](https://tinysubversions.com/spelunkyGen2/).
**Here.** Make 8 to 12 room plans for the White Mines by hand, with chance for props and light. A few authored places beat a thousand rolled ones.
**Test.** Can a tester tell which parts were made by hand? They should not.

## 19. Never exactly the same twice
**Idea.** Play one footstep file again and again and it drives people mad. Shift its pitch by about 5% each time and the same file sounds natural. A tiny change hides a repeat, because we notice *exact* copies much faster than near ones. It is among the cheapest polish there is.
**Sure?** Practice: a common trick in small games, no study read.
**Here, sound.** Built in: `shot()` in `src/audio/rack.js` shifts every single sound by up to 5%. Sounds tuned to the score are left out, or they would be out of tune.
**Here, ground.** Whatever repeats gets the same nudge: size by 5 to 10%, a free turn, a lean of 1 to 3 degrees, a shade lighter or darker. Stones, trunks, ribs, niches, crystals, terrace steps, groove depth. The nudge comes from the place's own number, never from `Math.random()`, or two workers would disagree.
**Where not.** Where sameness *is* the idea. Tally's spacing and the niches of the Emptied Rooms were counted by something, so their spacing stays exact and only wear, dust and depth differ. That makes principle 13 stronger.
**It is no cure for oatmeal.** It hides copies. It does not make a place worth remembering; that takes principles 1, 2 and 13.
**Test.** Put ten of one thing side by side in a picture. Can one point at two that are the same?

---

# The checklist
One page. For each new planet type, cave family and biome. **A** can be automated, **E** needs an eye.

**Before building**
- [ ] E: "Everywhere it is ..., except at ..." is one sentence with no "and". (13)
- [ ] E: One cause, in plain words, explains shape, colour and sound. (5, 6)
- [ ] E: It adds a rule, not only a range. (2)
- [ ] E: It says where the shelter is, where the view is, and what one steers by. (8, 9, 15)
- [ ] E: It names one gap that is never explained. (14)

**What repeats**
- [ ] E: Ten of the same thing in one picture: no two are exact copies, unless sameness is the idea. (19)
- [ ] E: The same sound ten times in a row does not grate. (19)

**On 100 seeds**
- [ ] A: *Seed sheet.* The same camera on every seed, 64 pixels, grey. People looking at it must find both kinship and variety. (1, 11)
- [ ] A: *Outlines.* Take the skyline as a row of heights. The average difference to every other type is larger than the difference within the type. (1, 11)
- [ ] A: *Range plot.* Roughness against sight distance. No other type covers more than half of the same area. (3)
- [ ] A: *Detail.* Skyline busyness lies within the range of the finished types, or there is a reason. (12)

**On 200 points per planet**
- [ ] A: Something tall stands above the skyline from 7 of 10 points. (15)
- [ ] A: Shelter within 400 m from 8 of 10 points on storm planets. (9)
- [ ] A: The break in the pattern is met within a 10 minute walk or 2 minute flight. (13)
- [ ] A: A second region or biome is within 1.2 km from 7 of 10 points. (10)

**On whole journeys**
- [ ] A: In 1000 made-up journeys of ten jumps, the same type comes three times in a row in under 5%. (4)

**In play**
- [ ] E: After ten minutes a tester can draw a rough map and point to the ship. (8, 10)
- [ ] E: An hour later they can name the place in their own words. (1)
- [ ] E: Sound alone tells the type. (6)
- [ ] E: There was one peak and some quiet. (16)

**Always**
- [ ] A: The same height in every worker, no change to shipped worlds, within time, draw calls and triangles.

The numbers are starting points **(own)**. Measure the finished types first, then set them.
