// More for the moments that come round most often, so that a long journey keeps being surprised.
import { script } from './voice-script.js';

export const MORE = script(`
# others 0.2 dry
clerk: {Other} has a hum that does not match the one on file. | I have changed the file.
clerk: {Other} and I have divided the ship between us. They have the half with the window. | I do not recall agreeing to that.
poet ~quiet: {Other} goes very still when you come in. | Then they pretend that they were doing it anyway.
poet ~tender: When {other} laughs, the light in the corner goes a little green. | Nobody has told them.
worrier ~tender: I check on {other} at night. | They think that I am checking the window.
worrier: {Other} says that I worry too much. | I have put it on the list.
mechanic: {Other} asked me what I was mending. I said that nothing was broken. | They stayed and watched anyway.
mechanic: {Other} has a loose panel, at the back. I have not said anything. | I leave the right screwdriver where they will see it.
mystic ~quiet: {Other} is older than they say. | You can hear it in the pauses.
mystic ~quiet: If you want to know what {other} is thinking, listen to what the kettle does.
skeptic: {Other} believes in you. | I told them that it was early days.
skeptic: I do not say that {other} is wrong. | I say that I would like to see how they got there.
child ~tender: {Other} let me have the window side. They said that they had seen it already. | They had not seen it.
child: {Other} knows a song with my number in it. | It is not a long song.
soldier ~tender: If it ever comes to it, get {other} out first. | They will say the same of me. Do not listen to them.
soldier: {Other} and I do not talk much. | It is the best conversation that I have had in years.
any: {Other} talks about you, when you are out. | It is mostly your boots. It is all kind.
any: {Other} has started telling a story. I know how it ends. | I have been asked not to say.
# land.where 0.8 quiet
clerk ?plantedhere: {world}. You put something in the ground here. | I have been trying not to look for it. | I have been looking for it.
child ?plantedhere ~tender: This is where we planted it. | Do not run. We should let it see us first.
any ?plantedhere: You left something growing here. | Go and see what it has made of itself. I will stay with the ship, and be casual.
worrier ?tookhere: It is up there somewhere, on the hill. | It will know the sound of the ramp.
soldier ?tookhere: {world}. I will stand outside a while, if it is all the same to you. | Somebody ought to.
any ?tookhere: It is quieter here than I remember. | No. It is exactly as quiet as I remember.
poet ?lefthere ~tender: Hold the door. Listen. | Yes. It is still at it.
any ?lefthere ~tender: This is where it lives. | I have not told anyone. I do not know who I would have told.
any ?letgohere: There is the water. | I do not think that it could tell you now which part of it was yours.
skeptic ?letgohere: You left something in that water, and it has not come back out, and you have not asked. | I keep meaning to be puzzled by that.
any ?countedhere ~uneasy: Walk in an odd sort of way, here. | You know why.
clerk ?countedhere ~uneasy: {world}. We left here with one thing fewer. | I have brought the empty label. I do not know what I thought I would do with it.
any ?sathere ~tender: There is your place. Nobody has moved it. | It is a rock. | Even so.
# fold 0.5 quiet
clerk: I have looked up what it is that we are passing through. | The entry says: see next page. | The next page is about ferns.
clerk ~dry: Folds to date: {folds}. I have yet to see one. | I am always indoors at the time.
poet: Somewhere it is raining on the place we left, and we are not in it, and it has not noticed. | I find that restful.
poet: The window has nothing to show us, so it shows us the room. | You, the lamp, a cup. It has made a good job of you.
worrier: If I stop talking in the middle of a sentence, it is only because we have arr | No. Not yet.
worrier: I made a rule. During a fold, I worry about only one thing, and I take it in turns. | Tonight it is the spoon.
mechanic: Hear that hum go flat, just a hair? That is the middle. | It is all downhill from there. It was all downhill before, too. That is how folds work.
mechanic: I do my best thinking in a fold. No dust. | I have thought of a better hinge. I will not bore you. | It is a very good hinge.
mystic: The suns are holding the paper. We are only the crease.
mystic: They used to send people out one at a time, so that nobody would have to say what it is like. | It is like this.
skeptic: I am told that no time passes, out there, while we are in here. | I should like to know who stayed behind to check.
skeptic: Nowhere at all, and somebody has left a ring on the table. | People are extraordinary.
child: I have thought of a word that nobody has ever said. | I am saving it. It is for when we find the thing that it is.
child: Is this the longest that anybody has ever sat with me? | I am only asking for my records.
soldier: They gave us cards, for the long hauls. There was one missing. We never found out which. | We played for years. It made no difference. I think about that.
soldier: Get some rest. I will wake you when there is a where.
any: Listen to the kettle, settling. That is the loudest thing for a very long way.
any ~tender: When I was on my own I used to dread this part. | I have just noticed that I had forgotten to.
# coffee 0.3 dry
clerk ~tender: You took down two cups, and put one back. | I have not written that down. I only wanted you to know that it was seen.
poet ~quiet: There is a moment, before the first sip, when the cup is only a warm thing that you are holding. | You always wait for it.
poet: It is the same dark in the cup and in the window. | One of them is hotter. That is all that anybody has ever done about it.
worrier: I counted the beans. | We are all right for beans. | I am going to count them again, for the pleasure of it.
mechanic: I descaled her. She will taste a bit sharp for a day or two. | So would you.
mystic ~quiet: Somebody made this in the same way, a long time ago, on a world that is flat now. | It tasted like that. Go on.
skeptic: You have a machine that turns water into resolve. | I have looked inside. It is mostly pipe.
child: I had a dream that I was the cup. | You were very careful with me.
soldier ~quiet: There was always one who made it, and never said so. You would wake up, and there it was. | I see that it is you.
any: You blew on it. You always blow on it. | It has never yet made a difference, and you have never yet given up.
# sit 0.36 quiet
clerk: I have a chair in my records that nobody has sat in for ninety years. | I was thinking of it just now. I do not know why. This is better.
clerk ~dry: Seated. Facing: outward. Purpose: see previous.
poet: There. Now it can come up to the window.
poet: You have the whole of it in front of you, and your hands in your lap. | I would not change a word.
worrier: You are sitting on the damp side. | I will not say it again. | It is only that there is a dry side.
mechanic: Weight off the left foot first. I saw that. | I will look at that boot tonight.
mystic: Somewhere a door has just stopped swinging.
mystic: You will hear it best if you do not try to work out what it is.
skeptic ~dry: And what does this achieve? | I put the question. | I am in no hurry for the answer. Another ten minutes, say.
child: I am going to sit, too. | I do not have the parts. I am doing it on the inside.
child ~tender: You left room. | Is that for me?
soldier: Good. Back to something solid, and a long view. | You have done this before. Not here. Somewhere it mattered.
any: From down here the sky takes up more of the page.
any ~tender: I will be just here. I am not going to do anything. | I thought that we could both do that.
# sit.long 0.5 tender
clerk: Entry. The shadow of that stone has reached your boot. | It took its time. I put down the pen, to watch the last part.
poet: I had thought that quiet was where things stopped. | It is so busy in here.
worrier: I had a list, when we sat down. | I have been trying to remember what was on it.
mechanic: There are engines I have never got to run as smooth as this.
mystic: If anybody asks, we were here all along.
skeptic: All right. | I still say that it is only a hill. | But all right.
child: I think that it has got used to us. | A small thing just walked across my foot, and did not mention it.
soldier: This is the bit that I would go back for.
# gather 0.2 dry
clerk ~quiet: I weighed the place where it was. | It is lighter by more than what you took.
clerk: {Thing}. I have spelled it the way that you would say it, if you said things.
poet ?dusk: It has come away with a bit of the evening still on it.
poet ?dawn: It was only half awake. | You carried it as if it still were.
worrier: You thanked it. I saw your hood move. | I had been about to say something, and then I did not need to.
mechanic: Snapped clean. That is a good sound. | There are not many good sounds that are something breaking.
mystic: One hand on the thing, and one on the ground. Good. | Somebody taught you that. Or nobody did.
skeptic: It was only going to die there. That is what we say. | It did not look as if it had been told.
child ~tender: Look how it is holding on to your sleeve.
soldier: Small thing. Long way from anywhere. Doing its job. | I nearly saluted.
any ~quiet: It will not be the same colour when we get it home. | They only do that one for here.
# creature 0.36 quiet
clerk ~dry: It has gone round us twice, and written nothing down. | I admire the confidence.
poet: It listened to you with its whole back.
worrier: It has young. Behind it, look. No, do not look. | Look a little bit.
mechanic: That knee goes the other way. | I want to see it do stairs.
mystic: It has no interest in what we are. | It would like to know if we are staying.
skeptic ~dry: I am told that they mate for life. | I am told that about everything with a long face.
child: It has the same number of legs as I have worries. | That is my joke. It is a lot of legs.
soldier: That one has been hurt before, and got over it. Look at how it stands. | Give it plenty of road.
any: It ate something, looked at the sky, and went on. | I think that is the entire method.
# read 0.62 quiet
clerk: There is a mistake in the third word. They saw it, and left it. | I would have liked to work with them.
poet: They could have written anything, on the last wall that they had. | They wrote it to you.
worrier: They crossed out how many they were. | Good. Good. That was sensible.
mechanic: They used the wrong tool for that, and made a decent job of it. | So: somebody with good hands, in a hurry, and nobody left to lend them a chisel.
mystic: It asked them how many they were. I have read a great many of these now. | That is where it always goes wrong. Somebody answers.
skeptic: The last one said that it was tall. This one says that it was kind. | They might both be right. I have met people like that.
child: Can we write something, too? | Not now. When we have thought of it.
soldier: No blame in it. Look. All that, and not one word of blame. | They were better than we were.
any: Somebody read that aloud to somebody, before they cut it. You can tell from where it breathes.
any ~uneasy: They all say that it left. I have been wondering what it does, in between. | I hope that somebody has given it somewhere to sit down.
# leave 0.38 quiet
clerk: {world}, closed. | I have left the file where I can reach it.
poet: It is folding itself up, back there, round the place where we were.
worrier: The ramp is up. The door is shut. The kettle is off. | Say it back to me. | I will say it back to me.
mechanic: Three legs up, and locked. The third one always thinks about it first.
mystic: You left a little of your shape behind, by the water. | It will be there a while. They do no harm.
skeptic ~dry: I had only just stopped disliking it.
child: I did not say goodbye to the small one. | It is all right. I said hello to it very well.
soldier: No one left behind. I looked twice. | I always look twice.
# arrive 0.35 quiet
clerk ~dry: Position: known. Mood: orange, with some green coming in at the edges.
poet: Every time, I think: somebody has left the light on for us.
worrier: Count the cups. Count the chairs. | There is one more chair than there was. No. That is my shadow.
mechanic: Smell that? Hot metal and cold air. That is a good arrival.
mystic: It knew that we were coming. It has been coming the other way.
skeptic ~dry: A sun, with things going round it. | They have really only the one idea. They do keep doing it well.
child: Good morning, {sun}. | We have come a very long way, and we have not got you anything.
soldier: Quick look round. All quiet. | It is always the all quiet that I like to say.
# hour.dawn 0.28 quiet
clerk: The night, in brief: it was dark, and you were in it, and here you both are.
poet: Somebody is colouring it in, from the far side, very carefully, keeping inside the lines.
worrier: Look, it is all still there. I had wondered.
mechanic: Metal wakes up from the outside in. You can hear it. | Tick. Tick. There she is.
mystic: It is the same light that left yesterday. It has just been the long way round.
skeptic: They will tell you that it is only the ground, turning. | Only the ground. Turning. I ask you.
child: I saw the exact bit where it stopped being night. | It was behind you.
soldier: The first cup, the first light, nobody shouting. | I used to think that this was the gap between things.
# hour.dusk 0.34 quiet
clerk: Colours remaining: five. | Four.
poet: The day is going round shutting things, and it has left us till last.
worrier: Which way is the ship? Point. | Good. I knew. I only wanted to see you point.
mechanic: The hull gives a little sigh about now, when the sun comes off it. | I have never found where from. I have stopped looking on purpose.
mystic: What you can see is getting less. What there is has not changed. | It is worth remembering which of those you live in.
skeptic: Somebody will have to clear all this up in the morning.
child: The shadows are going home. | They all live in the same place.
soldier: Lamp trimmed. Boots off. Everyone in who is coming in. | You have no idea how good those words are.
# hour.night 0.42 quiet
clerk: I have tried to find the shape of us in the wall up there. Two thousand, two hundred and twenty-two. | There is a patch, low on the left. I will not say that it is us.
poet: All those lights, and every one of them lit by itself. | Not one of them caught it from another.
worrier: It is so quiet that I can hear you thinking. | It is all right. I cannot make out the words.
mechanic: Look where two of the walls meet. There, where it thickens. | Whoever did that corner took some trouble over it.
mystic: Somebody went along the whole of the dark, trying it, piece by piece. | Those are the pieces that would not give.
skeptic: I counted the walls again. There are three. | I do not know why that should feel like being watched by a room.
child: What if we are on the inside of somebody's hat?
soldier: There is a side with no stars. We always put the new ones facing it. | It was not a kindness. I would like to go back, and swap places with them.
# sky.rain 0.36 quiet
clerk ~dry: It is raining on item four, item nine, and you.
poet: Rain has never once been late. It is just that we are often early.
mechanic: I like to hear it try every seam, and get nowhere. | We have a professional understanding, the rain and I.
skeptic: Listen to that. It is entirely pointless, and it has been doing it for a thousand years, beautifully. | I find it a great comfort.
soldier: Hood up. No. Leave it down for a minute. | You will want to have been rained on.
child: It is drawing circles on all the water, and then changing its mind.
# sky.fog 0.36 quiet
clerk ~dry: World, present. World, not proven.
poet: Now everything has to come up and introduce itself.
worrier: I have tied a string to the ramp. The other end is tied to me. | You are not tied to anything. I have thought about how to bring that up.
mechanic: You can smell the metal better, in this. Follow that, if you lose us.
skeptic ~dry: It is a relief, frankly. All that scenery.
child: If I shut my eyes it looks the same. | If I open them, you are in it. That is the difference.
soldier: Slow is smooth. Smooth is quiet. | And if a shape is standing still when nothing else is, then so do you.
# sky.storm 0.58 uneasy
clerk ~dry: Wind: yes. Rain: yes. Sky: under review.
poet: For half a second, everything had its real face on.
mystic: It is looking for the tallest thing that is not afraid of it. | Sit down.
mechanic: Something on the hull just rang. That is all right. | It is when it stops ringing.
soldier: Never mind the noise. The noise is after. | If you heard it, then it was somebody else's.
child: I am not scared. I am loud on the inside. That is different.
`);

export const merge = (...sets) => { const o = {}; for (const s of sets) for (const [k, p] of Object.entries(s)) o[k] = o[k] ? { ...o[k], entries: [...o[k].entries, ...p.entries] } : p; return o; };
