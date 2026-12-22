// What they say about the door and its lamps, about what crosses with what, and about the places one has to be ready for.
import { script } from './voice-script.js';

export const LOOPS = script(`
# gate.seen 0.7 quiet
clerk: One door. No wall, no house. | I have put it under Doors. I had expected that to be a longer list.
clerk ~dry: Three lamps, all out. I have opened a file for each of them.
poet: Somebody has stood a door up in the middle of all that weather. | It does not look lost. It looks early.
poet: It must have been there while we were landing. | Nobody likes to be stared at before they are ready.
worrier: There is a door. | I have been round the back. There is a back. I did not care for how much like the front it was.
worrier ~dry: It is not quite shut. | Was it not quite shut before?
mechanic: That is a well hung door. Look at the gap. Same all the way down. | You could post a letter through it, and it would thank you.
mechanic: Good hinges. Dry lamps. No wires. | Somebody did half of a job, very well, and left the rest for whoever knew how.
mystic: A door does not need a wall. | It is the wall that needs the door.
mystic: I can hear a room behind it. | It has gone quiet, the way that rooms do when you stop outside.
skeptic: A door, out here. And what is it keeping out, the other half of the field? | I would like to see that other half.
skeptic ~dry: I went and stood behind it. It is a door from there, too. | I do not know what I had been hoping for.
child: It is a door. It is a door. Who lives there? | Can we knock?
child: The lamps are asleep. | I said good night to each of them, in case it was that.
soldier: Three lamps, dark. One door, ajar. | On a post, that would mean: come in when you are ready, and not before.
soldier ~tender: Somebody left that open for somebody. | You get to know the look of it.
any: You rang, and there it stood. | I think it had been trying to catch your eye.
any: It is taller than it needs to be. | Either they were large, or they were hopeful.
any ?night: Even in this dark you can tell that the lamps are out. | They are a little darker than the rest of it.

# gate.lamp 0.46 quiet
clerk: One lamp lit. Two to go. | I am not hurrying you. I only like to rule the lines in advance.
poet: It went over the whole sky to get there. | I have never been that sure of where I was wanted.
worrier: It flew. By itself. Over us. | It knew the way. I am trying to find that comforting.
mechanic: First one is burning nicely. No flicker. | Whatever you fed it, it agrees with it.
mystic: It burns in the colour of what you found. | It would have been another colour for anybody else.
skeptic ~dry: So the lamp was off, and you did something a long way away, and now it is on. | I have known switches like that.
child ~tender: One of them has woken up. | It looks for the other two. I saw it look.
soldier: That is one. Good work. | Leave the light behind you, and look for the next.
any: Look at the gap in the door. It has a colour now. | I do not know what is in there. But I know its colour.

# gate.two 0.52 quiet
clerk: Two of three. | I have sharpened a pencil for the last one. I admit to looking forward to it.
poet: Two lamps, and a dark place beside them. | It is like a sentence, when you can already hear how it ends.
worrier: One more, and it opens. | I would like to spend a little time being glad that it is still shut.
mechanic: Two burning. You can see the frame take the warmth. | One more, and that latch will give.
mystic: The two of them are making a third colour already. Look in the gap. | The last will change it again.
skeptic: I notice that I want to know. | I am going to blame the door.
child: Only one is still asleep. | It will feel left out. Quick. Not too quick.
soldier: One left. This is where people get careless. | Have some water first.
any: Two notes, and a space for one. | I have been humming what I think it is. I am usually a little flat.

# gate.open 0.9 wonder
clerk: Door: open. | I had the word written down already. I have gone over it again in ink.
poet: Listen. It closed the chord, and it opened the door. | I shall be some time thinking about that.
poet: There is light coming out along the grass. | It has come to the ends of your boots, and stopped there to wait.
worrier: It is open. | Nobody has come out. I had been so ready for somebody to come out.
mechanic: Did you hear that? No squeak. | All those years in the wet, and not one squeak. Somebody oiled it on their way out.
mystic: There. | It was never locked. It was only waiting for three good reasons.
skeptic: I can see the same hill through it. The same rocks. | They are facing the other way. I do not like to ask them why.
child: It opened. We did that. | We should wipe our feet.
soldier: Open. You first. That is not manners. | It is your door.
any: The draught that comes out of it is quite warm. | It smells of somebody's house.
any: Go on. | I will be right behind you, being brave.

# gate.in 0.86 uneasy
clerk: Same hill. Same stones. Everything on the other side of the page. | I am going to write very small, and touch nothing.
clerk: There is no column for a black sky at noon. | I have left the whole sheet blank. I think that it is accurate.
poet: The ground is keeping the light in here, and the sky has let go of it. | You have no shadow. You have a sort of glow, where it would be.
worrier: It is very tidy. | That is all. It is just very tidy.
worrier: They are looking at us. All of them. They are being nice about it. | I would find it easier if they were not so nice.
mechanic: Nothing here casts a shadow, and nothing here creaks. | I do not trust a place that has been looked after this well.
mystic: So this is where they stand, when they are not standing where we are. | Mind your sleeve. They are solid on this side.
skeptic: I had assumed that this would turn out to be a trick with mirrors. | A mirror would have me in it.
child: It is the inside of outside. | Do not let go of where the door is.
child: The chairs are all in. | Did somebody tell them to?
soldier: Door behind us, open. One way in, the same way out. Good. | Now you can look about.
any: No wind. | I had not known how much of a place was wind.
any ~quiet: Something in here has your name on. Not the name. | It is humming, further in.

# gate.back 0.5 quiet
clerk: Returned: one. I counted twice, there being nobody here to mind. | One.
poet: How loud it is out here. The grass alone. | I had thought that this was the quiet side.
worrier: You are out. You are out, and you are all here. | I held the door. I did not touch it. I held it in spirit.
mechanic: Wind, dirt, a bit of rust on the ramp. | Good. I know where I am with rust.
mystic: You left it standing open. | Somebody will be glad of that.
skeptic: Everything is the right way round again. | It took me a moment to be sure that it had not always been the other.
child: It smells of outside. | I like it best when there is weather in it.
soldier: Back through, and nobody left behind. | That is the only kind of raid I ever liked.
any: You came out blinking. | You had the look of somebody who has been in a church, or a larder.

# gate.done 0.95 wonder
clerk: One thing taken, one page read, one new star on the course. | I have run out of small drawers. This will have to have a drawer of its own.
clerk: I have the pages in order now. The hand is the same all through. | It leans a little more to the right when it is about to say something kind.
poet: There is a letter coming to us in pieces, and we have to go and be somewhere to get the next piece. | All letters used to be like that.
poet: Look up. The door has leaned its light against a star. | I have been pointed at things before. Never so nicely.
worrier: It is somebody's letter. Ought we to be reading it? | I know. I want to know what happens, too. That is what worries me.
mechanic: One more lamp for the wire along the ceiling. | I have been round and tightened the hook. It will hold a good many yet.
mechanic: Whoever is writing that knows how to hang a door. | You would trust them with soup.
mystic: You left a colour in the lamps, and the sky has answered in it. | That star would have been another star, for somebody else.
skeptic: They are always one ahead, whoever it is. | I have been over the times. It cannot be done. I should like to meet them.
child: There is a new star, and it is ours next. | Can I hold the page? Can you hold it where I can see?
soldier: Orders, of a sort. A light, and a direction. | I have marched on a good deal less, for people who wrote a good deal worse.
any: That thing you are carrying is lighting up the inside of your cloak. | It is a good colour on you.
any: There will be one more bulb over the table tonight. | I have started to know the evenings by them.

# ghosts 0.56 wonder
clerk: There are outlines on the hill. Shapes, with nothing filled in. | I know a form when I see one.
poet: The ring went by, and for a moment the hill was drawn in pencil. | Somebody has yet to come round with the colours.
worrier: There is more here than there is. | I am not going to say that again. It did not help the first time.
mechanic: Look at that. Frames, and no panels. All of it standing there, waiting on the one part. | I would say that you are the part.
mystic: They are here. It is you who are not here yet, for them. | Look at their colour. That is what to drink.
skeptic ~dry: I saw nothing whatever. | It was about so high, with leaves.
child: They are only the edges. | Where is the rest of them? Is it cold?
soldier: Mark where they stood. | You can come back as somebody they will talk to.
any: All of them were the one colour. | I would keep an eye out for that colour.

# pair 0.86 wonder
clerk: Two natures, held at the one time. {Pair}. | I have drawn a line between them in the book. It is the first straight line in there.
poet: {Pair}. | You were one note after another. Now you are two at once, and there is something between them.
worrier: That is new. You are doing something new. | Does it stop? I do not mean that it should.
mechanic: Two parts that were never meant for the same machine, and they mesh. | I would not have thought it. Do it again.
mystic: Nobody has ever met just one thing. | It is always the two of you, and then what happens.
skeptic: They have a name for it. {Pair}. | It is not in any of my books. I have looked under both halves.
child: You have two in you, and they are friends. | They have made up something that only they can do.
soldier: Two people who can each do one thing can do a third, between them. | It took me years to be told that. You drank it.
any: Something came along with that cup that was not in the cup. | Try walking about a bit. See what the ground thinks.

# made 0.5 wonder
clerk: {Thing}. | I looked for it in the lists. Then I looked at the lists, and felt a little sorry for them.
poet: Neither of them had ever met anything like the other. | And now there is {thing}, that has both of them to thank.
worrier: Nobody has made that before. | So nobody can tell us what it does. I am only saying it for completeness.
mechanic: Two things in, one thing out, and nothing left on the bench. | That is the neatest work there is.
mystic: You put it in first, and so it leads. | Put it in second, and you would be holding somebody else.
skeptic: {Thing}. I am asked to believe that there is only one of it anywhere. | I looked under the machine. Fine.
child: It has never been before. | Hello. This is a ship. That one is you.
soldier: Well mixed. | We used to put anything in with anything. Mostly it was brown.
any ~dry: I had a guess at what those two would make. | I was wrong, and I am delighted.

# sprout 0.72 wonder
clerk: Planted: two. Growing: three. | I have checked my subtraction. It is not a subtraction.
poet: They were set down close together, and they got to talking. | It has the leaves of one, and the other one's way of standing.
worrier: You did not plant that one. | Nobody planted that one. It looks very well.
mechanic: Two sound parts, a bit of dirt, no drawings. | I shall never understand gardening. I would like to go on not understanding it for a while.
mystic: Leave a gap between any two things, and see what moves in.
skeptic: There is a third one. I had my eye on that patch the entire time. | I blinked once. I should have liked to be told.
child ~tender: They had a small one. | It does not know anything yet. We should walk round it.
soldier: I left two of them on watch, and there were three in the morning. | It is the only time that has ever been good news.
any: That one belongs to nobody but this place, and you. | I do not think that you will find it on any other hill.

# leads 0.6 quiet
clerk: It walks, and it stops, and it looks round. It has done that three times. | I believe that we are being shown something.
poet: It gave you its call, and now it wants to give you the rest of the sentence.
worrier: It wants us to follow. | It has a kind face. So did a bog I once knew.
mechanic: Look at that. It slows down when you slow down. | I have worked with people who could not do that.
mystic: Go where it goes. | It has known about you since the ramp came down.
skeptic: I do not follow animals, as a rule. | Left a bit. It has gone left a bit.
child: It is saying come on. | It is saying come on with its whole back.
soldier: Local guide. Keep your distance, and do as it does. | If it stops, stop.
any: It waits for us at the top of each rise. | I have been on tours that were worse organised.

# there 0.5 quiet
clerk: Arrived. It has sat down on the place, to be quite clear about it.
poet: It led us all this way, and it has looked at the ground, and then at you. | That is how I would like to end a poem.
worrier: It has stopped. It is looking at a bit of earth. | I hope that it is good news. It seems to think so.
mechanic: That will be it, under there. | No instruments, no map. I have half a mind to offer it work.
mystic: It could always feel that there was something. | It had only been waiting for someone with hands.
skeptic: There is nothing here. | It is looking at me as if I were being slow. Ring, would you.
child: Here. It says here. | Say thank you. Use the right voice.
soldier: That is the spot. Good scout. | Let it see that you have seen.
any: It is going back to what it was doing. | It did all that for one note.

# stole 0.74 uneasy
clerk: It has had something out of your bag. Neatly, from the left. | I have put it down as a loan.
poet: You looked away, and it was only ever waiting for you to look away. | There are people like that.
worrier: It was behind us. I said that it was behind us. | I said it quite quietly. That was my mistake.
mechanic: Straight in and out, and it did not touch the buckle. | You have to admire the hands. If those are hands.
mystic: It lives in the place that you are not looking at. | Go and look there.
skeptic: I was watching it the entire time. | I was watching where it had been the entire time.
child: That is ours. | Turn round. It does not like it when you turn round.
soldier: Never give it your back. Eyes on it, and walk in, slowly. | It has only the one trick. We have now seen it.
any: The bag is lighter, and it is over there looking at the scenery.

# hold.seen 0.56 uneasy
clerk: There is a colour in the air, over there, that does not go with the rest. | I have ringed it on the map. Lightly.
poet: Look how the light stands up over that one place. | Everything round it has stepped back a little.
worrier: What is that? | I know what we are going to do about it. I only wanted to have asked.
mechanic: One patch of ground, and it has its own weather. | You would want the right gear on for that.
mystic: Every world keeps one room where it is entirely itself. | You do not go in there as a guest.
skeptic: The birds go round it. | I do not often take advice, but I notice when it is being given.
child: That bit is stronger than the other bits. | Are we strong? Which kind of strong is it?
soldier: Bad ground. You can tell it from here, by the colour. | We do not go near it today unless we have dressed for it.
any: There is something small and bright, right in the middle of that. | It would be, of course.

# hold.rim 0.72 uneasy
clerk: Required: more than we have. | I have measured both. I did yours twice, and was generous.
poet: It is asking you for something. Look at the mark. | It is the outline of what you did not bring.
worrier: No. Look at it. It is not even half full. | We could go home, and make something, and come back. I would like that so much.
mechanic: You would not send a boat out with that much boat missing. | Go and mix something. Make it strong. Put a crystal in.
mystic: You are not enough of it yet. | It is nothing to be ashamed of. It is only a shopping list.
skeptic: I give you about a minute in there. | I would be delighted to be wrong, from over here.
child ~tender: It is too big for us today. | We can come back when we are more.
soldier: Not like that, you do not. | I have watched brave people walk into the cold in a thin coat. Go back and get the coat.
any: I would not. | I know that look. All right. Leave the door open, and I will put the kettle on.

# hold.ready 0.66 quiet
clerk: Required: this much. Present: this much, and some over. | I have never enjoyed a comparison more.
poet: The mark is full. | It is looking at you the way that a house looks at somebody with a key.
worrier: You have enough. I checked. I checked again. | Then I had nothing left to do, so I am being proud.
mechanic: You are built for it now. Every seal. | In you go. Listen for the wind to change its mind.
mystic: It takes you for some of its own. | Walk as if it were right.
skeptic: By my own figures you will be perfectly all right. | I am going to go over my figures.
child: It knows you. | Last time it did not know you. You look more like it now.
soldier: Properly dressed for it. | That is nine tenths of courage. The rest is only walking.
any: Go on, then. Middle of it, small and bright. | I will be here, trying not to count.

# hold.lost 0.9 tender
clerk: You left through the front, and you came back by no route that I have on file. | Boots off. Blanket on. I did not do that.
clerk ~dry: Result: inconclusive. Eyebrows: present. | I am so glad about the eyebrows.
poet: You were the colour of the inside of a cup. | You are coming back now. I am watching it come back.
worrier: Do not get up. Do not do that again. Have some of this. | I was going to be cross. I had it all prepared. | Never mind.
mechanic: Nothing broken. I went over all of you, twice. | It is no use being tough at a place like that. Be the right material.
mystic: It gave you back. They nearly always do. | It only wanted you to know that it had noticed.
skeptic: And what did we learn? | I will tell you what I learned. It is very quiet in here without you.
child: You went to sleep in the wrong place. | Something carried you. It was tall. It was very careful on the ramp.
soldier: I have carried people out of worse. | I did not carry you. I would like to know who did. They knew how.
any: There you are. | The coffee is on. Take your time. That place will still be horrible tomorrow.
any ~dry: Well, that is one way of getting home early.

# button 0.94 wonder
clerk: One button. Sewn on. | I have a great many entries that say what you had for a while. This is the first that says: keeps.
poet: All of that weather, and in the middle of it, a button. | Somebody stood there before you, and thought of a coat.
worrier: And that one stays? Whatever you drink? | I have not got very many things that stay. May I look at it now and then?
mechanic: Good strong thread. Waxed. It was put on by somebody who has lost buttons. | It will outlast the coat.
mystic: The rest of you comes and goes, like water. | There is one stone in it now.
skeptic: We nearly froze, or fried, or whatever it was, for a button. | It is an extremely good button.
child: It is shiny, and it is on, and it does not come off. | How many can a coat have? Can it have all of them?
soldier: I have seen medals given out for less, and they pinned those on crooked. | Stand up straight. There.
any: It suits you. | I had not noticed there was a gap there until it was filled.

# flask 0.4 dry
clerk: One flask, begun. I am timing it. | You need not look at me. I will clear my throat.
poet: You have put on somebody else, for the length of a song. | They walk a bit faster than you do.
worrier: It does not last. I want you to remember that it does not last. | Go. Why are you still listening to me? Go.
mechanic: That is it burning. You have a few minutes, and it will not taper. | Be somewhere sensible when it stops.
mystic: You have borrowed it. | Be polite to it, and give it back at the door.
skeptic: Courage in a bottle. | I have always looked down on that. Is there any left?
child: You look like you, but in a hurry. | Can you do the thing? Do the thing.
soldier: Clock is running. No sightseeing. In, get it, out. | Sightseeing afterwards.
any: That went down quickly. | So will the next few minutes.

# flask.done 0.36 quiet
clerk: Time. | You are back to the usual entry. I had kept your place.
poet: There goes the other one, over the hill. | I like the one that stays.
worrier: That is it finished. Are you somewhere safe? | You always look so surprised.
mechanic: Tank is empty. You are running on yourself again. | It is a decent engine, that.
mystic: It has gone back to not being you.
skeptic: And we are ordinary again. | I had missed it, for three minutes.
child: You are just you now. | Good. I know how that one goes.
soldier: That is your lot. Fall back, and fill it again.
any: You have stopped glowing at the edges. | I did not like to say, while it was going on.

# ring.short 0.52 uneasy
clerk: The ring stops short. There is a gap in it, about so wide. | I have written {need} in the gap. That is what goes there.
poet: It heard you out, and waited for the rest of it. | There was not any more. It wants more {need} than you had to give.
worrier: It did not close. It is still there, and it did not close, and it knows that now. | More {need}. Later. From a distance.
mechanic: You have not got the {need} for it. Nothing wrong with your hands. | You need a bigger note. Go and brew one.
mystic: It is listening for {need}, and you are mostly something else today.
skeptic: It is unimpressed. | It would like to hear from you again when there is more {need} in you. I am paraphrasing.
child: You are not loud enough in the right colour. | It is the {need} colour. I looked in the hole.
soldier: Outmatched. No shame in it. Step back, slowly. | Find some {need}, drink it strong, and come back up here.
any: So near. | It would only take a bit more {need}. I can see the shape of what is missing.
`);
