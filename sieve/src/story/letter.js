// The letter: one page each time a door has been opened and the thing behind it taken, in this
// order, whatever worlds the reader goes to. So page n lies behind the n-th door, and may say so.
//
//   PAGES = [{ lines: [...] }, ...]      the letter itself, first to last
//   POSTSCRIPTS = [{ lines: [...] }]     short ones, written beforehand (the last page but one says why), for every door after that
//   page(n) -> { lines, n, of, ps }      n from 1, and it never fails. of: how many pages the letter has; ps: true for a postscript
//
// Who writes: somebody who hung doors for a living, went out after a quarrel about one, and came back to an empty
// lane. Up to page 24 "you" is Wick, or might be. After that it is the reader. Neither of them, nor the reader, is
// ever a he or a she. Never say what a rule is: the writer only ever tells what happened to them.
import { hash2 } from '../core/hash.js';

const parse = (text) => text.trim().split(/\n\s*\n/).map((p) => ({ lines: p.split('\n').map((l) => l.trim()).filter(Boolean) }));

export const PAGES = parse(`
So you found it. I saw it on my way through. It wasn't for me, so I left it where it was.
I did have a good look.
If you are who I hope you are: I'm sorry about the door. You were right. There was a draught.
If you're somebody else, hello. Don't mind any of that. Mind the step.
I'll be at the next one by the time you read this. I generally am.

I travel light. A kettle, a pencil, a bag of hinges, two pairs of boots.
The kettle has no lid. I can't think where I left it. It takes an age, and then it boils all at once.
Something with a great many legs came up last night and looked at the boots. Then it looked at my feet.
It was too polite to ask.
One pair is mine. The others are two sizes small. I do an hour in them, evenings, so they don't go stiff.

Yes, the boxes are me. I bury one wherever I stop, with something in it from some other place I've been.
It's an old habit. I used to live with somebody who hated being given things, and loved finding them.
They never did find them. I'd bury a thing in the garden, and then I'd have to draw a map.
Then I'd have to explain the map. Then I'd go and dig.
So if you've been getting them up without any help from me, I don't know quite what to think.

I hung doors for a living. Thirty years. Nobody ever looks at a door, if it's been done right.
The first one out here I only put up because I'd missed it. A field, a nice level bit, nothing for miles.
Frame, hinges, latch. I opened it, to see how it swung. It swung beautifully.
It was the rest of the field that was wrong. It was lit from underneath, and there were chairs in it.
I shut it, and made some coffee, and drank it. Then I opened it again.

It's a long way between these, so here is a joke. It isn't mine.
Somebody comes to a wide river. No bridge, no boat. There's a person sitting on the far bank.
So they cup their hands and shout: how do I get to the other side?
And the person over there looks up the river, and looks down the river, and shouts back.
And I've forgotten what. I've been saying it over since breakfast. It'll come to me.

You may find somebody on a bench. You can see the view through them, which is all right. It's a good view.
I was frightened of them at first. Then one evening I was tired, and there was only the one bench.
I said, is this taken? They moved up.
We sat there until it got dark. I did most of the talking.
It was only when I stood up that I noticed their coat. There's a button gone. Mine has the same one gone.

I followed somebody all this morning. Fresh prints, a good long stride, very sure of the way.
I was so pleased. I called out, once or twice. I even ran a bit, and I'm not built for it.
Round about noon I came to where they'd sat down and shaken a stone out of their boot.
The stone was still there. I knew that stone.
So that's one way to see a place. It goes all the way round. I ought to have thought of that.
If you come across a second set, much smaller, that's me as well. It's the other boots.

Last night I looked back at the place before this one, to say good night to it, and there was a light on.
It went straight up, and then it leaned over and pointed. That's a door doing that. That's one of mine.
I've hung more of them than I can count, and I had never seen one with all three lit.
I let the kettle boil dry.
Somebody's got it open. Somebody knew what to do about the lamps.

I should explain about the lamps. I can hang a lamp. I could never get one to light. I go in round the back.
Lamps were Wick's department. Nobody else called them Wick, so if you see it written down, that was me.
Lamps came on for Wick the way dogs come up to some people. They'd only be walking past.
We had three over the door at home. One lit was: I'm in. Two was: there's supper.
Three was: come home, whatever was said.
I put three on every one of these. I wouldn't know what else to put.

If that's you back there, Wick, I've thought of some questions. Just to be sure.
What do you have to say to the back window before it'll open?
Who ate the pie? I've always known. I'd only like to hear it.
What was the last thing I said to you, that evening? You needn't answer that one.
Ring once for yes. I know they're not yes questions. Ring anyway. You can hear a lot through a door left ajar.

What was said was about a door. You'll laugh. I'd hung them all day, and I wasn't coming home to shut them.
Wick went round that house for eleven years, shutting every one of them after me, and never mentioned it.
Then one evening, with the soup on, it got mentioned.
It began with was I born in a ship, and it went on to my mother.
I said a thing back. It was only short. I have it by heart, and I'm not writing it down.

So I went out, to walk it off, and I shut the door. I'd like that known. The one time in my life.
You could have heard it from the mill. I went as far as the mill. I looked at the water till I felt stupid.
When I came back up the lane all the gates were closed, and somebody had put the woodpiles straight.
I thought, what a nice quiet evening.
The soup was off the heat. The boots were inside the door, side by side.
Wick never put a pair of boots side by side in their life. There was always one on the stairs.

I'm sorry about that last one. I'd meant to tell you about the goat.
It isn't a goat. It has the eyes. I chased it for half a morning and never got within a stone's throw.
So I gave up and sat down, and it came straight over and ate the string off everything I own.
Now it walks behind me and carries the spoon. I haven't named it. You know how that ends.
There were thirteen of us on that lane. I ought to have said that, too.

You'll have read how it works. It's on all the walls. It goes from door to door, and it counts.
If you share out nicely, it has the lot of you. If there's one over, that's no use to it, and it goes away.
We were thirteen. We never gave it a thought. There used to be a cake.
And that evening one of the thirteen was down at the mill, looking at the water, feeling hard done by.
I've been over the sum a good many times since. It isn't a difficult one.

I've met it, you know. It was in a field, going along a fence, touching each of the posts.
I'd had a speech ready for years. It was a good one. There was a part about the soup.
It looked at me and said: one. Then it looked behind me, to see if there was anybody else.
It had its hand out. I'd nothing to put in it, so I pulled a button off my coat.
It was so pleased. And I found that I'd got the kettle out.

It doesn't drink. It held the cup, though, and it turned it round until the handle matched mine.
I asked what it wanted with everybody. It hasn't many words. It pointed at me: one. The kettle: one.
Then it held its hand out flat, about as high as a child comes up to, over nothing at all.
I've stood on a quay with a lot of children, and counted, and gone cold, and started again from the left.
I never did give the speech. I washed the cups. It dried.

So I do know where they are, more or less. It doesn't harm them. It puts them by, until it's found the one.
That's what is behind the doors. You'll have seen how nicely it's all kept. The tables laid. The chairs in.
I go round every one. They turn and look at me, the whole crowd of them, very civil.
I say: sorry, wrong house.
Then I come out, and have a sit, and go and hang the next. I say it very well by now.

I'll drink anything. Two things in the one cup, and stand back. On Monday it was a flower and a blue stone.
I was sharp as a tack until Wednesday. I could count the leaves on a hill.
I've had a good many cups since the mill, and they don't wash out. You'll know that by now.
What bothers me is this. If Wick came round that rock this minute, would there be anybody here to recognise?
It's why I've kept the coat.

They're alight all the way back now, one after the other, and the last one's right behind me.
So I stopped here to wait. I swept. I put both cups out. I combed what there is to comb.
One night, and most of a day. I could hear you coming over the hill. You ring like somebody knocking.
And then I was a mile off with my arms full, running, and the goat in front.
I don't know what to tell you. I'd got as far as hearing you put your bag down.

It's like this. I've had the words ready for so long that they've worn away. There's only sorry left.
And you'd say, what for? And I'd have to tell you about the mill.
Or you'd still be cross. You can keep it up for years. I've seen you do it over a pie.
Or it wouldn't be you. It would be somebody else, with a bag.
I hadn't thought of that one until I was up the hill. I've thought about it a good deal since.

There's a sort of animal that only comes on while your back's turned. You'll have met. It goes for the bag.
I had one behind me for a week. Whenever I looked it was a bit nearer, and admiring the view.
In the end I turned round and walked right up to it, eye to eye, and it hadn't got a plan for that.
It sang, if you'll believe me. Very low. I felt it in the kettle.
I thought of you the whole way there. I'm better with the ones that have teeth.

We'd left the spoon behind, so I went back for it, to a bench I'd had for a week. There was somebody on it.
Coat, kettle, one button gone. Looking at that hill as if it owed them money.
So that's who they are. It's a bit embarrassing. It's me.
It's where I've waited. If you do enough of it in one place, some of it stays there when you get up.
They aren't all mine. Some are only people who liked the view. But if you've sat by one with a button gone,
then we've met. I hope I moved up.

I've no business being ahead of you. You light the lamps with whatever you like, and off it points.
I've no say in it. I go where I like the look of, and hang a door, and there you are, one behind.
I tried to cheat. I went by a dull little one that nobody would pick. I shut my eyes and stuck a pin in.
I looked round, and you were coming over the hill as if I'd sent a card.
You couldn't follow me up a flight of stairs, Wick. So you've improved. Or else we like the same stars.

I went up a hill last night to look at them all. Twenty-three lights, in a string. They look very fine.
It took me until the coffee was cold to see what was the matter with them.
I can see them because they're open.
You've gone in at every one of those, and come out again, and left it standing wide open behind you.
All that draught.

So you're not Wick.
I've had a day about it. I walked up and down. I told the goat. I had a try at being angry with you.
It wouldn't take. All you'd done was leave a door open, and I've done that all my life.
You must have wondered who I was talking to. You never said. You only kept on coming.
I'll stop there, if you don't mind. I'd like to start again at the next one, and do it properly.

Hello.
I did say it once, twenty-five doors back, but I was looking over your shoulder.
I don't know your name. I know a few things. One hears a good deal. You ring first, and then you walk.
You take it black. You'll sit down when there's nobody there to see you do it.
You could have gone home, any night of this, and you've not done it yet.
And when you land, something rattles. I want to come back to that.

About that rattle. Third bulkhead, on the left, about as loud as a spoon. It's no good looking for it.
I heard it come down over the hill, and I stood up so fast that I trod on the goat.
That's my ship.
I left it by the one with the ring round it, with the ramp down and the lamp on. I'd found the doors by then.
You don't need a ship, with doors. It seemed a waste. A warm room, and nobody in it.
I did wonder who'd look in.

I shan't ask for it back. I'd only like to know how it is. Is the chair still by the window?
I moved that chair eleven times. It's right where it is. Don't let anybody talk you into the wall.
There's a wire along the ceiling. I put it up for lamps, and I never got round to the lamps.
There's a lid in the cupboard, too, that doesn't fit anything. So that's where that went.
It was meant for two. We used to sit in it of an evening, in the yard, not going anywhere.
We'd got as far as the cups.

There's a mug at the back of that cupboard, behind the others. It's chipped, just where your thumb goes.
I washed it the day I left. I expect you noticed that it was clean.
It's Wick's. You needn't do anything about it. It's all right at the back.
Only, if you're ever washing up.

If you come on a button, out in the middle of somewhere dreadful, that's one of mine. Have it.
I used to go into those places in case. The bad cold, the big winds. It's just where Wick would have got to.
I'd go as far in as I could stand, and leave a button, so I'd know that I had been and looked.
I could never stand it for long. I'd wake up in the ship, by the coffee, with a blanket on.
My boots would be inside the door, side by side.
I've never said thank you. I wouldn't know what to say it to.

There's always the one thing in there. You know the one. It grew for whoever was coming, and that's never me.
I used to go by without looking. It was somebody else's post.
But I've seen thirty-one of yours now. No two of them are the same, and I'd know one across a field.
I sat with this one for a while, before you came. I told it you wouldn't be long.

If this one looked crooked to you, it is. I hung it a thumb out, and then I had to sit down.
Thirty years, and I never hung a crooked door. I've had words with it. It's my hands.
I've been at this rather longer than I've let on. It's the third goat.
I'm only telling you so that you don't go blaming the hinges.

I've buried a box with you in mind. I shan't say where. I was quite giddy about it.
I was halfway through drawing the map before I remembered that you don't need one.
It's a good map. I've kept it. There's a whale on it.
And there's something else. I looked up from the whale, and there was a light on.
It was ahead of me. I don't hang them ahead. I haven't got there yet.

I've been to look. It's a door, all right. Out on the flat, nobody for miles, three lamps, and all three lit.
It isn't one of mine. I'd know.
I walked round it until morning. The frame's out of true. The hinges are on upside down.
I think it's been planed with a bread knife.
It's the worst door I ever saw in my life. I've had my hand on it since it got light. I haven't pushed.

I've remembered how it ends. The river. I was asleep, and I laughed so much that it woke me.
How do I get to the other side? And the one over there looks up the river, and looks down the river,
and shouts back: you are on the other side.
It isn't much of a joke. Wick had to hold on to the table.
I laughed until the goat got up and left. Then I stopped, and sat there in the dark, and looked at that door.

Think how it was from over there. The soup on, and a whole lane of people with nothing wrong with them.
And one who went out in a temper, as far as the mill, and never came back up the hill.
Somebody would have gone to look. Somebody who'd never hung a door, and couldn't follow a map.
They'd be no good at it. It would take them years.
They'd know to hang three lamps, though.

Before I go in. That mug, at the back.
Use it.
It's been kept clean for somebody all this while. I've thought it over, and you're somebody.
Have it in the mornings. It holds the heat. Your thumb goes where the chip is.
If anybody comes to see you, they get the good cup, and you have that one. That's how it's done.

I'm going through tomorrow, when it's light. So this is how things stand.
If it isn't Wick, I'll come straight out again and write and say so. You'll get a page that says: wrong house.
If you don't hear, it's good news. You'll have to make do with that. I'm sorry. I'd want to know, too.
I've been round a good few of the next doors already, and left you a line or two behind each.
I didn't like to think of you getting one open, and nobody there.

It's light. I've had my coffee. I've given the goat the kettle. It was carrying it anyway.
I've got my own boots on, and the others under my arm. I've greased them.
It really is a dreadful door. It sticks. You have to lift, and push.
It's warm in there. Somebody's got onions on.
I'm leaving it open behind me, so that you'll know which one it was.
There'll be a draught. I expect I'll hear about it.
`);

