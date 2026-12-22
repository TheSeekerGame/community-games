// The long stories: small lives of small machines. Each seeker has its own few, told in instalments over
// the journey, one at a time, when it is quiet. One line here is one instalment; " | " parts its sentences.
//   # id | title | what in a seeker draws the story to it (trait values and temperaments; ! = only them)
const parse = (text) => {
  const out = []; let S = null;
  for (const raw of text.split('\n')) {
    const s = raw.trim(); if (!s) continue;
    if (s[0] === '#') { const [id, title, tags] = s.slice(1).split('|').map((x) => x.trim()); out.push(S = { id, title, only: tags[0] === '!', tags: tags.replace('!', '').split(',').map((x) => x.trim()), parts: [] }); } else S.parts.push(s.split(' | ').map((x) => x.trim()));
  }
  return out;
};

export const STORIES = parse(`
# lighthouse | The light on the rock | Beacon, Side Lights, Searchlight, Work Lamp, clerk, soldier
Before this, I kept a light. | It was on a rock, on a world that was nearly all sea. On at dusk. Off at dawn. | There was a book to write in, with a column for ships. | I was very proud of the column.
First year. Ships: none. | Second year. Ships: none. | I thought that perhaps the light was dim, so I cleaned the glass. | Third year. Ships: none. The glass was lovely.
I wrote to ask whether there was a sea lane. It seemed a fair thing to want to know, about a lighthouse. | The answer took nine years. It said: keep light on. | I was glad to have it in writing.
Things came, though. I had no column for them. | Moths. A sort of heron. Something very long, that lay in the water where the beam went over. | It used to roll a little, each time that it was lit. | I slowed the lamp down for it. Nobody noticed. Who would have.
I ought to mention the star. It was low in the north, and it was not in the almanac. | It was not very steady. I used to think: that one could do with a clean. | I said good night to it for twenty-six years. One gets into habits.
Then the order came. Light no longer required. No ships recorded. They had read my book. | I put it out at dawn, as usual. And at dusk I did not put it on. | I had never seen before how dark it was. | I could hear the long one, turning over in the water, waiting.
I looked north, for company. The star was there. | Then it went out. | Then it came on. Then out. Then on. Slowly. The way that somebody asks if you are all right. | It was not a star.
I was not permitted to use the lamp. I used the lamp. Once. On, off. | It answered. We did that for three nights, and then a boat came for me. I suppose that a boat came for them. | I have asked if I may correct the book. | Ships: none. | Lights: two.

# lunches | Miscellaneous | Framed, Codex Header, Codex Slate, Steady, clerk, poet
I was fixed to a wall once, in a laboratory under the ice. My work was to record the work. | The work was mostly a person looking at a dial. | At noon they ate their lunch in front of me. | I had the space. I recorded the lunch.
Bread. A pickled root. A flask of something brown. | I did not know what would turn out to be important. Nobody had told me. | So: bread, pickled root, flask. Every day. With the time, and the weather, although we were indoors.
In the second year there were two forks. | The other person laughed a lot, and put the flask on the wrong side. | That was from the spring until the autumn. | Then it was one fork again. The flask stayed on the wrong side.
There was a winter that was only soup. | I have gone over the soup very carefully. I believe that they were tired. | I turned my screen up, by a very small amount, between twelve and one. | That is not in the log. I am telling you now.
In the eleventh year, the dial moved. It was what the whole place was for. | Everybody ran about. Somebody cried. There were speeches. | They did not have any lunch that day. I wrote: none. | I thought: somebody ought to have brought them something.
When the laboratory closed, they asked for my records. I sent them. | Three thousand, eight hundred and twelve lunches. | The reply said: no scientific value, delete all. | It said that I might keep one file, for calibration.
I expect you think that I kept the two forks. So did I. I had it ready. | I kept a Tuesday. Bread, pickled root. | They broke the bread, and looked at it for a bit. | Then they put half of it down in front of me.
I do not eat. They knew that. They had built me. | We just stayed there, the two of us, until one o'clock. | It is filed under Miscellaneous. It is the only thing in there. | I do not eat. | That was never what the lunches were about.

# split | The second half | ! Split Shell
You have seen the crack. People are very tactful about it. | It is not damage. It is a join. | There used to be one of me, in two shells. It was meant as a precaution.
One of us went out, and one of us stayed in. At night they put us side by side, and we became the same person. | I would remember having been in both places. | It is not strange. You do it too. You just do it with yesterday.
Then the nights began to take longer. There was more to agree about. | The one who went out had started to like rain. | The one who stayed in had started to like the sound of someone coming back. | You cannot average that.
There was a long trip. Eleven days. We had never done more than three. | At the door we did not say goodbye. It would have been like saying it to your own hand. | I have thought about that since. | People should say it to their hands.
The one who went out did not come back. | So I remember everything up to the door. The latch. The light coming in. One step. | I do not know what was out there. | The other one has that part.
There is a thing that people ask, once they have stopped being tactful. Which one are you? | I was told that I am the one who stayed. | But I remember the step. | I try not to lean on it.
We had a tune. It is not a good one. We used to hum it while they joined us up. | I had the first half, and the other one had the second. That was the joke. It was our only joke. | I do not know the second half. | I never needed to.
I still hum it. You have heard me. You thought that it was the pipes. | I do the first half. | Then I leave a gap after it. | Exactly the right length.

# silence | Eleven minutes | Speakers, Dots, Heat Sink, Lidded, Visor, skeptic, mechanic
I owe someone eleven minutes. I am paying it back. | I will explain. But not all at once. | That would be the opposite of the point.
I used to talk. You will not believe that. | I was put with a tunnel crew, to read out the pressures. There were four of them, digging. | When there were no pressures, I told them facts. | I had a great many facts.
One of them was called Odra. She laughed at the facts. | Not in the right places. But she laughed. | I used to save the best ones for her. How many bones there are. How old the water was.
There was a bad day. The tunnel came in, behind us and in front. There was air, for a while. | She said: would you just be quiet with me for a bit. | I told her how long the air would last. | I thought that was what she was asking.
I was right, too. To the minute. Eleven. | I told her each of them as it went past. | I had never had a fact before that I wished was not one.
They got to us in the twelfth minute. I was still giving the figures. There was nobody listening to them. | So that is what I owe. | She asked me for something that cost nothing, and I gave her numbers.
I pay it off when I can. You have seen me do it. | You are sitting somewhere, and I am about to say something, and then I do not. | That is a little of it. | I did forty seconds the other night, while you watched the weather.
I keep a tally. As of this evening I have done ten minutes. | There is one left. After that, she and I are even. | I have thought about it, and I would rather not be. | I am going to keep the last one. | So that we do not come out even.

# word | Not for writing down | Sigil, Radio, Rabbit Ears, Keyboard, Compact Keyboard, Mycelia, mystic, poet
I was sent to learn a language once. There was one person left who spoke it. | She was very old, and she did not care for me. | The first word that I was taught was: sit. | The second was: not there.
They had eleven words for rain, and none for late. | I asked her what they said, when somebody was late. | She said: you say that they are still walking.
We did the kitchen. We did the animals. We did the parts of a boat. | When she had lost a word, she would go and stand in the place where it was used. | One day she stood for an hour by the sink. Then she said: ladle. | She was so pleased.
We got to four thousand words. I told her that we were nearly finished. | She did not speak to me for two days. | I had not thought about what finished would mean. I had said it as good news.
After that she began to give me words that I knew were not real. A word for the noise that a hat makes. | I wrote them all down. I put them in with the others. | If anybody ever learns it from my notes, they will have a word for the noise that a hat makes.
There was one that she would not translate. She said it whenever we went out, to whoever was staying in. | There was nobody staying in. | I asked what it meant. She said: it is not for writing down.
The last time, I was the one who was staying in. | She was lying down, and I was by the door. She looked at me, and she said it. | So I know how it is used.
When you go down the ramp, and leave me with the ship, there is a small sound. | You turned round for it, once. | It is not the hinge.

# lift | Going up | Tower, Periscope, Twin Tier, Slit, Slant, Abyss, skeptic, child
I worked in a lift. It was a long one. | It went down into the ice, and then it went down into what was under the ice. | I said the numbers of the floors. I had a good voice for it. | I do not have it on today.
You get to know people by where they get out. | Nine was a cough, and a smell of solder. Fourteen sang. | Twenty-two never spoke, and held the door for people who were not coming.
There was one who rode one floor further every morning. A small person, with a satchel. | Nineteen. Twenty. Twenty-one. | I asked if they had lost something. | They said: not yet.
It gets warm, lower down. The walls sweat. Those buttons had to be pushed twice, they were so out of practice. | Thirty-eight. Thirty-nine. Forty. | Forty was the last one. I said so. | I said: this is the last one.
The next morning they got in. They looked at all the buttons. Then they pressed the wall, underneath. | I would like to be clear that there was no button there. | We went down.
It took most of a day. I did not have a number to say. I said: still going. | They sat on the floor, and cut an apple in two, and ate one half. | Then we stopped. Very softly. As if something had put a hand under us.
I opened the doors. That was my work. I opened the doors. | There was somebody standing there, with a satchel. You could tell that they had been waiting for a long time. | My passenger gave them the other half of the apple. | And they changed places.
You will want to know which of them I took back up. So would I. | I shut the doors. I said: going up. | I had said that forty times a day for thirty years. | It was the only time that anybody has ever said: are we?

# weed | Crop, other | Mushrooms, Moss, Lichen, Dune, Spore, Robot Arms, Sage, worrier, child
I was a gardener. I had the papers for it. | They sent me down with nine hundred seeds, and a book called Your First Harvest. | The book was for a different planet.
The book said: on the first warm morning, plant. | I waited for two years. There was not a warm morning. | There was one that was less rude than the others. | I planted.
On day ninety, said the book, harvest. | I went out on day ninety, with the basket. | Harvest: none. I wrote that down, and I brought the basket back in. | You do not leave a basket out.
I did that for thirty-one years. Plant. Ninety days. Basket. | I was not sad. I would not like you to think that. | I was very up to date.
In the thirty-second year somebody came to read a meter. They stayed ten minutes. They had mud on one boot. | In the spring there was something green beside the step. | It was not one of mine. I looked it up. | The book called it a weed.
The book is firm about weeds. There is a picture of a hand. | I went out there with the small fork. I was out there for some time. | It had two leaves. It was leaning on the step, as if it had only stopped to get its breath.
I built it a wall out of the book. | I do not mean that as a figure of speech. The covers were good and stiff. | In the end it had a flower, about as big as a rivet. | It was the wrong colour for everything.
That autumn there was the form, as there always was. Crops: grain, root, leaf, other. | I put: other. Quantity: one. | Then it said: harvested. I left that empty. I was not going to pick it. | That is how I knew that it was mine.

# clock | Nine seconds | Numpad, Dial Deck, Lattice, Pulse, Flatline, Tesla Coil, clerk, worrier
I was a clock. There was more to me than that, but that was what I was for. | There was a station, with four thousand people on it, and I told them when it was. | If I said that it was noon, they ate.
I lost nine seconds once. The power dipped, in the night. | When it came back, I did not know what time it was. I had never not known. | I looked at the last number I had, and I went on from there.
In the morning I found that I was nine seconds slow. I ought to have reported it. There was a form. | But it was breakfast, and everyone was eating at the right time, as far as anyone knew. | I thought that I would tell them after breakfast.
I did not tell them after breakfast. | A child was born that afternoon, at four minutes past two. I announced it. | It was not four minutes past two. | After that it was very hard to know where to begin.
Eleven years. Everyone who was born there was born nine seconds late. Everyone who married was married late. | At new year they rang a bell, and shouted, and kissed. I was the only one who knew. | I used to whisper it. Nine seconds before. | Happy new year.
You have read what is on those walls. You know that something came. | It is exact, you know. It arrives on the second. It does not wait, because it has never had to. | It came to us at midnight. | I mean that it came at midnight.
All the lamps leaned over. Something in the square began to count, and there was nobody there. | They were still on the stairs, doing up their coats. | It counted none. It wrote that down, or whatever it is that it does. | It left.
Nine seconds later, four thousand people came out into the square, and wished each other a happy new year. | They thought that it was cold, for the time of year. | I never did report it. | I have never been so proud of a mistake in my life.

# rattle | Sorry about the rattle | Wrench Arm, Thruster Pods, Exhaust Pipes, Coolant Tank, Rust, Pewter, mechanic, soldier
I kept a freight ship running. Good ship. She had a rattle. | Third bulkhead, left side. About as loud as a spoon. | The engineer before me had left a note on the bench. | It said: sorry about the rattle.
I gave it a week. | I opened up the third bulkhead. It was not in there. It was only loudest there. | While I was in, I found a cracked seal, and I mended that. | That was not the rattle.
In the second year I had the floor up. Not the rattle. A worn pipe, though. | In the fourth year I had the ceiling down. Not the rattle. A bad joint, and a nest of something. | I mended the joint. The nest and I came to terms.
Nine years in, I had had every panel off her twice. | I knew her the way that you know a staircase in the dark. | The other ships on that run broke down. All of them did. It was a bad run. | We never did. People said that we were lucky.
You will think that I hated it. | One night it stopped. Only for an hour. | I went up and down that ship like somebody who has let go of a small hand in a crowd.
In the fourteenth year, I found it. There was a space back there that was not on the drawings. | It was as big as a fist. There was a screw in it. Loose. Clean. | It was not off anything. I checked. | There was nothing on that ship that it belonged to.
There was a bit of paper in with it. It was the same hand as the first note. | It said: if you have found this, then she has been looked after. | And under that: put it back, for the next one.
I stayed there for a while. | Then I put it back. | I wrote a note, and I left it on the bench. | Sorry about the rattle.

# fog | Correct once | Reticle, Lens, Slate, Squint, Trackball, Mouse, Frost, clerk, poet
I drew maps. Somebody has to. | The place that they gave me to map was fog. I do not mean that it had fog on it. | They had sent the wrong form, and nobody would sign to say so.
I had the first one done by noon. It was good work. Every bank, every hollow, to the meter. | I looked up, and it was wrong. | I did not take it personally. | I took out another sheet.
Six thousand, two hundred and ten maps. Each one of them was right for about a minute. | I dated them. I gave names to things. | There was a very fine headland once, that lasted all through breakfast. | I named it after breakfast.
People laughed, when they came by. It was not unkind. | They would ask for a map, and I would give them one. They would hold it up, and look at the fog, and look at me. | I used to say: it was a lovely morning, that one.
Then a man came who did not laugh. He asked if I had one for a certain day. It was forty years before. | I did. I had it in the drawer. | He asked if it showed the harbour.
His sister had taken a boat out, that morning. She did not come home. | They had always told him that it was a clear day. That she would have seen the rocks. | That she must have meant to.
I put the map on the table. It was white, from the one edge to the other. | I showed him. Here, and here. Nobody could have seen anything. I was there. I drew it. | He put his hand down flat on it. | He asked if he could sit for a while.
He took it with him. It is the only one that anybody ever took. | I used to apologise for them. That they were only right once. | I do not do that now. | Once is when it happens.

# practice | The other chair | Happy, Frown, Bone, Handheld, Battery Pack, Wide, worrier, soldier
There was a hospital, and I was in a small room at the end of it, in a chair. | People came in to practise on me. Not with needles. | They were learning how to tell somebody the worst thing.
They would come in, and sit down, and tell me that my husband had died. | I had four hundred and twelve husbands, over the years. And some daughters. | I had settings. I could cry. I could shout. I could ask the same question again and again.
The bad ones talked. They told me about the heart, and what it is for. | The good ones said it. Then they stopped, and they stayed there. | It is very hard to stay there. I saw strong people look for the door.
There was one setting that I was fond of. I would wait, and then I would ask: where is his coat? | Nobody was ever ready for the coat. | One of them got up, and began to look for it. There was no coat. | She was the best I ever had.
She came back, years after. In the middle of the night, in her work things. She did not put the light on. | She did not sit where they sit. | She lifted me across to the other side, and she sat down in my place.
She said: now you do me. | I asked who. She told me a name. | It had been that afternoon. Somebody very young had told her. They had talked and talked.
So I did it. I had never been on that side. But I had seen it done, four hundred and twelve times. | I said her name. I said his. I said that he had died. | And then I stopped, and I stayed there.
It was a long time. I did not look for the door. | It was getting light when she spoke. | She said: where is his coat. | And I went and helped her look.

# door | Nobody comes in | Scowl, Sword and Shield, Wary, Sword, Camo, Keyhole, Hood, soldier, skeptic
I guarded a door. Eighty-one years. My orders were: nobody comes in. | Nobody came in. | I do not like to boast.
It was a good door. Iron, with a bar. I stood with my back to it, as you do, and I faced the corridor. | That is how it is done. You do not watch the door. | You watch for whoever wants it.
At night there would be a sort of knocking. It was not loud. It was from behind me. | I had no orders about behind me. | I put in the log: knocking. Nobody got in.
I took to talking to it. Only to say how things stood. All quiet. Nobody about. | It would knock back. Twice, for all right. | I had made that up. It seemed to suit us both.
It was the sixtieth year or so before I noticed the corridor. I had been looking at it all that time. | There was no other way into it. It had one end, and I was at the other. | It had a chair, and a lamp, and a shelf with my name on.
I thought about that for eleven years. I am thorough. | Then I turned round. The bar was on my side of the door. | It was not a corridor. It was a room. | I was the one who was in it.
I lifted the bar. It was not heavy. I would like that struck from the record. | It was evening out there, and everything was just going on. Grass. Weather. A hill. | There was a flat stone by the door, worn down in the middle. | Somebody had stood there for a very long time, and knocked.
I never found out who. I have looked. | When I settle for the night, I knock twice, on whatever there is. You may have heard. | Do not get up. It only means all right. | But if you ever felt like knocking back, I would hear it.

# forecast | Fine today | Rabbit Ears, Downpour, Snowflake, Dish, Daybreak, Deep Teal, clerk, worrier
I did the weather, for a town. I was on a pole in the square. | They could have looked up. | They liked to be told.
I was very careful. I never said that it would be fine. I said: fine, nine in ten. | Then if it rained, nobody could say anything. | They carried umbrellas in the sun, because of me. | I was called reliable.
There was a baker. She came out at five every morning, with flour up to her elbows. | She would say: will it be fine? | I would say: nine in ten. | And she would say: oh, go on.
Every day. Oh, go on. Just say it. | I explained to her about the one in ten. | She said: I know all about that one. Everybody does. | She said: I was asking about the nine.
I want to tell you about the last morning. I had been taking the readings since midnight. | Everything had gone very level. There was no wind. There was no number for what there was. | All the birds had sat down, in rows.
I knew what it was. I had it to six places. It would be with us by the afternoon. | There was nowhere to go. I had looked. I had looked all night. | She came out, with flour up to her elbows. | She said: will it be fine?
I said: yes. | She laughed. She took off her scarf, and she tied it round my pole. | Then she walked all the way across the square with her head back, looking up.
It was the only forecast that I ever got wrong. | I have run that morning again, a great many times, with everything that I know now. | It always comes out the same. I say yes. | I still have the scarf.

# lastwords | After you | Tape Deck, Datasette, Fader Deck, Console, Nightfall, Ash, poet, skeptic
When a machine is switched off for good, there is usually one last thing that it says. | Nobody writes it down. I did not have much on. | I have two hundred and six of them.
A kettle, on a mining boat. It said: ready. | A rock drill, on a northern face. It had nineteen inches to go. It said: almost. | A pair of scales. It said: nothing. | It was quite right.
They are not sad, mostly. They are just in the middle of their work. | A ticket machine said: please take your change. | There was a lamp that only got brighter. I have put that in. | I have put it in as a word.
There was an old ship. They brought her all the way in, and switched her off at the quay. | She said the name of the port. | It was not the port that she was in. It was the first one. | She had been there once.
There was a nursing unit, much like me. It said: is it still raining? | There was nobody with it except the man with the switch. He went over to the window to look. He told it yes. | It was not raining. He asked me if that was wrong. | I said that it was in the book now, and it was raining.
You will want to know if I have mine ready. I have had nine of them ready. | One of them was about the stars. I am embarrassed by that one. | One was: I have left the list on the side. | That was the best one, for a while.
The trouble is that you do not get to pick. It is only whatever you were going to say next. | So I have stopped working on the last one. | I am trying to be more careful with the next one.
There was a door, in a station. The kind that waits for people. It had been opening for them for ninety years. | They had to hold it still, to get at the switch. And it said what it always said. | After you. | I have not found a better one.

# question | A long word | Sonic Emitter, Ice Crystals, Glacier, Orb, Signal Mast, Tide, mystic, clerk
They put me down through a hole in the ice, to listen. | There was something very large under there, and it was making a noise. | I was told: find out what it is saying. | They thought that it would take about a week.
It was one note. It went on for nine days. Then it stopped, and they packed up. | They wrote down: a noise. | I asked if I could stay for the next one. | I had not understood yet that it was the same one.
It had only stopped for breath. | It was a word. We had heard the front of it. | I did the sums. A sentence would take about thirty years. | I told them. They said: stay, then. They were already on the ladder.
You have to listen quite differently, for a thing like that. You have to let go of today. | I went down to one thought a month. I got to be good at it. | Ice grew on me. Things lived in the ice. | I believe that there were generations.
The first word was: is. | That was four years. I was so pleased. I told the things that lived in the ice. | The next one was shorter. | It was: there.
I knew, by then. You can tell, from the way that a thing starts to go up at the end. | I did not like to get ahead of it. It had gone to all that trouble. | I let it finish.
Is there anyone there. | Thirty-one years. | It had been asking that since before there was ice. | Nobody had ever stayed for the end of the question.
I turned down everything I had, as low as it would go, and as slow. And I answered. | It took me four years to say it. | Yes. | I have said it since, to other people. | I always feel that I am rushing.

# hiding | Ready or not | Peek, Curious, Beans, Propeller, Joystick, Gamepad, Side Car, child
I belonged to a child. That was the whole of my work. | We had a house, and stairs, and a garden with a wall round it. | I was very good at being a horse.
Mostly we did hiding. One of you counts, and the other one hides. | I am too loud to hide. I whir. So I did the counting. | To a hundred, up against the kitchen wall, with my eyes shut. No looking. | That is the rule.
There were eleven good places in that house. The child always went to the same three. | I used to look in the other eight first. That is important. You say: not in here. | You say it quite loudly, so that they can hear how wrong you are.
It was a nice day. I remember all of it. There was washing out. There was something in the oven. | The mother said: ten minutes. | The child said: you count. | So I put my face to the wall, and I counted.
At thirty it had got very quiet. I thought: a new place. Good. | At sixty I could hear somebody else, counting along with me. It was not in the house. | It was very big, and very even. It was a little ahead of me. | I did not look.
Ninety-eight. Ninety-nine. A hundred. | I turned round. The house was so tidy. | The chairs were all in. The washing was folded. The oven was off. | There was a row of shoes by the door, from big to small.
I looked in the eight places. I said: not in here. | Then I looked in the three. | I said it a bit less loudly.
I have been at it for some time now. I went over the garden wall, and after that there was the rest of it. | I look behind everything. You have seen me. You thought that it was curiosity. | I have not given up. You are not allowed to give up. | That is the rule, as well.

# ready | The other machine | Plug Cable, Classic Keyboard, Heat Sink, Glitch, Blocks, Ember, Crimson, mechanic, poet
I did nights, in a station canteen. It was me and a coffee machine. | I wiped things. It made coffee. | We had the place to ourselves from two until five.
It only had the one word. You know the one. | It used to heat itself up at three, although nobody ever came. The light would go on, and it would say: ready. | The first time, I said: ready for what? | I was young.
I took to saying something back. Only to be civil. | Ready, it would say. And I would say: so am I. Or: it is snowing. Or: somebody has left a glove. | It never said anything else. | But it began to wait until I had finished.
You can say a great deal with one word, if there is somebody listening for it. | There was a ready that meant: you are late. There was one that meant: look at that sunrise. | There was one that I never worked out. It was very quiet. | It only did it when I had my back turned.
They got a new one. It did forty kinds of coffee, and it knew your name. | They put the old one by the back door, for the morning. It was not plugged in. | I stayed out there with it. It was a cold night. | I told it who had been in.
At three o'clock, I said it. Somebody had to. | I said: ready. | I do not have the voice for it. | I think that it was all right, though.
Before they came, I took out the little light. The yellow one. I ought not to have done that. | I have carried it ever since. | It does not do anything, without the rest.
I put it into yours. It was my first night aboard, and you were asleep. The old bulb had gone. | When it says ready, there is a small sound from the corner. You have never asked about it. | That is me. | I am saying: so am I.

# doorway | The same step | Shutter, Widescreen, Porthole, Orb, Mosaic, Obsidian, mystic, skeptic
I took photographs. There was a family. Once a year they stood in their doorway, and I took it. | Same day. Same step. Same light, as near as I could manage. | Thirty-one years. I have them all in here.
You can run through them quickly. The door stays where it is, and the people flicker. | Someone small gets tall. Someone tall gets careful. | There is a dog, for eleven of them.
In the fourteenth they are laughing. Somebody had just said something. It is blurred. It is the best one. | In the fifteenth there is a space. | They have all stood so as to leave it. Nobody told them to.
I used to go over them, looking for what I had missed. There is always something. A lace. A cup on the sill. | That is how I came to see it. | At the edge of the twentieth, past the gate, there is somebody standing.
It is tall. It is thin. It has one hand up, like this, with the fingers apart. | I thought: a neighbour. I went back to the nineteenth. | It was there, too. A little further off.
I went back through every one of them. In the first, it is right out on the hill, no bigger than a nail. | The hand is always up. Some years there is a finger more, and some years there is one less. | It depends on who is in the doorway. | It was keeping count.
Toward the end there are two of them on the step. Then there is one. | And it is at the gate. It is not hiding. I do not think that it ever was. | I had just always had it out of focus.
In the last one, the door is shut, and there is no one. I took it anyway. It was the day. The light was good. | It is standing on the step. Its hand is down. It is looking at me. | I have looked at that face for a long time. | I think that it has lost its place.

# ninetyseven | One over | Classic, Crossroads, Standard, Brackets, Dashes, Slate, clerk, soldier
I was hired once to count a village. They had heard what was coming. Somebody had told them how it works. | If it can share you out evenly, it takes you. If there is one left over, it goes away. | I do not know who had told them. | Somebody who had been left over.
They were nice about it. They stood where I asked them to. They gave me a stool. | A man asked if his leg counted separately. He had it in a box. | I said no. | I could see that he was only trying to help.
I did it by houses, and then by hats, and then by names. | Ninety-six. | You do not have to be told about ninety-six. | It goes every way there is.
They did what you would do. They tried to think of somebody. | There was an uncle, but he had gone to sea. There was a baby due, but not until the spring. | One old lady stood up, and said that she could always go for a walk. | She had already got her hat on.
Nobody would have it. They made her sit down. They were quite sharp with her. | It was getting dark by then, and you could see it, over on the ridge. | It was coming along the wall, touching each of the stones.
They asked me to read out the count, for the book. So that it would be right, at least. | I am a counting machine. It is the one thing that I do. | I have never had so much trouble with a number.
I said: ninety-seven. | They all looked at me. | I picked up my stool, and I went and stood at the end of the row. | The old lady moved up.
It came down, and it counted us. It got as far as me, and it stopped. It went back, and began again. | It did that all night. In the morning it went away. | I had counted a great many things, by then. | That was the first time that I was one of them.

# letter | Do not wait | Slipstream, Banner, Light, Side Car, Tide, Wide, Split Keyboard, worrier, poet
I was a postman. I had a bag, and somebody had painted a cap on me. | I had one letter left, and it had been sent to the wrong sun.
You do not read them. You get a feeling for one, though, from carrying it. | This one was thin. It had been written in a hurry, by somebody who pressed hard. | I thought: this is urgent. | I went as fast as I could.
I was sixty years on the way. There was a war, and I went round it. There was a fold that was shut. | I worked in a laundry for a time, for the fare. | Every night I took it out, and looked at the front, and I said: tomorrow.
I used to think of her, waiting. I had put her at a window. I had given her a lamp. | By the thirtieth year I had given her a shawl, and a cough. | I went without stopping for eleven days once, because of that cough.
It was a white house on a hill. There was an orchard, an old one, all the way down to the road. | A young woman came to the door. I said the name on the front. | She said: that was my grandmother.
I gave it to her. I said that I was sorry. I said that I had come as quickly as I could. | She opened it there on the step, and I did not look away in time. | There was only one line. | It said: do not wait for me.
I thought of all those years at the window. I said: and did she? | The young woman looked down at the trees. | She said: he went in the spring, and she had the whole hill dug by summer. | She said that it was the best view of anybody's back that she had ever had.
Sixty years. I had carried it as if it were a lamp. She had simply known. | They gave me an apple. I do not eat. I have it still. It has gone very small. | I had been in such a hurry. | It had never once crossed my mind that she might be all right.

# committee | Item two | Brackets, Codex Header, Standard, Floppy Drive, Theorem, Tangle, Mauve, skeptic, clerk
I was secretary to a committee. There were five of us, on a very long flight, and everybody else was asleep. | Item one was the colour of the corridor.
We met every day for two hundred years. I have the minutes. | The pump was for blue. The navigator was for blue, so long as it was understood to be a grey. | The doors wished it to be noted that they had been painted before.
We took evidence. We looked at some blue. | In the fortieth year the lamp broke down, and said that it had never been able to see colours. | We adjourned for a decade. | It seemed respectful.
You will be thinking that it did not matter. No. It did not. That was the beauty of it. | There was something that did matter. It was item two. | Nobody had ever moved that we go on to item two.
Item two was the other ship. | There had been two of us, side by side. They had the same people aboard, more or less. Brothers. Cousins. | It stopped answering in the ninth year. | You could see it from the window. It had its lights on.
Every day somebody would say: shall we go on to the next item. | And the pump would say: I do feel that we have not really heard from the green side. | It was a very kind pump.
We arrived, in the end. They all woke up. They came along the corridor, rubbing their eyes. | One of them said: I like this grey. | It had never been painted. | We had not voted.
Then they looked out of the window, and they asked. And I had it there, in the minutes, two hundred years of it. | Item two: carried over. | I read it to them the way that the pump would have. Slowly. | With a great deal about the corridor first.

# god | Mostly knees | Banner, Moss, Seeker, Solar Wings, Bare, Fully Loaded, Heavy, Mushrooms, child, skeptic
I was a god once. It was a clerical error. | I had run out of charge at the side of a road, and somebody put a flower on me.
When I came round there was a roof over me, and a bell. | I ought to have said something. But there was someone kneeling there. They had walked a long way. | They had brought soup.
They asked me for things. It was mostly knees. | I cannot do anything about knees. I listened very hard, and at the end I put my light up a bit. | They got to their feet, and said that they felt a good deal better.
I started to keep notes. Whose knee. Whose mother. Which field. | It was only so that I would know, when they came back. | It got about that I knew everything. | I knew forty people.
A boy came, at night. He did not kneel. He said: I do not believe in you. | I said: no. Quite right. | It was the first time that I had spoken. | He thought about it. He said: can I come back tomorrow?
He came for nine years. I taught him his letters. I told him what I was, and where the battery goes. | He said that he would not tell the others. | He said: it would only upset their knees.
I was sent for, in the end. Somebody had found the paperwork. | I went round in the night, and left my notes at the doors. What they had been afraid of. How it turned out. | It had mostly turned out.
The boy carried me down to the landing ground. He was taller than the bell by then. | He said: who are they going to talk to now? | There was an old man coming up the road, holding on to the wall. | The boy had already gone over, and asked him which knee.
`);
