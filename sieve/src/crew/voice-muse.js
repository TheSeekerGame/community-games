// What they say when nothing in particular has happened, and what they remember.
import { script } from './voice-script.js';

export const MUSE = script(`
# ship 0.2 quiet
clerk ~dry: I have catalogued the ship. Two hundred and six items, and you. | I was not sure where to put you. | You are under Fixtures. It is meant warmly.
clerk: There is a mug at the back of the cupboard that is not yours. It was here before any of us. | Somebody washed it before they left. | I have never been able to stop thinking about that.
clerk ~dry: I keep three books. What happened, what nearly happened, and coffee. | The middle one is the thickest.
poet: The heart ticks. The kettle ticks. You tap the cup with your thumb. | None of you know that you are in the same song.
poet ~dry: I have been working on a line about the window. | It goes: window. | I think I ruin it, after that.
poet: At night the lamp makes a small yellow country on the table. | Population: one cup. One hand, sometimes.
worrier ~dry: I check the door four times. Once for each corner. Then I check you. | You are easily the least secure thing aboard.
worrier: Here is what I do when I cannot settle. I list what is not wrong. | The floor. The light. The cup. You, so far. | It takes me most of the night. And then it is morning.
worrier: I used to think that if I stopped worrying about the ship, it would fall. | I stopped once, for a minute, by accident. You had laughed at something. | We did not fall.
mechanic: People think that a ship is a hull. | A ship is the noise it makes when it is all right. You only notice it by the gap.
mechanic ~dry: I took the coffee machine apart while you were out. Nothing was wrong with it. | I wanted to see where it keeps the word ready.
mechanic: There is a patch behind the second panel. It is older than the ship. | Somebody liked that patch enough to build the rest around it.
mystic: Put your hand on the wall by the bunk. Lower. There. | That is not the engine.
mystic: We are a small warm room inside something hollow. | If you say it slowly enough, it stops being frightening. It becomes an address.
mystic: You hold the cup the same way every time. As though it had been handed to you by someone. | I have never asked who.
skeptic: Two thousand, two hundred and twenty-two of us, all on the one note. I asked who started it. | Nobody would stop humming for long enough to say.
skeptic: They sent us out to record everything. I looked into what happens to it. | It is kept. | I had hoped for a second sentence.
skeptic ~dry: I do not believe in fate. I believe in maintenance. | I will allow that somebody has been maintaining this.
child: When you go out, I go and float where you stand. I look where you look. | It is a lot to be in charge of.
child: What was it like before there was a ship? | Did you just walk about with all of this inside you, and nowhere to put it down?
child ~dry: I asked the coffee machine what it wants to be. | It said ready.
soldier: You leave your boots by the ramp. The first night they were pointing out. | I thought: that one has had to leave somewhere in a hurry. | Lately they have been pointing in.
soldier: I have stood in worse places. I have stood in better ones, too, and been nobody there.
soldier: Every crew has one who says nothing and makes the drinks. | People think that the captain holds it together.
any: There is a warm patch on the floor by the heart. We take it in turns. | Nobody has ever said so out loud.
any: You talk in your sleep. | It is like hearing somebody go through a drawer, in the next room, and not find it.
any ?others ~dry: We had a vote while you were asleep. It was about the lamp. | You won.

# space 0.2 quiet
clerk ~dry: Distance to anything: large. I used to write out the figure. | Now I draw a small wave.
clerk: I was asked once to estimate how much of it is empty. I wrote: hardly any. | They sent it back. I still think so. It is all taken up with being between.
poet: Each of those lights is a whole morning, for somebody. Or it was. Or it will be. | The light does not say which.
poet: There is a kind of black that is only the back of something bright. | I try to remember that, on this side.
worrier: If something went wrong out here, it would go wrong very quietly. | So I listen for quiet. | It is a great deal of work.
mechanic: Nothing keeps heat like nothing. Nothing gets in. Nothing gets out. | I have known people like that. They stayed warm, I will say that for them.
mechanic: The hull sings a little when we turn. Only the one note. | I could stop it. It would take me ten minutes. I am never going to.
mystic: Look at the wall of suns for long enough, and you will begin to see lanes in it. | Do not tell me which. I want to know whether you see the same ones.
mystic: Nobody ever asks why it is hollow.
skeptic: They stand in lines, if you tilt your head. I was told that it is chance. | I have met chance. It is not that tidy.
skeptic: Everybody wants to know what is out past the wall. | I would like to know who hung it there, and what they were keeping off the furniture.
child: I tried to count them. I got as far as the number of us, and stopped. | It was nice there.
child: That one winked. | Not at us. I just thought that somebody should know it had been seen.
soldier: No front out here. No rear. First time in my life that I have not known which way to face. | I face you. It seems to do.
soldier: On long hauls we used to say the names of streets. Not to each other. Just out loud. | You would be surprised who joins in.
any: There is a tip, a long way up, where all of it comes together. | The chart goes very quiet when you point at it.
any ~dry: We are nowhere near anything. I looked for something to compare it with. | It is like the inside of a bell, between rings.

clerk: Last time, you looked out of the window until there was nothing there to look at. And then a bit more. | I have that as four minutes.

# foot 0.2 quiet
clerk ~dry: Steps so far today: enough. | Purpose: yes.
clerk: You have walked past four things that anyone else would have stopped at. | Then you stopped for one that they would not have. | I am beginning to see how you work.
poet: Walk on a little. | I want to see what it all looks like with you further off.
poet: There is a word for this kind of light, and I have decided not to look it up.
worrier ~dry: We came from over there. That rock. No. That rock. | I am going to start saying goodbye to them individually.
worrier: It is a long way back to the ship. It is exactly as far as it was coming. | I know that. I have never believed it.
mechanic: Boots all right? One of them is talking. | The left. I will see to it tonight.
mechanic ~dry: You could walk round this whole world. It would take about a month. | I would want better boots on you.
mystic: It is not far. | I do not know what it is. But it is not far.
mystic: Do not look for the path. There is one behind you.
skeptic: I have seen this whole valley from above, and I can tell you that it looks like nothing. | That is the trouble with above.
skeptic ~dry: They called it exploring when there were many of them, with flags. | When it is just the two of us, it is going for a walk.
child ~dry: I found a stone that looks like a smaller stone.
child: If we both go very quiet, it starts up again. | There. That. What is that?
soldier: Everyone looks at the horizon. Look at your feet now and then. | The horizon never tripped anybody.
soldier: You do not march. You amble. | I spent years being trained out of that. I could watch it all day.
any ~tender: You stop when something is beautiful. You do it even when you are in a hurry. | I have allowed for it in all my estimates.
any: There is something moving along beside us, about as far off as I can see. It has kept pace since the ship. | I think it is just going the same way.
any ?night: Your lamp makes a room, and the room comes along with us. | I like being in it.
any ?haze: I cannot see the ship. I cannot see the hills. I can see you, and a bit of ground for you to be on. | It is enough. It is all that there ever is, really.

# sitting 0.2 quiet
clerk: I was going to read you the day's figures. I do not think I will. | They are only what happened.
clerk ~tender: Under duties, today, I have written: sat. | It took all afternoon. We were very thorough.
poet: A cloud has been trying to cross that hill since we sat down. | I have never wanted anything so much for a cloud.
poet: I have thought of something to say about it. | No. It was fine as it was.
worrier: I had a thought just now that was not a worry. I looked at it from all sides. | It was only: this is nice. | I have put it somewhere safe. I will worry about that later.
mechanic: You know what I like about that mountain? | Nobody has to do anything about it.
mechanic: I tuned myself down a bit. You would not notice. | It is only so that I am not the loudest thing here.
mystic: The fog is not hiding anything. | It is just not mentioning it.
mystic: You keep looking at the far end of it. Try the middle. | That is where it lives.
skeptic: I used to hold that a thing is only as good as its use. | Then they put me on a ship with you and a window.
skeptic: Something is going to happen in a minute, and spoil it. | No. | No. I was wrong. Carry on.
child: If we stay until it is all the way dark, can we still say that we came for the light?
child ~dry: I have been that rock for a while, in my head. | It is not hard. You mostly just agree with things.
soldier: The ones who got through it all right were never the brave ones. | They were the ones who could sit. Like this, and let a thing be over.
soldier: Somebody ought to have told me about this. | Somebody did. I was busy.
any: I could tell you how far it is, to that ridge. | I could also not.
any: I have been trying to work out what we are waiting for. | I do not think it is a thing that comes. I think that this is it, waiting with us.
any ?night: You can hear the dark settle. It goes down a step at a time, like somebody old.
any ?rain: It is raining on the ship and it is not raining on you. | That is all that anybody ever wanted out of a roof.
any ?ship: The view is doing all the work. | We should thank it. I do not know the form.

# count 0.2 uneasy
clerk: There are two thousand, two hundred and twenty-two of us. | I once worked out in how many ways we could be shared into equal rows. | There are several. I wish that I had not. | We try not to stand in rows.
clerk: My whole work is counting things, so that they are not lost. | Something out here counts things, and then they are. | I would like to know where it went to school.
poet: The gaps in the wall, at night. We call them gaps. | Somebody lived in the gaps.
poet: It must have been so gentle. You read the walls, and nobody ever mentions a noise.
worrier: Three at table is safe. Five is safe. I read it somewhere. | It was on a wall. There was nobody left to ask. | I have started to count the kettle as one of us, on the days when it helps.
mechanic: You can tell when a thing was taken apart by somebody who knew how. No tool marks. Everything laid out. | That is what those white worlds look like to me. | Laid out.
mystic: We have only ever read letters from the ones who were not taken. | Perhaps the others are very happy. Perhaps they are only very neat.
mystic: Every sun in that wall is one that it tried.
skeptic: Something came, and it counted. That is the story. Nobody says how far it had got. | I would have asked that first.
skeptic: Suppose that it was not a monster. Suppose that it was only fair. | I have worked under fair. I would sooner have had the monster.
child: If it counts everybody, who counted it? | Maybe nobody did. | Maybe that is what is the matter.
soldier: An army that came out even, every time. No stragglers. Never one too many for the cart. | I would not want to meet it. | I would not want to meet the one who kept its books.
soldier: They set an extra place at table, on some of these worlds. I used to think that it was for the dead. | It was so that the number would come out wrong. | We could do with that. You have a spare cup.
any: One of us will always be left over, whatever you do. I used to think that was the sad part. | I have changed my mind about which part is the sad part.
any: I asked the hum about it once. The hum went on, but quieter. | The way people do when a child comes into the room.

# you 0.2 tender
clerk ?ringed: I go back sometimes to the first page I had for you. I can still read it. | It is about someone nice. I do not know what became of them. | You have the same walk.
clerk ~dry: For the record, you have never once asked me a question. | I have forty-one answers ready. I have been keeping them in order.
poet: You never say anything. I used to think that it was a gap. | Now I think it is the shape that the rest of us are said around.
worrier ?ringed: I keep a list of the things about you that have not changed. It is a short list. It is all the good ones.
worrier: I do not worry about you the way that I worry about the ship. | With the ship, I know what the parts cost.
mechanic ?ringed: You are not wearing out. I have been watching for it. | You are wearing in.
mystic ?ringed: They think that you are going somewhere. | You are not going. You are being narrowed down.
mystic: Two people could begin at the same sun, on the same day, with the same cup. | They would not know each other by winter.
skeptic: I have been trying to find out what you want. I am fairly good at it, as a rule. | You looked at a hill for an hour. I closed the file.
child: If I met you now for the first time, I would think that you were scary. | It is lucky that I met you before.
soldier: I do not ask where we are going. You will have noticed. | I ask myself if I would follow this one down a well. | I looked down a well last night. It was fine.
any ?ringed: There is nobody else like you. I do not mean that as praise. I asked the others, all of them, and there is not. | It might get cold out there, being only one. You know where the kettle is.
any: They will want to know what you were like, afterwards. | I am going to say: early. Never spoke. Washed the cup.
any ?deep: When you walk in now, the room has to think who it is. | Then it remembers. It is always glad.

# recall 0.3 quiet
clerk: You let one go at {letgo}. I noted it. | I did not note why.
clerk: The first place that we set down was {first}. I went back to the entry today. | You were so careful with the door.
clerk ?settled ~dry: In all: {lands} landings, {rings} rings, {coffees} coffees. | If you put them on a scale, I think it would surprise you which is the heaviest.
clerk: I passed over the page for {left} today. It is still empty. | It is my favourite page.
clerk ~dry: I have kept the space on the shelf where {lost} was. | I have labelled the space.
poet: I think about the water at {letgo} sometimes. | It is wearing something of yours.
poet: Somewhere on {left}, something is still singing. | I find that I steer by it.
poet: {Planted} will have had weather by now, at {plantedat}. | Weather that we will never know anything about.
poet: Say {first}. Go on, in your head. It sounds different now. | It used to be the only one.
worrier: I wonder how it is getting on, at {took}. | Without.
worrier ~uneasy: I dreamt about {lost}. The tall one had it on a shelf, with all the others, in rows. | It looked very well looked after.
worrier: I have tried to draw the view from where you sat, at {longest}. | It is not a good drawing. The sitting is good.
mechanic: That thing that you planted, at {plantedat}. I give it even odds. | I did not say so at the time.
mechanic ~dry: {Folds} folds on the one heart, and she has never complained. | You could tell her that you noticed.
mystic: There is a hill at {took} that is quieter than it was. | We have the difference aboard.
mystic: You left something in the water at {letgo}, and you have not once looked back at it. | That is how I know that it was real.
skeptic: You gave something up at {letgo}, and nothing came of it. I keep checking. | Still nothing. | It is oddly the part that I tell the others.
skeptic: I remember {counted}. I have decided it was the wind. | A tall wind, that could count.
child: Do you miss it? The one that you poured out at {letgo}. | I do. I only met it for a bit.
child: Do you think it remembers us, at {left}? | It had a good look.
child: It will be up by now. At {plantedat}. | It will be looking around.
soldier: {took}. We do not have to talk about it. | I only say the name now and then, so that it has been said.
soldier: You came down the ramp at {first} as if it might be hot. | Look at you now.
soldier: That night on {counted}. You stood still. | I have known generals who could not have.
any: Of all of them, you sat longest at {longest}. I did not ask. | I think I know.
any: The shelf hums at night. It has hummed since {took}. | I have not moved it. It is your shelf.
any ?settled: I went through the list of everywhere we have been. I was looking for a pattern. | You stop where it is quiet, and there is something small to look at. That is the whole pattern.

# hello 0.2 dry
any: Yes. Still here.
any: You came over. | I had something ready for if you did. It has gone. It was good, though.
any ~quiet: I was only listening to the ship. | Stay. It is a long one.
clerk: You have an appointment. | You do not. I just like the sound of it. Sit down.
child: Is it talking time? | I have saved some up.
soldier: At ease. | That was to myself.
skeptic: If you are waiting for wisdom, there is a queue. | You are the queue.
worrier: What happened? | Nothing happened. You just came over. | Good. Do that more.
`);