// written before the last page, and left about. None of them knows how it went. The first time through they come in this order
export const POSTSCRIPTS = parse(`
P.S. I wrote this one beforehand, so don't go reading anything into it.
I only wanted to say that the third step of the ramp is quite sound. I just like telling people to mind it.

P.S. No news from me, I take it.
Good.

P.S. Soup, for one. An onion, water, salt. Wait. Then make it for two.
Keep fish out of it. Fish turns everything the other way up. I was a week getting right.

P.S. I never told you what it was that I said to Wick.
I said: then shut it yourself.
That's all. That's all it ever was.

P.S. If the goat turns up, it likes string, and being told things.
It won't come if you call. Sit down and look at something else.

P.S. Go up a hill, one of these nights, and look back. There's a string of lights, as far as you can see.
Those are yours. I only did the hinges.

P.S. How to hang a door. Get it level. Oil it. Then leave it alone.
Hardly anybody can manage the last part.

P.S. I've been trying to think what you look like. I've given you a hat.
If that's wrong, don't tell me.

P.S. I put two seeds in too close together once, out of laziness, and three things came up.
I never got to the bottom of it. The third one had Wick's hair.

P.S. There'll be a flat stone somewhere near this one. Sit on it for a minute, would you.
No reason. I like to think of it being sat on.

P.S. When a whole field of them looks up at you, be a post.
I've been a post for an hour at a time. I was sorry to stop.

P.S. There's a light a long way back that isn't yours or mine. Somebody's got one open.
I expect it's you they're following. Don't run. I can't recommend it.

P.S. I meant to put the map in with this. It has a whale on it.
I've just looked, and it isn't a whale. It's my thumb.

P.S. If you've had this page before, I'm sorry. I ran out of paper before I ran out of doors.
`);

// round after round, each in an order of its own, and never the same one twice running
const M = POSTSCRIPTS.length;
const round = (k) => Array.from({ length: M }, (_, i) => i).sort((a, b) => (k ? hash2(a + 1, k) - hash2(b + 1, k) : a - b));
function postscript(i) {
  const k = Math.floor(i / M), o = round(k); let j = i % M;
  if (k && M > 2 && j < 2 && o[0] === lastOf(k - 1)) j = 1 - j;      // only the first two ever change places, so the last of a round is known
  return POSTSCRIPTS[o[j]];
}
const lastOf = (k) => round(k)[M - 1];
export function page(n) {
  const of = PAGES.length, at = Number.isFinite(+n) ? Math.max(1, Math.floor(+n)) : 1, ps = at > of;
  return { lines: (ps ? postscript(at - of - 1) : PAGES[at - 1]).lines, n: at, of, ps };
}
