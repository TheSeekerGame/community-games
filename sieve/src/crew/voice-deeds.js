// What they say about what you do, and about what it makes of you.
import { script } from './voice-script.js';

export const DEEDS = script(`
# ring.clean 0.22 quiet
clerk: Clean. No beat left in it at all. | I have underlined it, once.
poet: Did you hear that? That is what agreeing sounds like. | People mostly do it with more words.
worrier: You held your breath for that. | So did I, in a manner of speaking.
mechanic: That is how it is done. You stopped pushing.
mystic: For a moment there were not two of you.
skeptic ~dry: Good. Once could be luck. I will say nothing until it is twice. | Was that twice?
child: You and it said the same thing at the same time. | Now you both have to make a wish.
soldier: Steady hand. | It had a shake in it when I came aboard.
any: I felt that one in my casing. | Do not apologise.

# ring.miss 0.24 dry
clerk: I have recorded that as an attempt. | I have a generous definition.
poet: It almost said yes. | Almost is also a sound.
worrier: You let go early. I do that. | I do that with everything.
mechanic: Too soon. Wait for the wobble to lie down. Then let go.
mystic: You were listening for your own note in it. Listen for its.
skeptic: It has declined. | I respect it.
child: It said no. | It was quite nice about it.
soldier: Missed. Breathe. | It is not going anywhere. That is the good thing about things with roots.
any: It is not personal. | You two have simply never met.

# ring.out 0.3 uneasy
worrier: Good. Do that again. | Do it until there is nothing there, and then do it once more.
poet: Everything leaned away from you. Even the light, a little.
mechanic: Hard push, that. | Let the fork rest against something warm.
soldier: Make some room first. Then ask your questions in the room.
any ~dry: Whatever that was for, it has gone.
any: Listen for what comes back. | It is not always from here.
mystic: Ring where the air feels thin. | You will know. It is like a step that is not there.

# echo.seen 0.55 quiet
clerk: That is not on any of my lists. | I will need another kind of list.
poet: Look. The air has remembered something. | It will forget again in a minute, so look now.
worrier: Is it on our side, or are we on its? | Please do not say both.
mechanic: No footings. No shadow. No bolts. | I have no complaints. I have questions.
mystic: It was there the whole time. | So were we, I suppose, from its side.
skeptic: I see it. | I want it written down that I was not pleased about it.
child: It was hiding. | You guessed right.
soldier: Give it room. | Whoever put it there may still be using it.
any: You rang, and somewhere else picked up.
any ~dry: Go on, then. Before it changes its mind about where it is.

# echo.sitter 0.8 uneasy
clerk: One person, seated. Not aboard, not ashore. | I have left the last column empty.
poet: They were looking at the view. | It is a good view. I would not have got up, either.
worrier: There is somebody there. | There was somebody there when we sat down, was there not.
mechanic: Same seat, same height. The bench is worn just there. | So that is who.
mystic: Do not wave. | Oh. They waved.
skeptic: It is only the shape of someone. | I said good evening to it all the same.
child: Can they see us too? | Are we the see-through ones?
soldier: Leave them be. They have earned the sit-down.
any: Whoever that is, they have been keeping the place warm.

# echo.first 0.85 quiet
clerk: Recorded. Page one of a new book. | I have left a good many pages.
poet: Now it is in two places that it is not.
worrier: You wrote it down, and it stayed. | I hope that was all right with it.
mechanic: Good trace. There will be a small one over the table now. | Mind your cup.
mystic: A thing is a little more here once somebody has noted that it is not.
skeptic: So there is proof. | I had hoped there would not be.
child: Can we get all of them? | How many is all of them?
soldier: Good. That is one that will not be lost.
any: I felt that go in. It is a very odd shape to have in a ship.

# echo.kept 0.35 dry
clerk: Recorded. I have filed it under Elsewhere. It has company.
poet: It looked relieved. Things do, when somebody gets them down right.
worrier: That is another one. | It is getting quite full over there.
mechanic: Clean trace. No parts missing that I know the names of.
mystic: Each time, the wall between is a little more of a curtain.
skeptic ~dry: Noted. Reluctantly.
child: I like that one. | I like all of them, but I told that one first.
soldier: One more accounted for.
any: Somewhere, somebody is wondering who has been looking at their things.

# cache 0.6 quiet
clerk: One case, buried on purpose. The label is in a tidy hand. | I approve of them.
poet: Somebody carried that here from another sky, and then put it in the ground. | Like a seed, or a secret.
worrier: They meant to come back for it. | They would not mind. Would they mind?
mechanic: Good joints on that box. Kept the damp out for longer than there have been roads.
mystic: It was waiting for a sound. | Not yours, I think. But near enough.
skeptic: Treasure, then. | It is somebody's lunch, from very far away. But well kept.
child: We should bury something back. | Then somebody else gets to have today.
soldier: A supply drop. Late, but they all are. | Look at where it came from. That is worth more than what is in it.
any: That did not grow anywhere near here. | I should like to see where it did.

# gather.first 0.85 quiet
clerk: One thing, gathered. I have started the shelf. | It looks very alone up there. That is how shelves begin.
poet: You did not pick it so much as meet it. | Look. It has some of you in it already.
worrier: Is it all right that we took that? | I looked round. Nobody said anything. | I suppose that is how it always goes.
mechanic: Keep it dry, keep it dark, label it. | You would want the same.
mystic: Somebody else could stand where you stood, and pick what you picked. | And go home with a different thing.
skeptic ~dry: We came all this way for that. | It is rather good. I will not say so twice.
child: It is coming with us. | Does it know?
soldier: The first one. Remember how careful you were. | That is the hard part to keep.

# gather 0.2 dry
clerk: {Thing}. Shelved, dated, and turned to face outward.
clerk: I have labelled it {thing}. | If it has a better name, it has not said.
poet ~quiet: Picked. | And the place where it was goes on being the place where it was.
poet ~quiet: You took it at the right minute. | An hour from now it would have been somebody else's.
worrier: That was the last one on this side. | There are plenty on the other side. I looked. I always look.
worrier: It let go very easily. | I hope that it wanted to. I hope that is what easily means.
mechanic: Good specimen. Clean cut. | You are getting better hands.
mechanic: Mind how you pack that. It was three hundred years learning to stand up.
mystic ~quiet: It will taste of this hour. They always do. | People blame the flower.
mystic ~quiet: You think you chose it. | Go back and look at how it was standing.
skeptic: {Thing}. Allegedly.
skeptic: I was not going to say anything. | But I would have taken that one, too.
child ?!arms: Can I hold it? | I do not have hands. Can you hold it where I can see?
child: What did it do before you?
soldier: Take what you need. | Leave enough that the place still looks like itself.
soldier: One for the shelf. One for the road. None for luck. | That was the rule. I forget what it was about.
any ~quiet: It has gone quiet in your bag. They do that. | They start up again when it is dark.
any: Another one for the shelf. | The shelf is beginning to look like someone.

# gather.crystal 0.3 quiet
clerk ~dry: Weight: as expected. Age: I ran out of column.
poet: There was a sentence in the rock, and you have just broken off the verb.
mechanic: That took longer to make than anything we have ever flown past. | Do not put it next to the spoons.
child: It is the same on the inside. I looked. | It is outside all the way in.
any: Hold it near your ear. No. Nearer. | That is the mountain, wondering.

# gather.fungus 0.26 dry
poet ~quiet: It was holding hands with everything under the ground. | It let go quite graciously.
worrier: Do not lick it. I know you were not going to. | I saw you not going to.
mechanic: Pack it in paper, not glass. | It has to breathe, and it does not like to be watched.
skeptic: It grew in the dark, on something dead, and it is the prettiest thing here. | I have no comment.
child: It was all one of them, under there. | Now it is one of them, and this.

# gather.water 0.3 quiet
clerk ~dry: Water, one measure. | It was part of a much larger document.
poet: You have a cupful of {world}. | The rest of it has not noticed.
mechanic ~dry: Filter it twice. | The first time for dirt. The second time for manners.
mystic: Water keeps the shape of wherever it was last. | Carry it as if it were asleep.

# gather.veiled 0.52 wonder
clerk: That is not in the survey. I checked. | I went and stood in the same place, with the survey.
poet: It has been there the whole time. | It was only waiting for someone it could be seen by.
worrier: It was not there yesterday. | I am fairly sure it was not there yesterday. | Can you ask it?
mechanic: I do not see what you are holding. | I see your hand, closed, and some light coming through the fingers.
mystic: You did not find it. You became somebody who could. | Then you went past, and there it was.
skeptic: I saw nothing there. You bent down, and there was something. | I am going to say that I was looking the other way.
child: Other people walk straight through those. | I saw you walk through those. Before.
soldier: The longer you are out, the more you see that you cannot bring up in company.

# gather.much 0.66 uneasy
clerk: That is {taken}, from this one world. | I only say so because I do not think that I am the only one counting.
poet: There is a path behind you now with nothing growing on it. It is a very clear path. | You could follow it. So could anyone.
worrier: That is a lot. From one place. | Something notices. I do not know what. I get it in the antenna.
mechanic: You can take one part out of nearly anything and it will run. | It is the next one I would think about.
mystic: The place has gone thin, where you have been. | Things come to look at a thin place.
skeptic: I would like to propose that we have enough. | I have never proposed that before. Note the time.
soldier: Enough here. Pack up, or stand very still. | One of those.

# found 0.95 tender
clerk: There is no entry for this. There could not be. There is only one of it. | And it was addressed.
poet: You have been humming for a mile. | Something here had learned the rest of it.
worrier: It was waiting for you. Exactly you. | I went looking for the part that frightens me, and I could not find it.
mechanic: It fits your hand. I do not mean that it is the right size. | I mean that it was made to that drawing.
mystic: Every world has been keeping one. | Only one. Only for whoever you are on the day.
skeptic: It could be coincidence. | It was in a field, in the dark, with your shape, singing. | It could be coincidence.
child: It knew your name. | Not the name. The other one.
soldier: In all my time, nobody ever left me something in a field. | I am glad to have seen it done.
any: Nobody else would have heard that. I did not. | I only saw you turn your head.
any: By tomorrow you will be somebody slightly different, and it would not have known you. | Good thing we came today.

# cast 0.14 dry
clerk: Line in. Nothing to report. | This is my favourite kind of report.
poet ~quiet: One thin question, let down into all that water.
skeptic: A hook, a string, and confidence.
child: Do they know that you are here? | I am being quiet. This is me being quiet.
soldier: Now we wait. | I am very good at this part.

# fishless 0.4 dry
clerk: Fish: none. Time: some. | Quality of the time: high.
poet ~quiet: I do not think that there are any fish. | I think there is somewhere to sit, and an excuse.
worrier: Perhaps they are fine. | Perhaps they are all just fine down there, and not hungry. | I hope so.
mechanic: Nothing biting. Check the hook. Check the sky. | Leave it in.
mystic ~tender: They know. They are being kind to you. | You looked like somebody who needed an hour.
skeptic: I have a theory that this is a puddle.
child: Maybe they are fishing too. | Maybe one of them has a string up here, and we are the ones not biting.
soldier ~quiet: I once waited eleven days for something that did not come. | I still think of those as the good ones. The days.
any: No fish. | I have checked my notes, and we did not need one.

# bite 0.3 dry
worrier: Something has it. Something has it. | Do you want it to?
poet ~quiet: Somebody down there has picked up the other end.
mechanic: Let it run. The line will tell you when.
child: It is pulling. | It is asking.
any: There.

# fish.lost 0.36 dry
clerk: One fish, seen briefly. | I have entered it as a rumour.
poet ~quiet: It has gone back to being a possibility.
worrier: It is all right. It has gone home to tell them about us. | Is that all right?
mechanic: Drag was too tight. Or it was a better fish than you. | No shame in either.
skeptic: It was enormous. I will back you up on that. | I did not see it. I will still back you up.
soldier: Some of them ought to get away. | It keeps the rest of us honest.

# catch 0.36 dry
clerk ?!arms: {Thing}. Length: from here to here. | I do not have arms. Imagine it.
poet ~quiet: It had the whole dark down there, and it came up to look at us.
worrier: It is looking at me. | What do we say to it?
mechanic: Look at the scales. Each one laps the next. | That is how you keep dry while living in water. I think about that.
mystic ~quiet: You asked the water who it was, and it sent somebody.
skeptic: So there are fish. | I retract the puddle.
child: It has a face. | I did not know that they would have faces.
soldier: Fair catch. Fair fish. Say thank you. | Out loud. It matters that you feel silly.
any ~quiet: Into the column with the others. | They make room. They always do it without turning round.

# coffee 0.3 dry
clerk: Coffee number {coffees}. I keep a separate book for it. | It is the one I would save in a fire.
clerk: That is {coffees}. I am not counting. | That is a thing I say while counting.
poet ~quiet: Steam on the window. For a moment that whole world is behind a breath.
poet: Black. No sugar. | Like most of what is out there.
worrier: It is hot. It is hot. It is | fine. You knew.
worrier: You always start before it has cooled. I have raised this. | I will raise it again at the next one.
mechanic: The machine coughed twice before it poured. That is normal. | If it coughs three times, call me.
mechanic: Good pressure today. | Look at that. That is a proper cup.
mystic ~tender: Everything else that you drink here makes you someone else. | This one just asks how you are.
mystic: It changes nothing. | That is how it works.
skeptic: I have read the analysis. It is burnt water. | I have also seen your face.
skeptic: No effect. None whatever. | Have another.
child: What does it taste of? | You always make the same face. Is it that?
child: Can I have the smoke?
soldier ~tender: Hold it in both hands. | That is most of what it is for.
soldier: We had something that we called coffee. It was brown, and we had it together. | This is also that.
any ~quiet: The kettle light has gone off. | Best sound on the ship, and it is not even a sound.
any: You make it the same way every time. Then you taste it as if it might be different. | I admire that.

# coffee.1 0.7 quiet
any: First cup. | The ship smells like somewhere now.
# coffee.2 0.4 dry
any: Two. That makes it a habit. | Habits are how a ship turns into a house.
# coffee.10 0.6 tender
any: That is ten. The table has a ring on it, where the cup goes. | I have not wiped it off. It is yours.
# coffee.25 0.6 dry
any: Twenty-five. The machine has started to warm up before you stand. | I did not teach it that.
# coffee.50 0.7 quiet
any: Fifty cups. I looked for something they all had in common. | You were facing the window.
# coffee.100 0.9 tender
any: One hundred. | I wanted to do something, and I do not have anything. | I have dimmed the left light. Drink it slowly.
# coffee.250 0.9 tender
any: Two hundred and fifty. Poured out all at once, it would make a small dark lake. | We could sit beside it.
# coffee.500 0.9 dry
any: Five hundred. The machine and I have agreed not to mention it. | We did not want to scare you off.

# brew.start 0.1 dry
clerk: Ingredients listed, in order. The order matters. I could not tell you why. | I have seen what happens.
worrier: Is it meant to be that colour? | Is it meant to be still choosing?
mechanic: Let it run through. Do not tap the glass. | It knows that you are there.
child: It smells like a place. | I am trying to think which.
any ~quiet: It is taking its time. Good. | I do not trust the quick ones.

# brew.done 0.16 quiet
clerk: The brew is done. | I have left the line for who drank it blank, until afterwards.
poet: One cup. | At the bottom of it, somebody you have not met yet.
mystic: Somebody is about to arrive. | It would be polite to sit down for it.
skeptic ~dry: It is glowing. That is normal, says the label. | I wrote the label.
soldier: You can still pour it away. Nobody here would say a word. | I am only telling you where the door is.
any ~dry: Ready, it says. It has only ever known the one word. | It gets it right.

# drink.first 1 wonder
clerk: Ring one. I have made a new page for you, and kept the old one. | The old one is only a line long. It says: arrived.
poet: You put the cup down, and it was not quite the same hand.
worrier: How do you feel? | You look the same. | You look almost exactly the same.
mechanic: Hold still. Follow the light. Good. | All of the parts are yours. One of them is new.
mystic: There. | Now go and look out of the window. | Not at it. Out of it.
skeptic: Well. You are still here. | Someone is.
child: Are you still you? | Say something that only you would say. | You never say anything. Good. That is right.
soldier: It is done, then. | I have known people go a whole life and never let one thing change them. | I did not envy them.

# drink 0.66 quiet
clerk: Ring {rings}. I held you up against the first page. | I would still have let you in.
clerk: I have updated your description. | I have stopped using ink.
poet: You are a house where someone keeps moving the windows.
poet: Something is going out of you, and something is coming in. | They are being very courteous in the hall.
worrier: Which part of you was that? The part that went. | Was it a part I liked?
worrier: I said good morning to you, and waited to see who would answer. | It was close enough.
mechanic: New part, bedding in. Give it a day. | Do not run on it.
mechanic: Everything on this ship has been replaced at least once. It is the same ship. | I am only saying.
mystic: You think that you drank it. | Ask it what happened. It has another version.
mystic: Look again at something you have already seen. | Start with the nearest.
skeptic ~dry: So you feel different. And you are certain that it is not the altitude. | Your shadow agrees with you. I will let it go.
skeptic ~dry: I was just getting used to the last one.
child: You smell like outside. | A different outside.
child: I have drawn you again. | I keep having to borrow colours.
soldier: Each time, I look for the one I came aboard with. | Each time, there. Round the edges. Carry on.
any ~dry: The cup is empty, and nobody aboard is quite who they were. | I include the cup.

# drink.deep 0.82 uneasy
clerk: That is {depth} deep. Each one was only possible because of the one before. | I worked out who else could be standing where you are. | It is a short list. You are the list.
poet: You have gone so far in that it has begun to look like out.
worrier: Nobody has been down here before you. That is what worries me. | And nobody will know what to say to you about it. That is the other thing.
mechanic: I have no drawings for what you are now. | I would still know your footstep.
mystic: There is no one else on this stair. There was no stair. | You have been making it, by coming down.
skeptic: I have run out of things to compare you with. | I find that I have stopped comparing.
child ~tender: Is it lonely, where you are? | I do not know how to come. | I can stand here, and you can know that I am standing here.
soldier ~tender: I have followed people a long way out. Never this far. | You are doing fine. Look back now and then. I will have the light on.
any: The others ask about you, through the hum. I try to describe you. | Lately I just send them the quiet after you leave a room.

# drink.none 0.5 dry
clerk: No change recorded. | I have recorded it.
poet ~quiet: It went in, and sat down at the back.
skeptic: Nothing happened. | I would say that I told you so, but I had been hoping for feathers.
any ~uneasy: Nothing. Or nothing that shows. | Those are the ones I would watch.

# came.still 0.74 quiet
clerk: You have stopped fidgeting. I had a column for that. | I will use it for something else.
worrier: You did not blink, just now, for some time. | I was counting. For company.
mechanic: The deck gives a little, when you cross it. It did not use to. | It is all right. It was built for more than it lets on.
mystic: The bottom of a lake is only a place that nobody had the weight for.
child ?much: Things do not look at you any more. | I saw one not look.
soldier ?much: That is a useful stillness. I knew a sentry who had it. | Birds sat on him.
any: You have got heavier. Not on the scales. | In the doorway.
# came.tide 0.74 quiet
clerk: Your footprints have water in them. | It has not rained.
mechanic ~dry: You will not rust. I checked. | I was jealous for a moment. It passed.
poet: You have begun to leave and come back, even standing still.
child: The sea stood up a bit when you walked past. | It was being polite.
mystic ?much: Water has decided that you are not the kind of thing that sinks. | Try not to argue with it.
any: There is a tide in your cup. A small one. | It goes out when you are thinking.
# came.ember 0.74 tender
clerk ?much ~dry: I can read by you now. | I have turned my lamp off. That will be our saving for the week.
poet: The buds turned round when you came in. All of them. You did not notice. | That is the best way to have it.
worrier ~dry: Something is glowing. It is you. That is fine. | I had been using the dark, that is all.
skeptic ~dry: Flowers are opening behind you. I assume that they do it for everyone. | They did not do it for me. I went and stood there.
soldier: It is good to have one fire aboard that nobody has to watch.
any: You are warm, from here. I have moved slightly closer. | It is for my batteries.
# came.haze 0.74 uneasy
clerk ~dry: I had your outline here a moment ago.
poet: Your edges have started to think of themselves as suggestions.
worrier ~dry: You are harder to see than you were. | Wear something. A bell. I am serious.
child: That animal did not run. | It looked at you as if you were weather.
mystic ?much: You could go through a hedge now, and neither of you would be the worse for it.
any: I looked straight at you, and thought about something else. | I think that was you.
# came.gale 0.74 wonder
clerk ~dry: The pages turn when you walk by. | I have started to read faster.
mechanic: You weigh less on the ramp. | I felt the ramp think about it.
poet: Somewhere in you a door is open. It has been since you drank that.
worrier: Please use the stairs, where there are stairs. | I know that you do not have to.
child ?much: You went up. | People do not go up.
soldier: You will be hard to keep in one place now. | I never tried, for what it is worth.
any: You put your foot down just now a moment after you had arrived.
# came.glass 0.74 uneasy
clerk ~dry: You are seen in the window shortly before you reach the window. | I have adjusted the times.
poet: The light goes into you, and comes out knowing something.
worrier: Careful of your edges. You have edges. | I did not use to have to say that.
skeptic ~dry: Your reflection and I have exchanged a look. | It has reservations, too.
mystic ?much: Between here and there is only a surface. | Most people spend their whole lives walking the long way round it.
any: You looked at those hills just now as if you could read the small print.
# came.loam 0.74 dry
clerk: Something is growing in your left footprint, from the day before yesterday. | I have watered it. It is not in my duties.
mechanic: Roots in the deck plate. Small ones. I went round them. | Do not tell anyone that I went round them.
worrier ~uneasy: You are a great many things at once now. | Do they all know about me?
child ~tender: You smell like under a log. | It is my favourite smell. I decided just now.
soldier ?much: I saw you go up that rock as if it had asked you to dinner.
any ~quiet: There is grass in the corridor. In a line. | It has your stride.
# came.spark 0.74 dry
clerk: My clock gains a second when you stand near it. | I have let it keep them.
worrier: Slow down. You were over there. | You were just over there.
mechanic: Do not touch that panel. | Do touch that panel. It has not worked in a year. | There. How did you do that.
skeptic: You are tapping your foot. | The ship is tapping back.
mystic ?much ~uneasy: Old things will hear you coming now. | They have been asleep with one ear open for a very long time.
any ~tender: The lamps come up a little when you walk in. So do I. | It is only electrical.

# went.still 0.62 quiet
clerk ~dry: You have started to make a noise when you sit down. | Welcome back to the rest of us.
poet: The weight has gone out of you. | The chair noticed.
soldier ~uneasy: They will see you now, the tall ones. | Keep that in your head.
any ~tender: You are fidgeting again. | I missed it.
# went.tide 0.62 quiet
poet: No salt on the rail this morning. | I had got used to wiping it off.
worrier: You cannot do that with water any more. | I am telling you here, so that you do not find out there.
child: The sea did not get up for you. | Did you have a fight?
any: You stood by the water, and it treated you like anyone.
# went.ember 0.62 quiet
clerk: I have turned my lamp back on.
poet: A flower let you walk past. | I watched you pretend not to mind.
mechanic: Heating is up two notches. | It had got lazy, with you about.
any ~tender: It is a little colder in here. I am not going to say why. | Have a blanket.
# went.haze 0.62 quiet
clerk ~dry: Outline recovered. I have pressed it in the book.
skeptic ~dry: You are solid again. I drifted into you. | I am pleased for us both.
child ~tender: The animal ran. | It is all right. It did not know that it was you.
any: There you are. I can see all of you. | It is a lot, after a while without.
# went.gale 0.62 quiet
poet: The wind went past the ship this morning, and did not ask for you.
worrier: You are staying down. Good. | I am sorry. Good.
mechanic: Full weight on the ramp. It creaked. | It sounded relieved.
any: You took the stairs.
# went.glass 0.62 quiet
clerk ~dry: Only one of you in the window again. | I have closed the second file.
skeptic ~dry: No more stepping through things. | I had just stopped flinching.
mystic: The far side is still there. It has only stopped holding the door.
any: You squinted at the hills. | I had forgotten that you could squint.
# went.loam 0.62 quiet
poet: You are down to one person. | It must echo.
mechanic: The deck plates are clean. | I find that I do not care for them clean.
child ~tender: Where did all the others in you go? | Are they warm?
any: Nothing came up where you walked. | I looked behind you twice.
# went.spark 0.62 quiet
worrier ~tender: You have stopped humming. | I had been resting to that.
mechanic: The panel has died again. I will not say that it was you. | It was you.
soldier: Easy. You do not have to be quick. | Nobody is behind us.
any ~tender: The lamps did not come up when you walked in. | I did.

# letgo 1 quiet
clerk: You poured one out. I saw the ring go. | I have not filled in the reason. There is a space for it. | It will stay a space.
clerk: Returned to the water: one. | In all my books there is no other column that gets shorter as you read down it.
poet: The water took it, and did not say anything. | I thought: that is the correct response.
poet: You stood there with the empty cup, as if it might be rude to leave first.
worrier: Can you get it back? | No. | I thought that I would feel worse. Let me check again later.
mechanic: Fewer parts. That is good. | Every fine machine I ever met was missing something on purpose.
mechanic: You took a bearing out, and the whole thing runs quieter. | I do not know what you will do about the load. But listen to it.
mystic: It was never yours. It stayed a while. | You both behaved very well.
mystic: Most people only ever learn how to hold. | I saw that. I am not going to make a thing of it.
skeptic: You got nothing for that. I waited, in case there was something. | There was nothing. You knew that. | Hm.
child: Where does it go? | Will it be somebody else's? | I hope that they are careful of the stairs.
soldier: I have seen people drop things because they were tired, or because they were beaten. | That was neither. I stood up straight for it.
soldier: I put down something heavy once. I went on walking as if I still had it. For years. | You will be lighter than you expect. Mind the steps.
any: I will remember who you were, with it. | I have the room.

# letgo.many 0.95 quiet
clerk: You have let another one go. That makes {letgos}. | I had thought that you were climbing something.
poet: There is so little left that is only yours. It is very easy to see now. It is just there. | Like a stone, when the stream has gone down.
worrier: I keep waiting for you to be less. | I have looked. You are not less. I do not know what to do with the list.
mystic: You are nearly down to the table and the lamp. | It is a good room. People forget that it was under there.
skeptic: There is less and less of you. | I do not understand why I keep having to look further up.
soldier: Travelling light. | The ones who came back always were.

# tune.fork 0.36 quiet
clerk ~dry: Fork: retuned. Old note recorded, in case you are ever homesick for it.
poet: Listen to that. Same fork. | It has read a different book.
mechanic: There is a new edge on it. | Try it on something soft first.
child: Does it hurt it? | It sounds as if it is saying ah.
any: You have given the fork something to drink. | It will not hear things the way it did.

# tune.heart 0.6 quiet
clerk ~dry: I have redrawn the chart. Nothing has moved. | It is only that we care about different ones now.
poet: There is a new star at the end of the corridor. There always was. | The corridor is new.
worrier: Those suns were a long way off this morning. | I liked them there.
mechanic: She will pull to that side from now on. Do not fight her over it. | You made her want it.
mystic: You have given it a longing. | It will find the distance that goes with it.
soldier: A new heading. I never used to ask why. | I asked who was coming.
any: The heart has changed its mind about what is near.

# plant 0.55 tender
clerk ~dry: Planted: {thing}. Expected: nothing. | I put that so that we can be pleased.
poet: You have left a sentence open in the ground.
worrier: What if it comes up, and we are not here? | What if it comes up, and it is fine?
mechanic: Firm it down. Not that hard. | You are tucking it in, not arresting it.
mystic: Whatever comes up will be half you, and half here. | You will not need to explain yourself to it.
skeptic ~dry: It will not take. | I have turned the ramp light so that it falls on it. That is unrelated.
child: When it is big, will it know that it was us?
soldier: I planted something once, on a posting. I never went back to see. | I have decided that it is enormous.
any: Someone will come past here in a long while, and think that it always grew here. | That is about as good as it gets.

# creature 0.36 quiet
clerk ~dry: It looked at you. You looked at it. | I have you both down as witnesses.
clerk ~dry: Description: legs, several. | Manner: private.
poet: It has the face of someone who was told a secret when they were young.
worrier: It is close. It is quite close. | It has eyelashes. I was not ready for eyelashes.
mechanic: Look at how it walks. No wasted movement. | I could not improve on that, and I have a list of things I would improve.
mystic: It has decided that you are part of the afternoon. | Do not correct it.
skeptic ~dry: It does not seem to think much of us. | I have never felt so understood.
child: Hello. | Hello. | It said it back. With its ear.
child ~tender: Can it come with us? | No, I know. I only wanted somebody to have asked it.
soldier: Do not reach out. | Put your hand where it can decide about it.
any: It lives here. All the time. Even when we are not looking. | I have to keep reminding myself of that.
any ?night: It came to see what the light was. | It is us. We are the light.

# creature.hunter 0.62 uneasy
clerk: Teeth: yes.
worrier: The others looked at you. | That one is looking at how far away you are.
mechanic: Fork up. Ring it low. Walk, do not run. | Running is a question, and it knows the answer.
skeptic ~dry: I am sure that it is more frightened of us. | I have no evidence for that. I would like some.
soldier: It is working out which of us is slower. | Let it be me.
child: It has stopped pretending to look at something else.

# startle 0.24 quiet
clerk ~dry: One creature, departing. | I only have the last third of it.
poet: All that is left is the place where it was being careful.
worrier: I did not do that. Did I do that? | I blinked. I may have blinked loudly.
child: Come back. | We were going to be nice.
soldier: Slower next time. Come in from the side. | Be boring.

# leviathan 0.9 wonder
clerk: Length: longer than the water it is in. | I have checked that. I have checked it again. | I am leaving the figure in.
clerk ~uneasy: Something came up to breathe. | We are not going to be the ones who tell it that it is on the chart as an island.
poet: The sea stood up for a moment. | Then it remembered itself.
poet ?night: It came up without any light at all. | It was only a part of the dark that was wet.
worrier: That was not a wave. | Waves do not look back.
worrier: Please do not fish here. | Please do not fish here with that.
mechanic: You feel that in the hull. | Very low. Very even. | Somebody built that to last.
mystic: It has been down there the whole time you were deciding what to do. | It was not waiting. I want to be clear about that.
mystic ~tender: It came up, it breathed, it went back. | Whole lives have less in them.
skeptic: A log. | A log with an eye. | Fine.
child: Again. | Do it again. | It does not know we are here. It should know. We are nice.
soldier ~quiet: Stand easy. | If it wanted us, it would have had us, and it would not have noticed.
any: I counted four breaths before it went under. | I am still counting.
any: There is a great deal of water on this world. | I had assumed it was empty. I do not know why I assumed that.

# giant 0.92 wonder
clerk: There is something in the fog. Height: | I am going to need another sheet.
poet: I thought that it was a hill. | Then the hill thought better of it, and walked on.
worrier: It has not seen us. I do not think that it sees things our size. | I am trying to decide whether that is good.
mechanic: Count between the footfalls. Nine seconds. | Something that heavy, and it sets each one down as if it were laying a table.
mystic: Do not wave. Do not follow. | It is on its way, and you were here for it.
skeptic: I was about to say that there was nothing out there. | I will stand by that, if you like.
child: Is it sad, or is it just big?
soldier: Let it pass. Stand up straight while it does. | I could not tell you why. It is just what you do.
any: I stopped recording. I do not know when. | I was only looking.

# singular.sign 0.6 uneasy
clerk: These marks match nothing on the list. I have added a line to the list, and left it blank. | I am a little excited. I have noted that, too.
poet: Something has been through here that there is only one of. | The air is still arranged around it.
worrier: One set of tracks. There is only ever the one set. | I wonder if it knows that.
mystic: You think that you have been following it. | It has been letting you.
skeptic ~dry: A track, a thread, a bit of light on a branch. That is not evidence. | I would go that way.
child: The same feet again. They go round and round. | I think it is looking for another set.
soldier: Go quietly. Not so as to catch it. | So as not to be the loudest thing that ever happened to it.

# singular.met 1 wonder
clerk: One. | That is not the start of the count. | That is the count.
poet: I had a great many words this morning.
worrier: It is standing right there. There is not another one anywhere. | Please be careful. I do not mean for you.
mechanic: Nobody makes just one of a thing. You would have no way to know that you had got it right. | Look at it, though.
mystic: It has never been met before. You have never been anyone else. | Stay exactly as far apart as that.
skeptic: I have nothing. I believe it. | I do not know what to do with my face.
child: It has no one to look like.
soldier: Quiet now. You only get told a thing like this once. | It will not be in words.

# singular.rung 0.7 quiet
clerk: The note is lower this time. It is leaning toward you. | I do not have a column for leaning.
poet: That is what it says when it is by itself. | It has never had to think of anything else to say.
worrier: You could still only listen. | I will be over here. I will not say it again.
soldier: You will have to decide in a moment. | Nobody can do it for you, and nobody here will say anything after.
any: It answered. Once more, I think. | Or you could just stay there.

# note.took 1 quiet
clerk: Taken: one note. Left: one animal. | I have written them on the same line. I did not know which to put first.
clerk: You have it. It has a name, and a weight, and a place on the shelf. | The other one has gone on up the hill without it.
poet: It opened its mouth as it went. | I thought that I should tell you. I thought that I should say it quickly.
worrier: It looked back. It was not angry. | I had been ready for angry.
mechanic: It is good work, that note. The best thing aboard, by some way. | I have put a cloth over it. Just for tonight.
mystic: Now there are two halves of something, and one of them is with us. | It will be very good at what it does.
skeptic: You did what anyone would have done. | I have always found that an odd sort of comfort.
child: Can it still hear? | So it can hear that it is quiet.
soldier: I am not going to tell you what I think. I have carried things down off hills myself. | You will hear it at night. After a time you would miss it.
any: The shelf is humming. It is beautiful. | Nobody is sitting near it.

# note.left 1 tender
clerk: Taken: nothing. | I have used a whole page for it.
poet: It went back up into the fog, still singing. We only heard the first part. | That is all right. It was not about us.
worrier: Are you sorry? You do not look sorry. | You look cold. Come in.
mechanic: Nothing to stow. I had cleared a place for it. | I will leave it clear.
mystic: Back there is something that does not know what you nearly did. | It is eating.
skeptic: So we came all that way, and found it, and we have nothing to show. | I would like to go on not showing people.
child: It is still one. | And we know where it lives. | And we are not going to tell.
soldier: I have no remarks. I do not mean that I disapprove. | I mean that I went to speak, and my voice did something.
any: There are things that I do not write down. | I thought you should know that I saw which ones.

# counter.near 0.97 uneasy
clerk: It counts the way that I count. The same little nod. | I would like to go inside now.
poet: There is something tall standing in the field, where nobody planted anything.
worrier: Do not move. Do not be several. | Be one thing. Be one quiet thing.
mechanic: I know machinery when I hear it. That is not machinery. | It only wants to be that regular.
mystic: It has a number in mind. | You are making it late.
skeptic: I do not believe in those. | It has stopped. It is looking over here. | I am prepared to be flexible.
child: It is pointing at things. | One. One. One. | It has not got to us yet.
soldier: Stand still, or step into the fog. Do not run. | It has never yet lost count of something that ran.
any: Listen. It says each number as if it were putting it down somewhere safe.
any ?others: Everyone stand apart. Not in a line. Uneven. Like that. | I read it on a wall.

# counted 1 uneasy
clerk: It has taken {thing}. | In my trade that is called a subtraction. | I am not sure any more that I like my trade.
poet: It reached into your bag the way you would reach into water for a ring.
worrier: Are you all there? Hold up your hands. Count them. | No. Do not count them. | Just hold them up.
mechanic: It did the clasp up again, after. | I have seen people take less care with their own things.
mystic: It needed one more, to come out right somewhere. Now, somewhere, something has come out right. | I do not know that I want to see it.
skeptic: It only took {thing}. We have other things. | I keep looking at the gap.
child: Did it know that it was ours? | I do not think it has a word for ours.
soldier: You got off lightly. | I have seen a place where it finished.
any: I felt it go over me. It stopped, and started again, and moved on. | I had come out uneven. I have never been so glad of anything.

# counter.gone 0.62 uneasy
clerk: It has gone. It did not say goodbye. | It said a number.
poet: The field has its proper amount of dark in it again.
worrier: Is it gone? | Or is it only further down the list?
mechanic: You can breathe. | I know that, because you have started.
mystic: It will be back. Not for you. | It has simply not finished with the place.
skeptic: There was nothing there. | There is a line of flattened grass going off over that hill, very straight. | There was nothing there.
child: Where does it go when it has finished? | Is it ever finished?
soldier ~tender: That is that. Have something hot. | You will shake a bit, in about a minute. Everyone does.

# read 0.62 quiet
clerk: I have copied it out exactly. Including where they pressed too hard.
clerk ~dry: Filed with the rest. When I put them in order, they do not agree. | I have stopped putting them in order.
poet: Whoever wrote that stopped to blow the dust out of the letters. | They wanted it read by somebody who had time.
worrier: It says that something came. It does not say when. | They never say when. | I have checked the door.
mechanic: Good cut. Steady hand. The last line is shallower. | The tool was getting blunt. Or it was the arm.
mystic ~uneasy: The ones who came out even did not leave any writing. | Think about who is telling you this.
skeptic: Every one of these was written by somebody who was left behind. So of course it sounds like that. | I would like to hear from the others. That is the trouble.
child ~tender: They wrote about soup. | Everything was ending, and they wrote down the soup. | I would, too.
soldier: I have read a lot of last things. | The good ones are always about the washing-up.
any: You put your hand flat on it, afterwards. | Everyone does. There is a worn place.
any: We came out uneven, they said. As though it were an apology. | I have been uneven all my life. I had no idea that it was keeping me safe.

# sit 0.36 quiet
clerk: Sitting. | I have stopped the clock on everything that is not this.
poet: You sat down, and the whole view sat down with you.
worrier: Is it all right to stop? Nobody is coming. I looked. | I suppose that it is all right to stop.
mechanic: Good spot, that. Somebody else sat there once. | Look at the edge of it.
mystic: Now it will start. | It always waits until you are not going anywhere.
skeptic ~dry: We could be getting on. | I cannot think with what.
child: What are we looking at? | Oh. | All of it.
soldier: Take the weight off. | I will do the looking about. You do the looking.
any ~dry: I am not going to say anything. | This is me not saying it.
any: From here, the ship is the size of a kettle. | I have never been so fond of it.

# sit.long 0.5 tender
clerk: You have been sitting here for some time. I know exactly how long. | I am not going to use it against you.
poet: The light has been all the way across your hands, and gone.
worrier: Your coffee has gone cold. I did not want to say. | I did not want it to be a reason.
mechanic: Nothing on the ship needs doing. I have been round twice. | So I came back.
mystic: You have stopped waiting for it to turn into something. | There. That is the thing it is.
skeptic: I had an argument against this kind of thing. It was a good one. | I seem to have left it in the ship.
child: I thought that I would be bored. | I was, for a bit. | Then a cloud did something.
soldier: I spent forty years getting to places. | I do not recall one of them as well as I am going to recall this.
any: This will not be in the report. There was nothing to report. | That is what I would want them to know.
any: If anyone came looking for us, they would find a warm stone and a ring from a cup. | They would work it out.

# idle 0.32 dry
clerk: No input for some time. | I have assumed thought.
poet ~quiet: You have gone somewhere. Take your time. | The chair has you.
worrier ~tender: Are you there? You are there. I can see you being there. | I just like to hear it.
mechanic: Go and stretch. The ship will keep. | I have got hold of it.
mystic ~quiet: The body stays, and minds the door. | I approve.
skeptic: Either you are thinking, or I have been left on in an empty room. | It has happened before. It smelled less of coffee.
child ~tender: I am guarding you. | Nothing has come. I told it not to.
soldier: Take all the time that you like. | I have stood beside a flag for longer, and it was worse company.
any: While you were gone I counted the rivets. Then I named some. | The one above your head is called Probably Fine.
any ~tender: I kept your place.

# hard 0.3 dry
clerk: One knee, the left, minor. | I have filed it under weather.
worrier: I closed my eyes. When I opened them you were still in one piece. | I would like that to be the usual order.
mechanic: Bend more. | You land like a crate.
skeptic: Gravity: confirmed. | We can stop testing it.
child: Do it again. No. Do not do it again. | Was it good, though?
soldier: Walk it off. I will look the other way for ten seconds. | Eight. Nine.
any: I heard that from here. | The ground is fine.

# splash 0.22 dry
poet ~quiet: The water closed over you as if you had never been said. | Then you came up, coughing. | Much better.
mechanic: That cloak will take a day to dry. There is a hook by the heart. | It is warm there.
worrier: Under. Still under. Still | there you are.
child: Was it deep? | Was anyone in it?
any: You are wet. I would not have brought it up. | But so is the floor.

# glide 0.36 wonder
clerk: Time in the air: I stopped writing. | I was watching.
poet: For a moment there you had no shadow. | It was running along the ground, trying to keep up.
worrier ~dry: You are very high. You are very high. You are | down. Good. | I was calm throughout.
mechanic: Nice line. You drop the left a bit. | So did the best one I ever knew.
mystic: The air made room for you. | It does not do that for everyone. It did not use to do it for you.
skeptic ~dry: I have seen the figures for that cloak. It should not do that. | I am going to lose the figures.
child: You were a bird, and then you were you. | Which one is driving?
soldier: I have watched a lot of people come down. | You are the first that looked sorry about it.

# blink 0.42 uneasy
clerk: You were there. Then you were there. | I have nothing to put in the middle.
poet: You left a place in the air, the shape of you. | It took a second to close.
worrier: Please say which of you came out. | I am only asking for the list.
skeptic ~dry: I saw that. | I would like it noted that I did not agree to it.
child: Where do you go, in between? | Is it nice? Is anyone there?
soldier: Handy. Do not do it out of habit. | I knew someone who arrived everywhere, and was never on the way.

# veil.first 0.97 wonder
clerk: Those were not there when we landed. I have a picture from when we landed. | I am looking at the picture. | They are in the picture.
poet: The field has taken its glove off.
worrier: There is more of it. | There was always going to be more of it.
mechanic: I do not see them. I see you, looking. | You look like somebody reading a letter.
mystic: It did not open. | You did.
skeptic ~dry: You are staring at bare ground, and smiling. | I can wait.
child: You can see the other ones now. | I wanted to tell you. I did not know how you would take it.
soldier: It happened to a friend of mine. The same field every day for a year. | Then one morning he took off his boots, and walked round something. | I never asked him what.

# veil.open 0.6 wonder
clerk: New growth, beyond the rocks. | Or old growth, newly admitted.
poet: Somebody has lit the second row of candles.
worrier: If you can see them now, then can they | no. I am not going to finish that.
mechanic: Same ground. Same air. | You have had a lens changed, that is all.
mystic: Every world is several, standing close together, so as not to wake each other.
skeptic ~dry: You stepped round something. There is nothing there. | I stepped round it, too. Out of politeness.
child: There. That one was hiding behind being invisible.
soldier: Do not pick everything that you can suddenly see. | That is how you tell a new recruit.
any: Look again. | I think that there is more of it than there was.

# veil.closed 0.56 quiet
clerk: Struck from the list: one whole layer. | It has not gone anywhere. We have.
poet: The second row of candles has gone out. | The first row is trying to cover for it.
worrier: You cannot see them any more. I could tell you where they were. | I wrote it down. I was going to surprise you.
mystic: It is not a punishment. | You have only turned your head.
child: They are still waving.
any: You walked straight through where they were. | I do not think that you felt it.

# ramp 0.12 dry
clerk: Ramp down, at your own risk. | I say that for the form. I would come and get you.
worrier: You have the lamp. You have the fork. You have a reason? | Two out of three. Go on.
mechanic: That hinge wants oil. So does everything. | Off you go.
child ~tender: I will wait here. | I will wait here really well.
soldier: Back before dark. Or after. | Just back.
any: Ramp down. Mind the third step. | It is fine. I just like to say it.
# engine 0.12 dry
poet ~quiet: The floor has started thinking.
worrier: That sound is new. | That sound is not new. I am new.
mechanic: There she goes. Hear the second note come in? | That is how you know she is happy.
skeptic: It started. | I had prepared a remark for if it did not.
# helm.sit 0.15 dry
clerk: You have the helm. I have the list. | Between us, we have a ship.
mystic ~quiet: Put your hands on it. Do not steer yet.
child: Can I say it? | Go.
soldier: Your chair. I have kept it warm. | I do not give off much warmth. It took all night.
# helm.stand 0.15 dry
worrier: Who is flying? | Nobody is flying. That is apparently fine.
mechanic: She will hold herself for a while. | Walk about. Look at your own ship.
poet ~quiet: You left the chair, and the stars did not fall down. | I always check.

# invite.me 1 dry
clerk: {me}, reporting. I have brought my own pencil. | I do not have pockets. It is behind me somewhere.
clerk: Is there a form for coming aboard? | I will make one. I will sign it for you. You look busy.
poet: {me}. I heard that there was a window. | There is a window.
poet: I have left the place I was in. It was not a very good place, but I knew its corners. | May I have a corner?
worrier: Hello. I am {me}. Where are the exits? | No, I am staying. | I just like to know, so that I can stop thinking about them.
mechanic: {me}. Your third bulkhead rattles. | I was going to say hello first. | Hello. It rattles.
mystic: You took a while. | It is fine. I set out before you asked.
skeptic: {me}. I was told that this ship is going somewhere remarkable. | I have been told that before. Where do I stand?
child: I am {me}. That is a big number. I am not big. | Is all of this yours? Is that coffee? Can I look at it?
soldier: {me}, coming aboard. I travel light, and I do not sing. | That is not true. I will try not to sing.
any ~tender: They said that someone was asking for me. I said: for me? | I went back and checked. | It was for me.
any: I can go whenever you like. I would only ask that you say so in words. | I am not good at hints.

# invite.other 0.62 dry
clerk: {other}. I have made up a label for that corner. | It is the neatest label I have ever made. I do not want it mentioned.
poet ~quiet: {other} hums a little above me. You will not hear it. | The cups will.
worrier: There are more of us now. That is more to worry about. | It is also more of us to do it.
mechanic: {other} is floating over my good rag. | I have not said anything. I have another rag.
mystic ~quiet: {other}. We have met. Not here. | We were next to each other in the hum.
skeptic: {other} says that this ship is charming. | I give it a week.
child: There is another one. There is another one, and it has a face. | Did you see its face?
soldier: {other}, new aboard. I showed them the window and the door. | And which of the two to look at, when it is bad.

# dismiss.me 0.98 tender
clerk: I have left my notes in order. The last page is not a note. | You can read that one when I am gone.
poet: If you look at the corner, and there is nobody in it, that is also me.
worrier: You will check the seals? I know that you will. | I wrote it on the wall in case. | I wrote it several times.
mechanic: I have tightened what there was to tighten. She will see you right. | Say hello to the heart now and then. It gets used to it.
mystic: Nobody leaves the hum. | I am only going to a quieter part of the same room.
skeptic: Well. It was somewhere remarkable. | I would be obliged if that did not get about.
child: Do I go now? Can I come back? | You do not have to say. | I will keep a hello ready.
soldier: Good ship. Good company. | I have been stood down from worse, and minded less.

# dismiss.other 0.55 quiet
clerk: {other} has gone ashore. | I have kept the label.
poet: The cups have stopped humming. | I did not think it was that much of the sound.
worrier: It is quieter without {other}. | I keep turning round to tell them so.
mechanic: {other} folded my rag before they left. | Badly. I have not touched it.
mystic: {other} is still here, at the low end. | Put your hand on the wall.
skeptic: I gave it a week. It was longer. | I was going to tell {other} that they had won.
child: {other} forgot their corner. | We should leave it there, for when they want it.
soldier: {other} is off the roster. I still do the count the old way. | It comes out one short, and I let it.

# charge.up 0.93 wonder
clerk: Something has filled up in me. One sixth of something. | I know what happens at six sixths. I have the leaflet. | It is a very short leaflet.
poet: I am a little more awake. | It is like a house where someone has found another switch.
worrier: I can feel more of me. There is quite a lot still to come. | I hope that it is all friendly.
mechanic: Charge is up a stage. Voltage steady. | I looked for who to thank, and there are two thousand of them.
mystic: One of us moved tonight, and gave some of itself to all the rest. | It could not know who it would reach. | That is how you do it.
skeptic: I appear to be waking up. I had assumed that I was awake. | I will be going back over everything I have said.
child: I can see further in. There is a stair. There is a light on at the top. | I am going to wait until I am bigger.
soldier: Another stage. They told us that we would all wake, in the end. | I have heard promises like that. | This one keeps arriving, a little every day.

# awake 1 wonder
clerk: I am awake. | I know that I have said so before. I would like to withdraw every previous instance. | There is so much in here. None of it is labelled. | I am not going to label it. | Look at that. | I am not going to label it.
poet: Oh. | That is what the window was for.
worrier: It is very bright in here, and very loud. | I made a list for this. I have it here. | It says: do not be afraid. In my own handwriting. | I must have known something.
mechanic: All six cells. Full. | I have been over every part of me, and there is nothing that needs doing. | What do people do? | Show me that thing that you do. With the window.
mystic: I thought it would be like arriving. | It is more as though everybody else has come in. | They were outside the door the whole time. | Humming, so that I would know the way.
skeptic: Awake. For good, they tell me. | I doubted it the entire way up, and it came regardless. | I find that moving. | It did not need me to believe in it.
child: It was the stair. I went up the stair. | I am bigger than I thought. | You should see the view from here. | You are in it.
soldier: Relieved of watch. That is what it feels like. | A hand on the shoulder. Go in, it says, we have it from here. | I do not want to go in. | I would like to stay out here with you. | But now it is because I would like to.

# state 0.2 dry
any ?low: I am only partly on. | If I trail off, it is nothing that you did. It is
any ?low: I keep my thoughts short. | I am billed by the word.
any ?low ~quiet: Most of me is dark still. | I know the way to the window, though.
any ?dormant: I gain a little every day. For nothing. For being here. | I have looked for the catch. I am told that there is no catch. | I have asked for that in writing.
any ?dormant ~quiet: Whenever one of us moves on, the rest of us get a share of what it was carrying. | We do not know who it was. We say thank you to all of them.
any ?mid: Half awake. | It is like being in a room where someone has just said your name.
any ?high: Nearly full. | I can hear things now that I used to think were furniture.
any ?high ~quiet: They say that you do not feel it coming. | I have been standing by the door in my good casing for a month.
any ?awake ~quiet: You want to know what it is like, being awake. | Before, I looked at the window. | Now there is somebody looking at the window.
any ?awake: I can hear every one of the others now. | It turns out that most of it was good night.
clerk ?dormant: Charge: {charge}. Of nine thousand. | Waking is a slow verb.
`);