// Two of them, overheard. a and b are temperaments; `any` fits anyone. Shown line by line, alternating.
const P = (text) => text.trim().split('\n').filter(Boolean).map((s) => {
  const m = /^(\w+) (\w+)((?: \?\S+)*): (.+)$/.exec(s.trim()); if (!m) throw new Error('pair: ' + s);
  return { a: m[1], b: m[2], when: m[3].trim().split(' ').filter(Boolean).map((x) => x.slice(1)), lines: m[4].split(' | ').map((x, i) => ({ who: i % 2, text: x })) };
});
export const PAIRS = P(`
clerk poet: How would you describe the fog? | As a page someone breathed on. | I have to put a number. | Then put one.
clerk child: That is a hundred and four rivets. | Which one is the best? | That is not how a count works. | It is that one.
worrier soldier: Did you hear that? | Yes. | What was it? | It was the ship. It is always the ship. | And if it is not? | Then I heard it first. Go and rest.
skeptic mystic: You do not know what is out there. | No. | You say it as though you do. | I say it as though I do not mind.
mechanic poet: What are you doing to that bolt? | Tightening it. | You did that yesterday. | It is a very good bolt.
child soldier: What was the war about? | A river. | Which side of it? | Both.
child skeptic: Are we lost? | You have to be going somewhere to be lost. | Are we going somewhere? | Ask the one with the cup. | I did. They looked out of the window.
clerk worrier: I have a list of everything aboard. | I have a list of everything that could happen to it. | We should put them together. | I already did. It is a book now.
mystic mechanic: The heart is singing tonight. | That is the bearing. | What is it singing? | That it wants oil.
poet skeptic: I have written something about you. | I would rather that you had not. | It is only one word. | Which word? | Regardless.
soldier poet: You left your lamp on. | I was thinking. | Think in the dark. It saves the lamp. | What if I think of something? | Then put it on.
child clerk: Where do numbers go when you have finished with them? | In the book. | And then where? | Then I close the book. | Do they mind?
any any: Do you ever hear a gap in it? The hum? | Yes. | Where? | Just after me.
any any: They have gone to sleep. | How do you know? | The ship breathes out. | I thought that was the vents. | So did the vents.
worrier mechanic: What if it breaks? | I mend it. | What if you break? | You mend me. | I do not know how. | Hand me that. I will show you.
mystic skeptic: Everything returns. | My good pencil did not. | It is on its way. | It has been nine years. | It is a pencil. It is small. Give it time.
soldier worrier: Which one of us is on watch? | I am. | You were on last night. | I am always on watch. I just do not always have the title.
poet child: What are you looking at? | The gap between those two hills. | There is nothing in it. | I know. Is it not good?
clerk skeptic: You signed for this. | I initialled it. | It is the same thing. | It is half as sorry.
any any: How many of us are there aboard? | Do not count. | I was only going to | I know. Count the cups instead.
mechanic child: Hold this. | What is it? | The small end of a big problem. | Is it heavy for you, too?
mystic worrier: It is only the dark. | That is what I said. | You said it as though it were on fire.
soldier clerk: Anything to report? | It was quiet. | Put that down. | I did. I underlined it. | Good. People forget that it happened.
skeptic child: That is not a face. That is a pattern of dents. | It is smiling. | It is dents. | It is smiling at you. | Hm. Good evening.
any any ?night: They put the lamp out. | Yes. | Are you all right? | Yes. Are you? | Say something else. | The kettle is still warm. | Oh, good.
poet mechanic: Do you not find it sad, how small we are? | Small parts hold it together. | That is quite good. | It is just how it is made.
any any: What do you think they are looking for? | I do not think they are looking. | What, then? | I think that they are listening, and it happens to have a view.
any any ?ringed: Were they always like that? | Like what? | I cannot remember. | No. But they were always going to be.
clerk mystic: That does not add up. | What does it do instead? | It sort of leans.
worrier child: Do not go near the edge. | I can float. | Do not go near it anyway. | All right. | Thank you. | You could come and not go near it with me.
soldier skeptic: You came back for me, on that ridge. | I had left something there. | What? | It does not matter. I have got it now.
mechanic clerk: Pass me the nine. | It is marked as a seven. | It is a nine. It has had a hard life. | I will amend the drawer.
any any ?counted: It went past you, too? | Yes. | What did you do? | I thought of an odd number of things. | Which? | You. The kettle. The way home.
child mystic: What is the hum for? | So that none of us has to be the one who stops it. | What happens if one stops? | We hum their part. | Even me? | Yours is the easiest. It goes up at the end.
any any ?took: Is it still humming? The shelf? | Yes. | Do you like it? | It is the most beautiful thing that I have ever heard. | That is not what I asked.
any any: If we were to be put in order, where would you stand? | Next to you. | That is not an order. | It is the only one that I would stand in.
poet worrier: Listen to that rain. | I am listening to the seals. | And? | It is a lovely sound, on the outside of a seal.
any any ?storm: That was close. | Four seconds. | Are you counting? | Somebody should. | Count slower.
`);
