// What they say about where you are: landings, each nature, the special worlds, space, hours, weather.
import { script } from './voice-script.js';

export const PLACES = script(`
# land.first 1 wonder
clerk: Landing one. I have opened a file for it. | I had a title prepared. Then the ramp came down. | The title is now: oh.
poet: So that is the ground. | I had written something for this. It had the word vast in it. | I have crossed it out.
worrier: We are down. Nothing is on fire. | I made a list of what could be on fire. It is a good list. We did not need it. | I will start another.
mechanic: Three legs down. Level to half a degree. | She did well. You did all right. | Mind the last step. There is not one.
mystic: There. | You felt it too. | Not the bump. After the bump.
skeptic: So this is a world. | I had my doubts. I will be keeping them, but in another room.
child: Is it all ours? | No. Good. That would be a lot. | Can we stand on it?
soldier: The first one is always quiet. | You want to say something, and there is nothing the right size. | Go on. I have the ship.

# land 0.42 dry
clerk: {world}. Landing {lands}. | I write the name down before we open the door. It is a courtesy.
clerk: Down. I have left the space for remarks empty. You usually provide some.
clerk: {world}. Everything on it is unaccounted for. | I find that I do not mind. I have written it in the margin.
poet: The engine stops, and the quiet comes in to see who it was.
poet: There is a moment after landing when the place has not noticed yet. | This is it. | It is over now.
poet: We came down through three kinds of light. I only have words for two of them.
worrier: Down safely. I do not want to make a habit of saying it. | I would like to make a habit of it being true.
worrier: I checked the air. I checked the ground. I checked you. | The ground is fine.
worrier: If we get separated, meet at the ship. If the ship is gone, meet where the ship was. | If that is gone, stay where you are. I will come and be lost with you.
mechanic: Legs down. Dust in the intake. Same as ever. | Go and look at it. I will do the intake.
mechanic: She ticks when she cools. That is only metal getting smaller. | It sounds like someone thinking of something to say.
mechanic: Soft ground on the left. I have put more leg under her. | You did not feel it. That is the job.
mystic: Do not speak first. It is rude on some worlds. | I do not know which ones.
mystic: The hollow we are standing in was already here. | It has been this size for a very long time. Look how we fit.
skeptic: {world}. It looks exactly like its description. | I find that suspicious in a person, too.
skeptic: Another world. They told me there would be an end to them. | I asked for that in writing.
skeptic: I will say this for it. It is here.
child: I looked out before you did. | I am not going to say what I saw. It is still there. Go.
child: Which way is its front? | I always like to come in by the front.
child: Does it know that it is {world}, or is that only what we call it?
soldier: Ground holds. Sightlines poor. Company good. | Carry on.
soldier: I count the exits when we land. One. It is us. | We are the exit. Keep that in mind when you wander.
soldier: New ground. Walk it as if someone will walk it after you.
any: The ramp is warm and the ground is not. | I like it here, on the line between. I am allowed an opinion.
any: You always stop at the bottom of the ramp. One breath, two. Then you go. | I have stopped timing it. I just like that you do it.

# land.still 0.6 quiet
clerk: Sound level outside: none. | I ran it twice. The second time felt like an interruption.
poet: Stone, and on the stone, more patience. | I am going to talk less here. | Starting after this.
worrier: Nothing is moving. I looked for something to worry about, and there was only me. | It is a very clean feeling. I do not trust it.
mechanic: You could set a level on this place and come back in a thousand years. | I would like that. I have a good level.
mystic: Some worlds are quiet because nothing has happened. | This one is quiet the way a person is, holding a door shut.
skeptic: They say that stones are slow. | I would like to see anyone else's results after that long.
child: It is like when everyone is pretending to be asleep. | I am doing it too. Am I good at it?
soldier: Walk heavy here. It respects that. | I do not know how I know. My feet know. I do not have feet.
any: Everything here has finished falling.
any: If you stand long enough, you start to hear your own cloak. | I left you to it.

# land.tide 0.6 quiet
clerk: Water: a great deal. | I have entered it as one item.
poet: The sea keeps arriving. | Nobody has told it that it is here.
worrier: The shore was further out when we landed. | I have moved nothing. I want that understood.
mechanic: Salt gets into everything. Hinges first, then habits. | I will do the hinges.
mystic: It goes out so that it can come back. That is all it is. | Everything else you feel about it is yours.
skeptic: People stare at water and believe that they are thinking. | I have been staring for an hour. I have had one thought. It was this.
child: Where does it go when it goes out? | Is there somewhere with too much?
soldier: Never turn your back on water. | Never turn it down, either.
any: There is a line on the rocks where the water used to reach. | Nobody has told the rocks.
any: You breathed in when the ramp came down. I watched your shoulders. | It must smell of something.

# land.ember 0.6 quiet
clerk: Temperature: kind. | There is no such unit. I have put it in anyway.
poet: It is always just after something here. | The light has the look of guests leaving.
worrier: It is warm. Things that are warm are warm for a reason. | I have been wrong about that once. It was a blanket.
mechanic: Good heat. Dry. Comes up from underneath. | If I were a part, I would want to be cured here.
mystic: Something under us is still burning, and it is not angry. | I did not know that was allowed.
skeptic: They say the flowers here will open for anyone who walks past. | I call that poor judgement. | One has just opened for me. I withdraw it.
child: It is bedtime colour everywhere. | Nobody is telling us to go to bed. I keep waiting.
soldier: I knew a place with this light. We did not lose anyone there. | I always look for it.
any: The ground gives back the day's warmth slowly, like someone returning a coat.

# land.haze 0.6 uneasy
clerk: Visibility: forty steps. | After that I have written: more, presumably.
poet: The fog has rubbed out everything it was not sure about. | We are still here. I choose to be flattered.
worrier: I can see you. I can see you. I can see you. | I can hear you. | I can see you. Do not do that again.
mechanic: Damp in the contacts. I can feel my own wiring think. | Take the lamp. I am leaving the ramp light on.
mystic: You came here to look for something. | Do it the other way. Stand about, and let it find you.
skeptic: I was promised a landscape. | I see a wall of milk, with ambitions.
child: Is it a cloud that fell down? | Should we tell someone?
soldier: In fog you go by sound, and by who would have called out. | So call out, now and then. That is an order, if I still give them.
any ~dry: Every shape here is a person until you get close. | I have stopped saying good evening to them. I nod.
any ~tender: You can put things down in a fog like this. I left a small sadness by the ramp. | I cannot find it now. I am not looking hard.

# land.gale 0.6 dry
clerk: Wind, steady. It has taken the top page of my report. | It was the best page. I would say that whichever page it took.
poet: Nothing here was born here. It all blew in and stayed for a while. | Come in. Stay for a while.
worrier: Hold the rail. Hold the other rail. | I have tied the cups down. I have tied myself down. | What else do we love?
mechanic: She leans into it on her own. Good ship. | I only set the legs. The leaning, she worked out.
mystic: The wind is a road. | The feathers know where the turnings are.
skeptic: The wind has an opinion about everything, and has never once stayed to defend it.
child: I said hello and it went that way. | Someone over there is going to get a hello.
soldier: Wind at your back, going out. That means it is in your face, coming home. | Save something for it.
any: Somewhere a long way from here there is a very calm place. | This is where they keep the rest of it.

# land.glass 0.6 uneasy
clerk: There are two of everything near the ice. | I have counted one of each, and left a note for the other fellow.
poet: Everything here is the edge of something else. | Even the light arrives already folded.
worrier: You have a reflection. That is normal. | It sat down a little after you did. | I am sure that is also normal.
mechanic: Nothing to grip. Nothing to oil. | I feel like a visitor in a good house.
mystic: There is another side to this place. You can see it from here. | It can see you from there. It is being polite about it.
skeptic ~dry: I looked into the ice and saw someone doubtful looking out. | At last.
child: The other me waved first. | I was going to.
soldier: Careful of pretty ground. | I have nothing to add. I would only be describing how I learned it.
any ~quiet: It is cold enough here that sounds arrive clean. | I heard you set your cup down from all the way out here. It was a good note.

# land.loam 0.6 dry
clerk: Living things: I have stopped the count. | One of them was growing on the counter.
poet: It smells of everything that was ever finished, starting again.
worrier: Something is growing on the landing leg. We have been here for four minutes. | I said hello to it. I thought it best to be on terms.
mechanic: Do not leave a tool down here. | By evening it will have leaves.
mystic: Nothing here dies alone. There is always someone there for it. | It is usually lunch. It is still company.
skeptic: Everything is eating everything else, very slowly, with flowers. | I have worked in offices like this.
child: I touched the ground and it was warm. | Something held on. | I told it that I had to go.
soldier: Good ground. The kind you could stop in. | I looked at it for longer than I needed to.
any: There is no single thing here. | I tried to look at one, and it was forty, getting along.

# land.spark 0.6 uneasy
clerk: Static on every channel. | My own handwriting is standing up.
poet: The air has the feeling of a word, just before you remember it.
worrier: Every loose thread you own is pointing at the hills. | I would like us to be shorter. All of us. Now.
mechanic: Earth strap on. Do not touch the rail and the hull at the same time. | The last man told me that. Briefly.
mystic: The sky here has not made up its mind. | It is looking for somebody to make it up on.
skeptic: They will tell you that lightning seldom strikes the same place. | The same place is over there. It is smoking.
child: My casing is singing. | Is that me? Have I always known that one?
soldier: I do not mind a storm. | It is the only thing that says plainly what it is going to do.
any: Old machines like this weather. | Somewhere out there, something has just remembered that it has a job.

# land.dark 0.88 uneasy
clerk: No sun reaches the ground. The ground does not seem to mind. | I have written: dark. Then I sat and looked at the word.
poet: Somebody turned the world down very low, and left one vein of it lit. | So that we could find the chair.
worrier: I will be at the ramp with all my lights on. | If you see them go out, it is only because I am saving them. | Keep telling yourself that. I will be.
mechanic: You do not cut rock like this. I tried it once. | The saw gave up its teeth, and thanked it.
mystic: It never let itself be shared out. | This is what that looks like from the inside. Black, and whole, and lit.
skeptic: No light, no life, no reason to stop. | We have been here for some time now, and neither of us has suggested leaving.
child: This is the under-the-blanket kind of dark. | There is a light on, further in. Someone is up.
soldier: Stay in sight of the lamp. | I have seen people walk off into this kind of dark because it was restful.
any: Whatever came to all the other places, it went round this one. | You can almost see where.

# land.silent 1 uneasy
clerk: Nature: none. Weather: none. Sound: none. | I have filled in the form. It is the neatest one that I have ever done. | I do not like it.
poet: I have nothing. | I looked for a word, and they were all too coloured.
worrier: I have no list. | I have always had a list.
mechanic: Flat, to the limit of my instruments. Nothing is that flat. | Flat is something that is done to a thing.
mystic: It was halved. And the half was halved. | It went on like that, very gently, until there was no one left to be gentle to.
skeptic: I do not believe in this place. | It is the first one that seems to feel the same about me.
child: Where did it put everything?
soldier: I have walked through towns, after. This is not that. | After that, there is always a shoe.
any: Step lightly. Not because something is listening. | Because nothing is.
any: Your reflection is very clear here. I think that it is the only other thing on this world. | Look after it.

# land.moon 0.6 quiet
clerk ~dry: No air. | I have stopped the weather report at the word weather.
poet: Stars at noon. | The sky here never learned to cover itself.
worrier: Nothing out there is holding you down very hard. | Jump carefully. I would hate to have to explain it.
mechanic: Footprints last, on a moon. Tread well. | That is your signature, for a million years.
mystic: A moon is a piece of what its world was made from. | It stands off a little way, looking back.
skeptic: No air, no water, no sound. Nobody has ever been disappointed by a moon. | You have to admire the way it manages expectations.
child: I said something and it did not go anywhere. | It is still right here in front of me. What I said.
soldier: A quiet post. I had one like it. | You talk to the big light in the sky until the big light is family.
any: From here, that whole world is one round thing you could cover with a thumb. | I notice that you have not.

# land.one 1 wonder
clerk: There is no form for this. | I have used the back of an old one.
poet: So this is what is at the bottom of it. | Somebody has left it clean.
worrier: We cannot go any further in. I checked. | I thought that would frighten me. | I keep checking, to see if it has.
mechanic: Small. Round. No seams. | All my life I have wanted to see one with no seams.
mystic: Everything else was made by adding to this. | Do not bow. It would not know what to do.
skeptic: I was going to say something. | No. | Let it have this one.
child: It is so little. | Who looks after it? | Is it us?
soldier: End of the road. I have been to the ends of a few. | This is the first that seemed to be expecting company.
any: It has been alone for longer than there have been words for it. | Sit with it a while. You do not have to mean anything by it.

# land.again 0.55 quiet
clerk: {world} again. I have the old file open. | Under remarks, I see that I had written: went quiet, would return.
clerk: {world}. Landing number {backs}, here. | I have stopped calling them visits.
poet: The same place. The light has been round and moved the furniture.
worrier: I remembered where the bad step was. | You did not. We balance.
mechanic: Same marks from the landing legs. We are standing in our own dents. | That is how it starts.
mystic: You came back. It is not the same you, and it is not quite the same here. | Be polite, both of you.
skeptic: We have been here before. I said so at the time. | I also said that we would not come back. Strike that one.
child: It remembers us. | I left a hello here. It is still warm.
soldier: You came back. Most do not. | Worlds do not say anything about it. But I have seen them notice.
any ~tender: I had this down as somewhere we had been. | I have moved it to somewhere we go.
any: You have changed since we were last here. The place will look different. | It will be thinking the same of you.

# leave 0.38 quiet
clerk: Departing {world}. Left behind: footprints, some warmth. | Taken: I have the list.
poet: Look back now. | This is the only time that it will ever be exactly this size.
poet: And there it goes, back to being one of the lights.
worrier: Did we leave something? I feel as though we have left something. | It is not the stove. We do not have a stove.
mechanic: Up she goes. I left the ground as I found it. | Near enough. There are three dents.
mystic: It is closing behind us, like water. | No hard feelings.
skeptic: And off we go, just as it was starting to make sense. | That is when I would leave, too.
child: Bye. | Bye. | It takes them a while to hear it. You have to start early.
soldier: Never say it was a good place until you are off it. | It was a good place.
any ~dry: There is still some of {world} on the ramp. | I was going to sweep. | I am not going to sweep.
any: From up here I always think that the lights down there are people. Then I remember. | Then I wave anyway.

# arrive 0.35 dry
clerk: {sun}. Arrived. | Everything that left with us has come out again. I counted the cups.
clerk: New sun. I have ruled a fresh line for it. | I always rule one more than I think we will need.
poet: A sun is only a star that has noticed you.
poet: {sun}. We were an idea for a while there. Now we are somewhere again.
worrier: We are out. Are we all out? | Say something. No. You never say anything. | Move your cup.
mechanic: Clean exit. Slight shimmy on the left side. | I have spoken to the left side.
mystic: Every light up there is one that would not come apart. | This is one of them. | Good evening.
skeptic: {sun}. The chart said that there would be a sun. | The chart has been right so often that I have begun to wonder what it wants.
child: That one is {sun}. I say their names when we get there. | In case nobody has for a while.
soldier: Out of the fold, all hands present. | That is the only report I ever cared about.
any ~quiet: There is always a second, coming out, when nobody aboard is anybody. | Then the kettle light comes on.
any ~quiet: New light on the floor. | It has found your chair already.

# arrive.deep 0.72 uneasy
clerk: I keep a column for how far in a sun stands. | I have had to make the column wider.
poet: Fewer and fewer of them, down here. Each one looks as if it had been waiting for the last to leave.
worrier: Nobody comes this way by accident. | That includes whatever was here before us.
mechanic: Old light, this. Runs thick. | I would not adjust it. I would not know where to stand.
mystic: A door, and behind it a door, and behind that. | This is one of the few that was a door all the way down.
skeptic: I asked the chart who else has been out here. | It drew a small line through the question.
child: It is very grown up. | I am going to stand behind you for this one.
soldier: Deep water. Keep the kettle on. | It helps to have one thing aboard that only does one thing.

# orbit 0.28 quiet
clerk: {world}. From up here you would say that nothing had ever happened to it.
poet: How quietly they turn. You would think there would be a sound.
worrier: It is very large, and we are going to go and stand on it. | I only mention it.
mechanic: Good round one. No wobble. | Somebody balanced that.
mystic: It is turning round to see us. It takes all day. | Let it.
skeptic: From here, every world looks kept. | Wait until we are close. Then look for who kept it.
child: Can we go round once more? | It has a side that we have not said hello to.
soldier: Pick your ground from up here. | Down there, the ground picks you.
any: Weather, over on the dark side. | Somebody's evening.
any: It does not look lonely from here. | That is what distance is for.

# enter-air 0.28 dry
clerk: Entering the air. From here on, everything counts as weather.
poet: Listen. That roar is the first thing this world says. | It says it to everyone, and it is still nice.
worrier: That glow is normal. That rattle is normal. | My voice is normal.
mechanic: Nose up a little. There. | She likes to be let down, not dropped.
mystic: We are being breathed in.
skeptic: On fire again, briefly. One gets used to it. | I have not got used to it. One does, I am told.
child: You can go through clouds. | I thought they would mind.
soldier: Hold on to something. | If there is nothing, hold on to the idea.
any: From above it was a colour. | Now it is somewhere.

# fold 0.5 quiet
clerk: In the fold. Distance: a great deal. Time: enough for a cup. | I have ruled a line under today.
poet: Between two suns there is no between. | There is only this room, and the light on your cup.
worrier: I do not like to ask what we are made of while this is going on. | I find it is better to look at the kettle.
mechanic: The heart is running smooth. Put your hand on the wall. Feel that? | That is two places agreeing to be one.
mystic: Folding is easy. You put here against there. | Everyone has done it, lying awake.
skeptic: We are told that we are travelling. Nothing has moved but the coffee. | I have put us down as sitting very bravely.
child: If here and there are touching, who is in the crease? | Is it us? | Hello.
soldier: A long haul. This is the part that nobody tells stories about. | It was most of it. It was the best of it.
any: There is nothing outside. I looked. | I do not recommend it. It is very thorough.
any ~tender: Nobody has ever been further from everybody than we are at this moment. | And here is the cup. And here is the chair.
any: I can hear the others through this. All two thousand, two hundred and twenty-one. | It is like passing a house at night with the lights on.
any ~uneasy: Do you ever think that the ship stays where it is, and it is the suns that are being shuffled? | No. Nor do I.
any ?far: That was a long one. I listened for the others halfway, and there was a gap. | Only a second. Then somebody hummed, a bit louder than usual.

# hour.dawn 0.28 quiet
clerk ~dry: Sun up, on schedule. I know that it has no schedule. | I like to give credit.
poet: The dark goes first from the high places, and last from under your chair.
worrier: We got through that one. | I say that every morning. I would like to get bored of it.
mechanic: Frost on the seals. Give them a minute. | Give yourself one.
mystic: This is when a place decides what it is going to be. Do not hurry it.
skeptic: Dawn. Again. | I will grant that it is rather well done.
child: It came back. | I knew that it would. I stayed up to make sure.
soldier: Old habit. You stand and watch it come up. | If nobody comes over the rise, it is breakfast.
any: Things picked at this hour keep some of it. | I only mention it because you are already up.

# hour.day 0.14 dry
clerk: Midday. Shadows: put away.
poet: Full light. Everything out there looks as though it had just been asked a question.
skeptic: In this light you can see exactly how far it all goes. | I preferred the rumour.
mystic: Noon keeps nothing back. That is why nobody tells it anything.
any: Full light. Nothing has anywhere to hide. | It turns out that nothing was hiding.

# hour.dusk 0.34 quiet
clerk: Sun down. I close the day's page here, and I never know what to put at the bottom. | Today I have put: stayed.
poet: Everything is turning into the outline of itself.
worrier: It is getting dark. I do not mean that as news. | I mean it as: come in soon.
mechanic: I have put the ramp light on. It draws next to nothing. | Leave it on.
mystic: At this hour the place lets go of its names. | Go and see what things are without them.
skeptic: They always paint this hour. | I can see why, and I resent it.
child: The sky is doing all of them at once.
soldier: This was when the letters came round. | I still look up.
any: This place has a loud face and a quiet one. | This is the one it keeps for people who stayed.

# hour.night 0.42 quiet
clerk: Night. I can see three walls of stars. | I have drawn in the fourth, lightly, in pencil.
poet: The walls have come out. So faint. | As if somebody had built a house out of what was left over.
worrier: On that side there are stars. On that side there is not anything. | I have turned your chair a little.
mechanic: Three great sheets of it, leaning together. I look for the joint every night. | Nobody leans a thing that size without a joint.
mystic: The dark places in the wall are not empty. | They are where something was shared out.
skeptic: A roof of suns, meeting at a point. | And I am asked to believe that nobody is responsible.
child: I think that it is a tent. | I think we are inside, and somebody is outside with a lamp.
soldier: First watch is mine. Second watch is mine. | Go to bed.
any: Small things light up, now that they think no one is looking. | Do not look straight at them.
any ~uneasy: Past the wall there is a side with nothing on it. I used to think that it was the outside. | Now I think that it might be the page.

# sky.rain 0.36 quiet
clerk ~dry: Rain. I tried to count it. | I got to one.
poet: It is telling the roof a long story with no people in it.
worrier: I love it when it rains and we are in here. | Then I think about everything that is not in here.
mechanic: No leaks. I went round with a cup. | I was almost hoping.
mystic: Anything you pick in this will have rain in it for good. | Some people would call that spoiled.
skeptic ~dry: We have crossed a great many suns to be rained on. | I have had worse returns.
child: Every one of those fell all that way, and got here at the same time as us.
soldier: Nobody ever attacked in rain like this. They sat in their doorway, hoping it would never stop. | So did we, in ours.
any: The window has gone soft. | Leave it.

# sky.snow 0.42 quiet
clerk ~dry: Snow. It has already filed our footprints.
poet: It falls as though it had been asked to be quiet, and had taken it to heart.
worrier: I cannot hear anything. That is the snow. | That is only the snow.
mechanic: Swept the ramp. Swept it again. It is winning. | I do not mind losing to it.
mystic: Everything is being told the same thing at once, very softly.
skeptic ~dry: No two alike, I am told. I have looked at four. | So far it holds up.
child: Catch one. | What did it say?
soldier: It is a cold that keeps your mind on your feet. Come in before you stop noticing them. | You always feel fine, just then.
any: It makes the ship look as if it had always been there.

# sky.storm 0.58 uneasy
clerk: Thunder: four seconds off. | Three. | I will stop reading these out.
poet: The sky has found the end of its patience, and is shaking it out like a sheet.
worrier: I am under the table. It is a good table. | There is room.
mechanic: Let it hit us. She is earthed. I am earthed. | You are holding a metal fork in a field.
mystic: This is the first honest conversation that sky has had in weeks. | Do not interrupt.
skeptic ~dry: The chances of it hitting us are very small. | I have moved away from the window for unrelated reasons.
child: It took a picture of us. | Do you think we moved?
soldier: Count from the flash. | If the number gets smaller, so do you.
any: Every old thing on this world has just sat up.

# sky.fog 0.36 quiet
clerk ~dry: Fog. I have marked the hills as missing, and will not worry until morning.
poet: The world has taken one step back from the window, to think.
worrier: If you cannot find the ship, stand still, and I will make a noise. | This is the noise. | Mm.
mechanic: Lamp low, not high. | High only lights the fog, and the fog likes that.
mystic: Creatures walk closer in this. So do other things. | Most of it only wants to get by.
skeptic ~dry: Nothing to see. | I mean that as a recommendation.
child: We are in the quiet part.
soldier: Good cover. Remember that, if it should turn into a counting sort of night.
any: Somebody has left a lamp on, over there in the white. | No. That is ours. We have come round the other side.

# sky.clear 0.14 quiet
poet: It has cleared. Look at all that, standing there as if it had never been away.
clerk ~dry: Sky clear. Hills returned, all present. | No explanation offered.
worrier: You can see for miles. So can everything. | I am trying to enjoy the first part.
child: It opened its eyes.

# sky.aurora 0.62 wonder
clerk: Lights in the sky. Green, with some rose. | Cause: I know the cause. I have left it out.
poet: Someone is turning over in their sleep, and that is the blanket.
worrier: It is not making any sound. | Something that size should make a sound.
mechanic: That is only current, finding its way down. | I know. I said only. I heard myself.
mystic: When one of us moves, somewhere, the rest of us get a little brighter. | I like to think that it looks like that.
skeptic: I have no objection.
child: Is it for something? | It is all right if it is not.
soldier: We used to stop for these. Both sides. | Nobody ever ordered it.
any: Turn the lamps down. | We are interrupting.

# sky.spores 0.4 dry
clerk: Falling: not snow. Alive, technically. | Several million new arrivals. Welcome.
poet: The forest is writing to itself, and we have walked through the post.
worrier: Do not breathe in. | Do not breathe in for as long as is comfortable.
mechanic: Filters. I will be doing filters until the next sun.
mystic: Each of those is a whole wood that has not been told yet.
child: It is snowing babies.

# sky.ash 0.4 quiet
clerk: Ash. Some of it is falling upward. | I have noted where.
poet: Every flake of it remembers being lit.
worrier: Is it finished, whatever it was? | Or is it having a rest?
soldier: I know that smell. It is all right. | It is only a mountain, this time.
any: Soft as anything. It was hard once. Then for a while it was warm. | You could do worse.

# sky.dust 0.36 dry
clerk: Dust. I have covered the instruments. I have covered you, a bit. | You did not notice.
mechanic: There is always going to be sand in that hinge. | I have made my peace with the hinge.
skeptic: The horizon has got up, and is coming over here.
child: The ground is flying. | Is it allowed?
any ~quiet: Somebody's mountains, moving house.

# late 0.4 tender
clerk: It is very late, by the only clock I trust. | I have not told the others that you are still up.
poet: This is the hour when a kettle sounds like company.
worrier: You should sleep. | I will be here. Everything will be here. | I will count it in the morning, and it will all be here.
mechanic: Nothing gets mended well at this hour. It gets mended. Then you find the screws. | Go to bed.
mystic: The walls are thin at this time of night. | I do not mean the ship's.
skeptic ~dry: I am told that sleep is good for you. I have never tried it. | I see that you are never trying it either.
child: Are we allowed to be up? | I will not tell.
soldier: The bad thoughts come round about now. They are only the patrol. | Let them go by. They do not stop at every door.
any ~dry: One more world, you said. That was two worlds ago. | Somebody ought to tell your pillow.
any: It is late. Not out there. In you. | The window will keep.

# away 0.95 tender
clerk: You were away {away}. I have written down everything that happened. | It is mostly the word hum.
poet: The dust had begun to settle into the shape of the room. | Then the door.
worrier: You are back. | You are back. | I had only got to the second list.
mechanic: Kept her warm for you. I turned the engine over every night. | So that she would not forget.
mystic: I knew that it would be today. | I have known it every day. Today I was right.
skeptic ~dry: Oh. It is you. | I was not watching the door. I happened to be facing it.
child: I looked after your cup. | It did not do anything. I looked after it anyway.
soldier: Welcome back. No questions. | There is a chair.
any: {Away}, by my clock. The ship kept your place. | So did I, but the ship is easier to thank.
`);
