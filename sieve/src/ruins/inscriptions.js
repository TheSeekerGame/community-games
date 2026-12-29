// The Remainders: what is left of those who lived on these worlds, and what they left written.
//
//   inscription(world, index, rng?) -> { title, lines:[...], id, key, voice, rare }
//     index: which site on this world (0, 1, 2...). Sites of one world share its people: the same names, plants,
//     months and numbers turn up again, and no sentence is used twice there until its kind has run out.
//     Any whole number will do for index. The result also has .text (the lines, joined) and prints as itself.
//     id: the authored fragment ("shore.4"), for a collection of what one has read; key: this very text.
//   FRAGMENTS: how many ids there are.
//
// Nine hands. house: people with kitchens. shore: people with boats. office: the ones who tried to deal with it.
// choir: songs. crew: explorers from somewhere else, much earlier. stone: the oldest, few words, half worn away.
// left: those who were left over, afterwards. child. letter. They do not agree about what happened. Something
// came, counting. What it could share out evenly, it took.
//
// Format: `# hand` then one form per line, "Title :: line | line". [rule] draws from RULES, {slot} from the world.
import { Rng, hash2, hash3, hashStr } from '../core/hash.js';
import { STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { ecologyOf } from '../essence/ecology.js';
import { nameSpecies, low } from '../essence/names.js';
import { D, tierOf } from '../core/numbers.js';

const FORMS_TEXT = `
# house
For closing the house :: [close] | [close] | [close] | [close] | [closelast]
Soup for {all} :: [soup] | [soup] | [soup] | [souplast]
On the door frame :: {p1}, four winters, standing on something. | {p1}, six. {p2}, three. | {p1}, nine. {p2}, six, would not take the boots off. | {p2}, seven. | [frame]
Rules of the table :: [table] | [table] | [table] | [tablelast]
To whoever has the house next :: [next] | [next] | [next] | [nextlast]
Whose turn it is :: Water, {p1}. Lamps, {p2}. Stairs, {p3}. | Water, {p2}. Lamps, {p1}. Stairs, {p2}. | Water, {p1}. Lamps, {p1}. Stairs, {p1}. | [turn]
Bread, in {month} :: [bread] | [bread] | [breadlast]
In the cellar :: [cellar] | [cellar] | [cellar] | [cellarlast]
Cut under the sill :: [sill] | [sill]
For a child who will not sleep :: [sleep] | [sleep] | [sleeplast]
What {p1} always said :: [said] | [said] | [saidlast]
# shore
Boats, {month} :: [boat] | [boat] | [boat] | [boatlast]
Knots :: [knot] | [knot] | [knot] | [knotlast]
The night of it :: [night] | [night] | [night] | [nightlast]
What the tide left :: [tideleft] | [tideleft] | [tideleft] | [tidelast]
Rules of the water :: [water] | [water] | [water] | [waterlast]
On a bench, facing out :: [bench] | [benchlast]
Names of boats :: [hull] | [hull] | [hull] | [hulllast]
Where the {fish} go :: [fishing] | [fishing] | [fishlast]
# office
Minutes of the {nth} sitting :: Present: {few}. Apologies: [apology] | Item one. [item] | Item two. [item] | [minutes]
Notice to all households :: [notice] | [notice] | [notice] | [noticelast]
Return of population :: In {month}: {all}. | In {month2}: {half}. | The year after: {left}. | The year after: {left}. | The year after: {left}. | [return]
Declaration of one not present :: Name: {p1}. | Relation to the household: [relation] | Last seen: [seen] | Reason for absence: [reason]
Memorandum, not sent :: [memo] | [memo] | [memolast]
Complaint, and reply :: [complaint] | [reply]
To our own counters :: [counter] | [counter] | [counter] | [counterlast]
Lost property :: [property] | [property] | [property] | [propertylast]
# choir
For skipping :: [couplet] | [couplet] | [refrain]
To put a child to bed :: [couplet] | [lull] | [refrain]
For hauling :: [haul] | [haul] | [refrain]
To be sung with a line left out :: [couplet] | [couplet] | [couplet] | [gap]
For {p1}, who had no voice :: [couplet] | [lull] | [songlast]
Round, for three. We are two :: [haul] | [couplet] | [songlast]
# crew
Station log :: Day {d1}. [log] | Day {d2}. [log] | Day {d3}. [late] | Day {d4}. [loglast]
Handover notes :: [hand] | [hand] | [hand] | [handlast]
Taped to the generator :: [tape] | [tape] | [tapelast]
Stores :: [store] | [store] | [store] | [storelast]
Recording, partly lost :: [rec] | [rec] | [rec] | [reclast]
Written on a glove :: [glove] | [glovelast]
For whoever relieves us :: [relief] | [relief] | [relieflast]
# stone
:: [old] | [old] | [old] | [oldlast]
:: [old] | [worn] | [oldlast]
:: [law] | [law] | [law] | [lawlast]
:: [old] | [law] | [worn] | [old]
:: [askold] | [oldlast]
# left
House rules. We are {left} :: [leftrule] | [leftrule] | [leftrule] | [leftlast]
The dance :: {Left} came. That is {pairs} pairs, and one over. | [dance] | [dancelast]
How to be counted :: [advice] | [advice] | [advice] | [advicelast]
List of the left over :: [over] | [over] | [over] | [overlast]
To those who ask :: [ask] | [ask] | [asklast]
Meeting house wall :: [meeting] | [meeting] | [meetinglast]
A wedding, in {month} :: [wedding] | [wedding] | [weddinglast]
# child
My name is {p1} and I am {few} :: [kid] | [kid] | [kid] | [kidlast]
What I know about it :: [know] | [know] | [know] | [knowlast]
Spelling :: The house is warm. The house is warm. | The {herb} is in flower. The {herb} is in flower. | [spell] | [spelllast]
How to hide :: [hide] | [hide] | [hide] | [hidelast]
Things I am not scared of :: [brave] | [brave] | [brave] | [bravelast]
# letter
{p1} :: [dear] | [dear] | [dear] | [dearlast]
If you come back :: [back] | [back] | [back] | [backlast]
Not posted :: [dear] | [post] | [postlast]
Things you left here :: [yours] | [yours] | [yours] | [yourslast]
To {p1}, from {p2} :: [between] | [between] | [betweenlast]
`;

const RULES_TEXT = `
@close
Bank the stove. Do not put it out. Putting it out is for people who are sure.
Turn the cups over. It is not only dust that gets in.
Fold the blankets in three. Never in two.
Water the {herb} by the window. It will forgive you until spring.
Wind the clock, and let it run down by itself. It should not stop because of us.
Put the salt where the next people will look for it.
Leave one chair pulled out. It spoils the count.
If the door sticks, lift and push. Write that on the door.
Take the washing in, even if it is wet.
Open the hen house. They will work it out.
Do not sweep the step. Let there be a little of us on the step.
Put {p1}'s boots by the door, in case.
The third stair is loose. Leave it loose. We always knew who was coming.
@closelast
Do not lock it. Nothing that comes would be stopped by that, and somebody cold might be.
Say the names once, going down, a stair for each. There will be a stair left over. Good.
Then go. Do not look to see how many you are.
Leave the lamp. I know. Leave the lamp.
Then stand in the yard for a minute. You are allowed a minute.
@soup
An onion for each person, and one for the pot.
{herb} roots, the small ones, scrubbed and not peeled. {p1} peels them. {p1} is wrong.
A bone, if there is a bone. If there is no bone, tell it about the bone.
Salt, then wait, then taste, then salt. Everybody forgets to wait.
Cook it until the window goes white.
Bread from the day before. Not today's. Today's is for looking at.
Stir it the way that you came in.
A handful of {herb}, put in last, and only if it has been a hard day.
If somebody comes to the door, it was always meant for one more.
@souplast
It feeds {all}. We are {left} now. I do not know how to make less.
Put a bowl out for the one who is late. There is always one who is late.
Eat it hot. We used to talk first, and let it get cold. Eat it hot.
{p2} says that it wants pepper. {p2} has never been happy, and is still here.
@frame
Here is where I would have put {p1}.
{p2}, eight. {p2}, nine. {p2}, ten. {p2} is doing the marks alone now, and is not reaching.
The next mark is yours, whoever you are. Stand up straight.
Then a line with no name, much higher than any of us. We did not make it.
@table
Set one place more than you are.
Nobody sits until the last one is in, and the last one is always {p1}.
Do not say how many, out loud. Say: all of us.
If we are an even number, somebody eats standing up. We take it in turns.
The youngest gets the crooked spoon. It is an honour. Tell them that it is an honour.
No hats. No knives pointing at anyone. No counting the potatoes.
A guest is the one left over. Ask them in. Ask them in quickly.
@tablelast
We were {all} at the long table, the year that it came. | We had stopped setting the extra place. We were so sure.
If you are reading this at the table, there is a {herb} loaf in the tin.
The extra place has a chip in the bowl. That is how you know that it is the right one.
@next
The window in the back room only opens if you apologise to it.
You will hear something on the stairs at night. It is the stairs.
There is a {beast} that comes to the door at dusk. It is not ours. We feed it.
The {tree} was here before the house. Ask it before you move anything.
The well is good. Let the bucket down slowly, it was my father's.
Do not paint over the kitchen wall. You will see why when the sun gets round.
The bed goes under the window. We tried it everywhere else for you.
You may find a button. We have looked for that button for years.
@nextlast
We were happy here. I thought that somebody should put that in writing.
We did not leave because of the house. Please tell the house.
If we come back we will knock. If we do not knock, it is not us.
It is yours now. It always takes a week to believe that.
@turn
Nobody has crossed it out. I do not like to be the one.
Water. Lamps. Stairs. It is a small house, really.
{p2}, if you are reading this, it is your turn.
@bread
The {herb} flour rises slowly. So does {p1}. Start them both at the same time.
Knead it until it stops arguing.
Two loaves is asking for it. Make three. Make a small one, if you cannot make three.
Put it near the stove, not on it. It wants to be asked.
Cut a line across the top, so that it knows where to open.
@breadlast
We gave a loaf to the tall one at the gate. It broke it exactly in half, and gave us back both halves.
The smell will bring people. That is what it is for.
I have made it for {left} years, and it has never once come out the same. Thank goodness.
@cellar
{few} jars of {herb}, the good year.
Apples, laid out so that none of them touch. {p1} did that. It took a whole day.
One bottle that we are saving. I do not remember what for.
A sledge. A smaller sledge.
String. More string than I would have thought.
{p2}'s letters, tied up. Nobody has read them. Everybody knows.
@cellarlast
And {few} chairs, from when we thought we could fit under here.
I came down for the apples, and I heard it going through the rooms upstairs. It was so tidy. | I am still holding the apple.
The bottle is still there. Have it. Tonight will do.
@sill
{p1} sat here.
It is a good window for rain.
You can see the road from here as far as the {tree}. I know that, because I have looked.
I am not waiting. I just like this chair.
Every evening the light gets as far as this mark. Then it goes back.
We carved this while the grown-ups were deciding.
@sleep
Tell them that the wind is only the {tree}, turning over.
Tell them about the {beast} that could not find its other shoe.
Leave the door open the width of a hand.
Sing the one about the ferry. Leave out the end.
Let them count the stars, but not up to anything.
@sleeplast
When they ask if it will come back, say: go to sleep. It is not a lie. It is an instruction.
Stay until they let go of your sleeve. Then stay a bit.
Tell them that they are one too many. Tell them that it is the best thing anybody can be.
@said
Never trust a flat stone.
If it fits perfectly, somebody has been at it.
There is no such thing as leftovers. There is tomorrow.
You can tell a house by its second-best cups.
A thing is not lost if you know who has it.
@saidlast
We took no notice. We have had to say it all to each other since, in the voice.
{p1} was not in, when it came. {p1} was out in the rain, looking for a {beast}. | {p1} was always right.
@boat
Out at first light. Back by noon. {few} baskets. {p1} fell in.
Wind from the wrong side. Stayed in. Mended.
Out. Saw nothing. A good day.
{p2} says there is a light under the water, past the bar. {p2} was told to go to bed.
{Fish}, more than we could lift. We let half of them go. It felt rude not to.
Fog. Rang the bell for {p3}. Rang it until {p3} asked us to stop.
Two boats out, two boats back. Somebody ought to have thought about that.
Calm. Too calm. The water had been ironed.
@boatlast
{all} went out. The sea was flat, and it was marked in squares. We are on the shore, still.
One boat came back with nobody in it. The nets had been folded.
No boats. There are boats. There is no one to say: boats.
Out. I went on my own. I came back on my own. I am writing it down so that it is a crew.
@knot
The one for a boat you are coming back to. Twice round, and leave a tail.
The one for a boat that you are lending. The same, but watch them tie it.
The one for a child, round the middle, that they are not to know about.
One that my grandmother did in the dark. I have the end of it here. I have never found the beginning.
The one for holding two ropes that do not want to know each other.
@knotlast
The one with a loose end. Always leave a loose end. It could not do anything with a loose end.
All of them come undone. That is what makes it a knot, and not a mistake.
The last one is not for anything. It is to have something in your hands.
@night
It stood on the water, a little way out, and said numbers.
It was not dark. People say that it was dark. You could see everything, and it was all the same size.
The dogs were quiet. It had started with the dogs.
It did the boats first. Then the houses, from the left.
It was very careful with the old people.
{p1} threw a stone at it. It caught it, and put it with the other stones.
You could hear people saying: here. Here. Here. As if it were school.
It said our number, and it stopped. It went back up the beach and began again.
@nightlast
I was under the upturned boat, with {p2}, and the cat. That made three.
We came out one over. {p1} had not told anyone about the baby.
In the morning there was a line along the sand, very straight, and on this side of it there was us.
It went out with the tide. I do not think that it needed to. I think it just liked the look of it.
@tideleft
A door. We have stood it up, on the beach. People go through it, when they need to have gone somewhere.
One oar. One oar. One oar.
A bottle with a note in. The note said: have you got the other oar?
Glass, gone soft.
A whole field of {herb}, on its side, still in flower.
A bell, that we did not ring.
Somebody else's washing, still pegged to the line.
@tidelast
It always comes in odd lots. That is how we know that it is still the sea.
It takes one thing, every night, and leaves one. We have never caught it out. It is not that sort of counting.
Nothing today. I went down anyway, and stood where the things would be.
@water
Do not whistle. It is not that anything will come. It is that you will want to hear it answer.
Never go out in a pair. Go alone, or take a third. Take a bad singer.
If you see your own boat, coming the other way, lift one hand, and do not stop.
What the water gives you, it is lending.
Say the name of the place you are going to. Say it to the boat. The boat has to get there, too.
@waterlast
If it asks how many you are, you did not hear.
Come home while you can still see the {tree}. If you can only see it in your mind, come home faster.
The rest you will learn by getting wet.
@bench
For {p1}, who liked to sit here and be no use.
{p1} and {p2} sat here every evening and disagreed about that cloud.
Put here by the {left} who came back up the beach.
You can see the place from here. You cannot see what happened there. It is a very good view.
@benchlast
Sit down. You have been carrying something. It will keep.
There is room for three. There is always to be room for three.
If you are crying, that is what the bench is for. If you are not, there is also the sea.
@hull
The Second Opinion. {p1}'s. Leaks.
The Good Coat. Went to the bar and back {left} times.
The Never Mind. She was built from what was left of the Mind Out.
The Aunt. Nobody would race her.
The Odd Shoe. Not found.
The Thursday. Launched late, on a Friday.
@hulllast
The Leave It. {p2} was asked what to call her, and was busy.
And one with no name. We were going to do it that evening.
All out. All out. All out. The Odd Shoe is overdue, and that is why I am still writing.
@fishing
Under the ledge at dusk, when the {herb} drops its petals.
They come up for bread, and for arguments.
Go to where you had no luck last time. They will have relaxed.
Big ones, by the old wall that goes down into the water. We do not know whose wall.
@fishlast
Throw back the first one, and tell it to say that you were kind.
I never caught much. I am putting down where they are, because I will not be going now. | Somebody might like the walk.
@apology
{p1}, taken.
{p1}, {p2}, and the whole of the east side.
none received. That is not like them.
{p3}, who has sent a pie.
the chair, whose chair is here.
@item
The door. It was agreed that there should be a door.
Whether to answer it, if it asks. Carried, {few} to {two}. {p1} wished to be recorded as frightened.
That a number is not an answer. Noted.
Whether we might be fewer. {p2} asked who. Nobody replied. Item closed.
That it be offered the goats. The goats have been offered.
That everyone be asked to have been somewhere else.
The bridge. Deferred, as at every meeting for {left} years. There was laughter.
Whether it can be wrong. The archivist was sent to look for an example.
@minutes
There being no other business, and no others, the meeting closed.
Date of next meeting: yes.
The vote was tied. It has never been tied before. We looked at one another. Somebody ran for {p3}.
It was moved that we go home and be with people. Carried by everyone, at once.
@notice
You will be counted on the {nth} day of {month}. Please be at home. Please be an odd number.
If you are two, borrow someone. If you are borrowed, bring a chair.
Dogs are to be declared.
Do not hide children. It is not looking for children. It is looking for sets.
Do not embrace while it is in the room. It rounds up.
Persons expecting should say so. It may help. It may help everyone.
@noticelast
We are aware that this notice is late. We are aware of what has happened on your street.
This office is one person. She will be staying at her desk. If you bring yourself, that is two. Please think.
Thank you for your patience, which was the last thing that we had plenty of.
@return
The figure has stopped falling. We do not know what to do with the pen.
We have checked it three ways. It will not go into anything. We had a small party.
There is nobody to send this to. I have sent it.
@relation
son of the house.
lodger. More of a brother.
the one who did the talking.
we had only just met.
@seen
going back for the {beast}.
at the window, waving. I waved.
in {month}, in the good coat.
in my sleep, most nights. Is that what you mean?
@reason
was counted.
it said one, and one, and one, and then it said our name for the street.
there were four of us. There was nothing wrong with any of us. There were four of us.
you know the reason. You printed the form.
@memo
We propose to count ourselves first, and to hand it a figure that it cannot use.
It has been asked what it wants. It said: the remainder. | We do not think that was a threat. We think that it was homesick.
It is not cruel. Please stop putting that in the reports. It wipes its feet.
It has never taken anything that it could not have put back in the same order.
Observed again today, in the square, lining up the pigeons.
It asked {p1} for a pencil. {p1} gave it a pencil. It gave {p1} half.
@memolast
I recommend that we do nothing, together, in a group of {left}.
We may have misunderstood. It may be that it is trying to give everyone the same.
I was going to end with a number. I have thought better of it.
@complaint
Sir. It has taken my wife, and it has left me her sister, and I would like to know on what principle.
Sir. I had two very good ladders.
Sir. It counted my house as one, and we are nine, and we are not on speaking terms.
@reply
Your complaint has been divided among the staff. There was one line over. | It was the bit about the garden. We have kept it.
We understand. There is no department for this. I have opened one. I am in it.
Dear neighbour. Come round. There is soup.
@counter
Count with your hand open. A closed hand looks like a decision.
Look at them when you say the number. It is the least that you can do. It is also the most.
Somebody will try to be counted twice. Let them.
Round nobody down.
If you lose your place, begin with the smallest one again. They like it.
@counterlast
You will hear it, some way behind you, doing the same work, but better. Do not compete.
At the last house you will find that you have forgotten to count yourself. | That is the one that saves us. Leave it like that.
@property
One glove, left. One glove, left. One glove, left.
A birdcage, open.
{p1}'s good scissors. {p1} will say that they were never lost.
Half of a letter. It is the kind half.
A key, with a label. The label says: not this one.
@propertylast
It left these because each of them is only one. We have not the heart to match them up.
To be claimed by the end of {month}. That was a long time ago. We have moved the end of {month}.
@couplet
One for the door and one for the stair, | and one for the one who was never there.
Set out the cups, and set out one more. | Somebody always comes in at the door.
Two by two they went over the hill. | I was the odd one. I'm standing here still.
It folded the fields and it folded the sea, | it folded my sisters, and could not fold me.
Odd is the button and odd is the shoe. | Odd is the reason I'm singing to you.
Bread was for six and the beds were for eight. | I laid the table. I came to it late.
Row out at evening and row back at dawn, | one in the boat, and the others are gone.
What did it want? It wanted it neat. | What did it leave us? One pair of feet.
Tall in the doorway and thin on the stair, | it counted the buttons and passed the bear.
Six for the river and six for the hill. | Three of us hid, and we're hiding there still.
@lull
Hush, said the river, and hush, said the stone. | Nothing can halve you when you are alone.
Shut up the {beast} and shut up the light. | Nobody's counted asleep in the night.
Lie on the left side and leave me the right. | I'll be the odd one. I'll sit up tonight.
The {tree} is a ladder, the moon is a cup. | You are the one that it couldn't add up.
@haul
Heave for the many, and heave for the few, | heave for the one who was better than you.
Pull for {p1}, and pull for {p2}. | Pull for the place where the others got through.
Over the bar and over the sand, | over the heads of the ones on the land.
Heavy the morning and heavy the net. | We're not all here, but we're not finished yet.
@refrain
And one left over, one left over, | one left over to sing.
Count me in, count me out, | nobody knows what the count is about.
Lay it down easy, and lay it down slow. | One of us stays so that one of us can go.
Round we go, round we go, never the same. | It had our number. It hadn't our name.
@gap
. | (Here you breathe, and look at each other. That is the line.)
. | (Leave this one out. It was {p1}'s.)
. | (It stood outside for the whole of the song. At this line it lost its place, and went away.)
@songlast
(There is another verse. Ask {p2}. Do not ask {p2} in the evening.)
(We sang it to the tall one, once. It stood very straight. It asked for the number of verses.)
(Sing it badly. It matters that you sing it badly.)
@log
Instruments agree with each other. That is new.
{p1} has named the hill. We are to use the name.
Found a wall. Nobody has a theory. {p2} has a theory.
Coffee is down to the second tin. Morale is on the same tin.
The {tree} on the ridge is not where it was. We have re-drawn the ridge.
Lovely light. Put that in the log, {p1} said. It is in the log.
Tracks round the camp. One set. They go round {few} times, and then they are neat.
{p3} heard singing. It was {p2}.
@late
Counted the tents. Counted them again. It is only that someone else was doing it at the same time.
We wake up in a row. We do not go to sleep in a row.
Radio works. It is reading us a list. We are not on it yet.
The stones we took for samples have been put back.
{p2} will not come out of the store. {p2} says that it is the only room with one of everything.
@loglast
It is very courteous. It waits for you to finish your sentence. I am going to make this a long
{p1} walked out and stood beside it, so that we would come out uneven. | {p1} did not say anything about it. I am saying it here.
We came to measure this place. I would like it noted that this place was very patient about that.
We are {left}. We should have been {all}. We have not worked out what to do about breakfast.
@hand
Pump three sulks. Talk to it.
Do not adjust the clock. It is wrong, but we have all got used to where it is wrong.
The {beast} by the tank is called {p1}. The other {p1} knows, and is fine about it.
If the lights go, it is the lights. If the dark goes, wake me.
There is a mug at the back that nobody uses. Wash it anyway.
Sign for everything. Then if you vanish there will be handwriting.
@handlast
About the fourth night you will feel that somebody has just finished counting you. | You get used to it. No. You do not.
That is everything. It is a good post. I would stay, if it were not for the staying.
You are now in charge. It is mostly sitting. The sitting is the part that matters.
@tape
DO NOT TURN OFF. This means you, {p1}.
If it is humming, it is all right. If it is humming a tune, get {p2}.
Fuel goes in here. Not there. There is where we keep the biscuits.
Kick it. Not there. There. Say sorry.
@tapelast
Somebody turned it off. It is still running. We would like that person to stay calm, and turn it back on.
It has outlasted {few} of us. When you leave, leave it on. It is the only light there is on this side.
@store
Rope, {left} meters. Lamp oil. Two spades, one of them {p1}'s.
Tins, no labels. We call it dinner roulette. {p2} got peaches.
One violin. Nobody will say who.
Boots, right, {few}. Boots, left, {few2}.
Seeds, packed for some other world. We planted them anyway.
@storelast
All items present in even numbers have gone. We never noticed how much of what we had came in pairs.
Please do not tidy the store. We think that is what it likes.
@rec
yes, it is on. It is on. Say something.
(wind) no, further left. There. Do you see how it
what did you have for breakfast. Just talk. I am only setting the
(laughter) you cannot name it after your mother.
is it getting nearer, or is it getting
there are {few} of us here, and there is a really beautiful
@reclast
(a very long time with nothing. Somebody breathing. Somebody putting a cup down.)
one. One. One. One. (This is not one of our voices.)
all right. That will do. Leave it running, though. Leave it
@glove
Hands too cold for the book.
Fog came down at noon. {p1} went ahead to look, and has been ahead ever since.
I can hear the others. They are all the same distance away.
@glovelast
If found, there is another one just like it. That is me.
It is all right here. It is all right. There is a {herb}.
@relief
You will have been told that we are difficult. We are only not many.
We kept to the hours, as asked. We made up some more of our own.
There is a drawing on the inside of the door. {p1} did it. It is of you. {p1} guessed.
Nothing works. All of it runs.
@relieflast
You are later than they said. We are not cross. Come in. How many are you? Do not say. Come in.
We could not wait any longer, and so we have waited a different way. Look under the {tree}.
@old
It came.
It was not angry.
It asked our number. We were proud. We told it.
What could be halved, it halved.
We were {all}. It was glad of us.
It made no noise. We made no noise.
It took the king and the goats in the same hand.
It touched each one. Here. On the brow.
What it could open, it opened, and there was less in it than we had thought.
@oldlast
We came out uneven. It left.
We are what could not be shared.
The lights it left up there are the ones that would not open.
{left} stones for the {left}. For the others there is the flat ground.
It looked back. Write that. It looked back.
Between the lights, where it is dark: that was all somebody's.
@worn
(Here a hand's width has been worn smooth. Many people have touched it.)
(Three lines, cut out again, with some care.)
(A row of marks. The last is only begun.)
(This line is in another hand. It says: no.)
@law
Do not be many. Be one, beside others.
Do not build two of a thing.
Leave the wall unfinished. Leave the song unfinished.
Let the stranger in before you sit.
Give the child a name that cannot be shortened.
Do not stand in rows, for any king.
Do not stack the bowls.
@lawlast
When you are asked how many, laugh.
This is the last law. There is a space after it. Leave the space.
Keep the crooked one. Keep the crooked one. Keep the crooked one.
@askold
Who was it? | A guest. | What did it eat? | The middle.
Was it large? | It was as large as whatever it was looking at. | Was it one? | It asked us that.
Did you fight? | We stood in a line. | Was that not brave? | It was exactly what it wanted.
Where has it gone? | On. | Will it come again? | It has the rest to do.
@leftrule
Nobody eats alone unless they have asked to.
The good chairs are for whoever has had the bad day. There is to be no competition.
Sing in the bath. It lets the rest of us know.
If you hear counting, start talking. It does not matter what about.
You are allowed to be glad. This was voted on. It was close.
Nobody asks why it was them.
Birthdays are kept. All of them. Yes, theirs too.
If you find a pair of anything, give one away.
You may talk to the empty chair. You may not answer for it.
The dog votes.
Whoever wakes up from it first puts the kettle on.
Do not say lucky. Do not say chosen. Say: over.
Late is not a fault here. Late is most of us.
@leftlast
The door is not locked. It never was. That was not the kind of thing it was.
The last one to bed says good night to all of them. It takes a while. Do the whole list.
And if anybody new comes up the road, we do not count them. We ask if they have eaten.
We are nobody's first choice. It has been a great relief.
There used to be a rule nine. It was {p1}'s. We still keep it. We have forgotten what it is.
@dance
Nobody leads. It is a mess. It takes hours.
There is a step in the middle where everybody stops, and looks at the door, and then goes on.
The one over plays the fiddle.
The one over holds the coats, and is danced with last, and longest.
Every time the music stops, you change, so that it is somebody else who is over.
{p1} asked the broom. The broom was very good.
@dancelast
We take it in turns to be the one over. People have begun to ask for it. | You can see everybody's face from there.
The tall one stood at the window all night. It had one hand up, counting us in. Somebody ought to have asked it.
We are none of us good at the fiddle. We have never been so happy.
@advice
Keep something in your pocket that nobody knows about.
Answer to more than one name.
Stand where you would stand if there were one more of you.
Start an argument. It cannot do anything with an argument. It has to wait.
Be late. It allows for a great deal, but not for late.
Go back for something. Anything. Go back for the cat.
Stand next to people that you do not match.
Have a limp, or a tune, or a grudge. Give it something to catch on.
When it gets to you, think of someone who is not there. It has to start again.
Do not hold your breath. It likes that. It is very regular, holding your breath.
@advicelast
We have been asked if we were brave. We were in the wrong place, at the right time, with our shoes off.
If you see somebody standing alone, go and stand by them, but not too near. That is all we have learned.
None of this works. It is just what we were each doing at the time.
Or be a remainder already. Most people are. They go to a lot of trouble to hide it.
And if it takes you, go gently, and go last, and leave something on the stove.
@over
{p4}, who had stepped out to look at the weather.
{p1}, who was up the {tree}, and has never explained it.
{p3}, who had just that minute been forgiven, and was not concentrating.
{p2}, who thought that it was somebody else's turn.
The piano tuner, who was not from here, and still is not, but stays.
{p1}, who was late.
{p2}, who had gone back for the dog.
{p3}, who was asleep in the {herb}, and nobody could say where.
{p4}, who had been told that it was tomorrow.
{p1}'s aunt, who would not stand where she was put.
{p2}, who was in the bath.
A baby that nobody had mentioned yet.
{p3}, who was being two people at the time, over some money.
@overlast
There was no plan. People ask us about the plan. {p2} was in the bath.
It is a list of people who were not where they ought to have been. I have never been so fond of a list.
That is how it was decided. There is nothing else to it. We have looked.
And me. I was doing the counting.
We used to wonder what we had in common. We do not wonder now. We have supper.
@ask
It was here for one afternoon. People always want it to have been longer.
You may see the place where it stood. It is a field. We let the children play there. It was only ever standing.
We used to say that it took them. Now we say that it kept them. We are trying out the word.
It was polite. We mention that because nobody believes it, and because it was the worst part.
Yes, we were here. No, we did not see its face. It was not that it had none. It was busy.
You will want there to be a reason. There is a view, instead. Come and look at the view.
We do not know where they are. We think that they are together. That was rather the idea.
It was not a judgement. A judgement would have been interested in us.
No. We do not hate it. Have you ever tried to hate a tide?
@asklast
Is that rain? Come in. We can go on being asked indoors.
You asked that very kindly. Most people ask as if we had won something.
We have a question, too. How is it, out there? Are there still too many of you to know by name?
And now you have to eat something. That is the other half of asking.
Some of us think that they were the ones who were saved. We let them say it. | It is not the worst thing to think, at night.
Ask {p1}. {p1} will tell you something different. That is why there are {left} of us and not one book.
@meeting
Lost: one glove. Found: one glove. They do not match. We have introduced the owners.
There is a hole in the roof, over the third bench. It has been kept. You can see out.
The bell is rung once. Never twice.
All welcome. Particularly you.
The clock is wrong, on purpose.
Please take a hymn sheet. There is one short. There is always to be one short.
Minutes of the last meeting: we met.
We used to have a list of names here. People kept touching it. This is what is left of the list.
@meetinglast
If you are the first to arrive, put the lamp on, and say who you are. It is only polite, to a room.
{Left} chairs, in no order. If you find them in rows, tell somebody at once.
We leave one window open, on that side. It may want to come back and say something.
@wedding
The cake was cut into {left}. It took all morning, and two aunts.
It rained. {p4} said that it was lucky. We looked at {p4}, and then we all laughed, for quite a long time.
{p1} to {p2}. That makes two, so {p3} is to live with them for the first year. {p3} has agreed. {p3} snores.
We threw {herb}. It got into everything.
There were {left} of us, and a goat. The goat was to be on the safe side.
Nobody said: two become one. There was a silence, where it goes.
@weddinglast
They promised to be uneven, for as long as they could.
Something tall stood out on the hill until it was over. | When we looked again, there was a present. It was half of a plate.
@kid
When I grow up I am going to be {few} people.
{p1} rhymes with nothing. I have tried.
I have a tooth out. It is under the {tree}.
{p2} is my best friend, and {p3} is my other best friend, and {p2} does not know.
There is a {beast} that knows me.
I can count to a hundred, but I am not allowed to now.
My mother says to stand crooked.
I had a brother. I still do, my mother says, just not here.
I found a stone with a hole in it. You can see everything through it, but only a bit at a time.
@kidlast
The tall man looked at me for ages. Then he looked at his fingers. I showed him mine. I have {six} on one hand.
If you find this, put your name too. There is a lot of wall.
I am going to be a boat.
@know
It is as tall as the {tree}, or it stood next to the {tree}.
It does not like it when you wriggle.
It said one to me. I said one back. It went and stood somewhere else for a bit.
Grown-ups say it did not hurt. How do they know? They are the ones who are here.
It put all my blocks in the box. They have never all gone in the box.
@knowlast
I think that it is looking for somebody. I think it does everyone in order so that it will not miss them.
That is all I know. {p2} knows more, but {p2} makes things up.
I left it a biscuit. In the morning there were two halves. I do not think that it knows what a biscuit is for.
@spell
The hose is warm. The house is wram. The house is warm.
{p2} is at the window. {p2} is at the window. {p2} is not at the window.
There are ten in the class. There are ten in the class. There are ten in the
@spelllast
(In red, very small:) Good. Mind your tails. We will go on with this tomorrow.
The house is warm. The house is warm. The house is warm. I am going to keep writing it until somebody comes.
@hide
Not in the cupboard. Everybody is in the cupboard.
Under the {herb}, if you do not mind beetles.
Be something else. A coat is good.
Hide by yourself, or be three. Never be two. Two is easy.
Do not think about your name.
@hidelast
If you hear me say ready or not, it is me. If you hear it say one, stay there.
It was a very good place. Nobody ever found me. You can come out now, people said. So I am telling you, too.
@brave
The {tree}. It is just standing there.
The stairs, going up. Going down is different.
{p1}'s dog. A bit.
The dark. It is the same as here, but with the light off.
@bravelast
It. I am not scared of it. I am scared of after it.
Being the only one. I have been practising. You just talk a bit louder.
@dear
Somebody laughed in the street today, exactly like you. I followed them for a bit. It was only a person.
The house makes your noise, on the stairs, at ten. I know that it is the wood. I say good night to the wood.
I have moved the bed. You would hate it. Come and hate it.
The {herb} came up again this year. I did not do anything. I was very moved, and I shouted at it.
They say that I should put your things away. I have put them away in all the places where you left them.
{p3} asked after you, and then remembered. We both looked at the {tree} for a bit.
I have stopped laying two places. I lay three. It looks more as if something is going to happen.
I had a good day in {month}. I am telling you because it felt like going out without you.
I still sleep on my own side. It would only notice if I moved.
@dearlast
There is nothing wrong here. That is what is the matter with it.
I was angry that it took you. Now I am angry that it was so neat. You were never neat.
I am going to stop writing these. I said that in {month}, too. Good night.
It could not divide me, they said. They did not see me after.
@back
The key is where it was. I have not even moved the stone.
I may be out. If I am out, I am only at {p3}'s. If I am not at {p3}'s, sit down first.
I will be older. I am telling you so that you can get your face ready.
There is soup. There is always soup. It is a different soup.
Do not explain. You can explain tomorrow.
@backlast
Come in without knocking. I would like to look up and just have it be true.
If it is not you, if it is somebody else who is reading this, come in as well.
@post
I had a stamp. That is what is so stupid. I had a stamp the whole time.
It is only four lines. It has taken me {left} days.
I do not know which of the lights to send it to.
@postlast
So I am going to leave it here, where there is wind.
You will have worked it out by now. You were always ahead of me on the stairs.
@yours
One comb. I do not need to describe it.
The good knife. You said that you had taken it. You had not taken it.
Your half of an argument, about the {tree}. I have been doing both parts. You are winning.
Boots. I wear them. They are too big. That is the point of them.
A shape on the wall, where the sun did not get, because you were standing there every day, talking.
@yourslast
And me. Collect at any time. There is no hurry. There is a bit of a hurry.
I have tried to make a list that stops. It seems that you left all of it here.
@between
I do not think that we were ever a pair. I think that we were two odd ones, who sat near each other.
You held my sleeve, and it counted us as one. Did you know that it would?
It is raining here. If you are on the other side of it, it is raining on you, too, in the end.
I forgave you in {month}. I meant to say. I was busy forgiving you, and then it was winter.
@betweenlast
If we are ever in the same place again, let me be a bit late. Then look up.
I am the remainder of you. It is not a bad thing to be. I looked it up.
`;

// pieces that are written once, for places that are met once. {slots} still come from the world
const RARE_TEXT = `
# silent
Scratched on the only stone :: I was out with the boat. I came back up the path, and there was no path. | I have walked for {few} days. The only thing here is my own footprints. | I have begun to be careful where I put them. | If you find this stone, it is the one from our step. I had it in the boat, for ballast. | Please leave it here. It is all there is.
In a perfect hand :: Received. | One sea. One shore. Hills, various. | {all} houses, and what was in the houses. | It went evenly. There was no difficulty. | Nothing is owed. | Nothing is owed. | Nothing
How it was done :: First the people, and that was quick. | Then each house was two houses, and they were very good, and then each of those was two. | Then the hills. Then the light. | At the end it had one thing in each hand, and they were the same. | It put them both down. | It seemed not to know what to do with its hands.
Surveyor's note :: Level. Level. I have turned the instrument on its side to be sure. Level. | Nothing here is higher than anything else. | {p1} began to cry, and could not say why, and then all of us did. | It was the tear, {p1} said, after. It was the only thing here that was round.
For {p1} :: You said that it would be like sleep. | I have come back to look, and it is not like sleep. In sleep there is a shape in the bed. | I brought your cup. | I was going to leave it here for you, and I find that I cannot. | It would look so
Written very small :: They told me that there was nothing left. | I have found a corner. | It is about as big as a hand. The ground there is not quite flat. | I have not told anyone. | I come and sit by it.
What it sounded like :: People always ask. | It was like somebody folding sheets in the next room. | That is all. It went on for most of the afternoon. | You know how you stop hearing it. | And then you notice that they have finished.
Here was {world} :: It had weather. | It had {all} people, and a bridge that they argued about. | It came out even.
From the others :: Everything fits. | We do not mind. | We wanted you to know that we do not mind. | We were asked to say so in an even number of lines.
# dark
At the edge of the black ground :: It came here, too. | It went all the way round the outside, and it tried the door. | It tried for {left} days. We watched it, from the hill. | At the end it leaned its head against the rock, the way that you would with a horse. | Then it went away. | It was the only time that we were ever sorry for it.
Mason's marks :: Day one. A step cannot be cut here. | Day two. A step cannot be cut here. | Day three. We slept beside it. It is warm. | It is warm the way that a person is, through a wall.
Over a door, and there is no house :: Bring nothing here in pairs. | Take nothing away in halves. | If you are asked your number, say: one. | Say it again. | It is true, here.
For the whole ones :: Blessed is the last of the litter, and the long end of the rope. | Blessed is the loaf that nobody cut. | Blessed is the guest who came on the wrong day. | Blessed is what will not go into the box. | It shall be left out. | It shall be left.
Lamp log :: Lamp failed at the second vein. We did not need it. | {p1} says that it is like being inside somebody who is thinking. | Nobody wants to go back up. That is the problem. | I am writing it down as the problem.
To those who would hide here :: You will be safe. Nothing that counts comes in. | We were safe for {left} winters. | But there is nothing here that needs you. | Go home. Be counted, if you have to. | Somebody there has put your plate out.
Two hands, side by side :: It is lonely, {p1} said. | I said: who is? | The world, {p1} said. It has never been part of anything. | So we sat up with it until the morning. | There is no morning here. We sat up with it.
Notice :: Nothing to be had. No ore. No water. No shade, there being only shade. | It will not be broken, and it will not be sold. | People come all the same, and stand about with their hats off.
The other story :: My mother's people said that it was born in a place like this. | All one piece. No neighbours. Nothing to share. | They said that it went out to see what the others were made of. | It took them apart to look. It was very gentle. | It never did learn how to put them back.
Low down, by the light :: Come this far, and put your hand on it. | That is not a heartbeat. | We know what it sounds like. We have all had our hands there. | That is not a heartbeat.
# one
Breakfast :: Everybody who gets this far writes the same thing. | So I am going to put what I had for breakfast. | Bread. | It was very good.
The mark :: It came here first, or it came here last. We could not agree on it. | There is nothing here to share out. You could take one from it, once. | It did not. | There is a hollow, just there, where something very large sat down.
Before there were two :: If you have come to ask it something, so did we. | It does not know any words. | It was here before there were two of anything to talk.
On a smooth wall :: One. | (The rest of it is blank. It has been polished, and polished, and left.)
{p1} :: I have found the smallest place that there is. | I have put you in it. | There was room.
Instructions :: Stand here. | All of it was this. All of it was only this, set down next to itself, again and again. | You do not have to do anything about that. | You can sit down.
# deep
The long line :: My mother lived one world out from here. Hers lived one world out from that. | We have been coming in for {left} lives. | I asked her what was at the end of it. She said: fewer of us. | I have a daughter. She has started to look at the next light. | I know that look.
Correction :: The writing on the last wall is mine. | It is wrong. | I was younger, and I had only been left over once.
One wall, two hands :: It was a mercy. | It was not. | It took them all together. Nobody had to watch. | I watched. | Then it had not finished with you. | No. Come down, and eat.
What we kept :: One spoon. One left shoe. One half of a conversation. | One hill. We take turns to look at it. | One word for snow, and it was the wrong one, and we have come to love it. | One each. That was the rule, going in. | You will find that it was plenty.
The table :: They used to teach us that the suns were put there. | Nobody put them there. | Somebody shared out the whole of the dark, very fairly, and got up, and went. | Those are what was left on the table.
Door :: You have come through it. | Do not look round for it. | It is only a door from the other side.
To the next :: We thought that if we went far enough in, there would be somebody to ask. | There is a chair. It is still a bit warm. | We think that they went out to look for us.
It does not come here :: It did all of the easy ones first. Anyone would. | We used to say so, and laugh, and bar the door. | {left} years we have been the hard one. | Last night {p1} left a lamp on the wall, on that side. None of us said a word. | You can get tired of being what was left till last.
Count of the deep places :: The first, it broke with one hand. | The second, with two. | At the third it sat down and thought. | At this one it only knocked. | We did not answer. It said: I beg your pardon. | We have talked about that ever since.
# moon
Cut on the near side, facing it :: That is where we are from. The bright edge there, by the white. | We came up here, {few} of us, so as to be out of the count. | We watched the lights go off, in rows. | Then they stopped going off. It had come out wrong, down there. | It was wrong by us.
No air :: We write it down, because there is no air here to say it in. | It has made us careful. | {p1} and I have not quarrelled for nine years. | It takes too long to carve.
For my mother :: She weighed nothing at all, by the end. | Up here nobody does. | I carried her up in one arm. | She would have laughed.
Footprints :: These are ours. {p1}. {p2}. The small ones are the dog. | They will still be here when there is nobody who knows what a dog was. | Step wherever you like. | Not on the dog's.
Rota for the lamp :: Somebody has to be up here with a light. | It is so that they can look up, and see that one got away. | It does not have to be a good light. | {p1}, then {p2}, then {p1}, then {p1}.
What it is :: They took this out of the world, to see if it would go in evenly. | It did. | They did not put it back.
# rings
Of the ring in the sky :: There were two moons there, both of a size. | It tried to share them. | It is very beautiful. | We were married under it.
For the night of the ring :: Put out every light but one. | Then argue about whose. | That is the festival. That is all of it. | It has never once failed to be a good evening.
From a schoolroom :: The ring is made of {all} thousand pieces, all the same. | The teacher asked us which one we would like to be. | {p1} said: the gap. | {p1} was sent outside, and was not in, that afternoon, when it came.
# any
Coffee :: Burn it a little. Everyone will tell you not to. | Make a cup more than there are people. | Drink yours at the window. | The other cup is not for anybody. | That is the point of it.
In a tall, thin hand :: One. One. One. One. One. One. | I had it. | I had it, and somebody sneezed.
What it was called :: On the shore they called it the Evening. That was for what it did, not for when it came. | On the hill they called it the Fair One. They were being polite. | The children called it Tidy. | We do not call it. | That was always the trouble. Somebody calling it.
How to get there :: Go down past where the mill was. | Turn at the {tree} that is not there. | There is a gate. You will have to remember it open. | If you get as far as the sea, you have remembered it wrong.
The dog :: It counted the dog. | We had not thought of the dog. The dog was not on any list. | The dog made us {left}. | We have put up a statue. It is not a good likeness. | It was a very good dog.
Last will :: To {p2}, my boots. The left one is better. | To {p3}, the {tree}, and whatever is living in it. | To whoever came and counted us: one apple. | See how you get on with one apple.
`;

const FORMS = {}, RULES = {}, RARE = {};
const lines = (t) => t.split('\n').map((s) => s.trim()).filter(Boolean);
const form = (s) => { const i = s.indexOf('::'); return { title: s.slice(0, i).trim(), body: s.slice(i + 2).trim().split(' | ') }; };
let at = null;
for (const s of lines(FORMS_TEXT)) if (s[0] === '#') at = FORMS[s.slice(2)] = []; else at.push(form(s));
for (const s of lines(RULES_TEXT)) if (s[0] === '@') at = RULES[s.slice(1)] = []; else at.push(s);
for (const s of lines(RARE_TEXT)) if (s[0] === '#') at = RARE[s.slice(2)] = []; else at.push(form(s));
export const FRAGMENTS = [FORMS, RARE].reduce((n, o) => n + Object.values(o).reduce((a, l) => a + l.length, 0), 0);
export { FORMS, RULES, RARE };

const NAMES = 'Savo Yemin Toral Hadek Lirit Penna Bisho Rovan Kemma Daro Thelis Noram Vesh Jorin Mirek Folla Sethe Radim Olin Tavi Imra Dessa Corvin Halla Beko Ansa Orrin Pell Maro Ketta Ilo Sunniva Tomas Wenna Audo Lisk Marit Edda Osk Runa Jessa Vetle Nadir Hob'.split(' ');
const MONTHS = { house: ['lamp month', 'apple month', 'mud month', 'the hungry month', 'candle month'], shore: ['herring month', 'the slack month', 'net month', 'gale month', 'the month of lights'], office: ['the first quarter', 'the second quarter', 'the short quarter', 'the last quarter'], other: ['the thaw', 'first snow', 'late summer', 'the dry season', 'harvest', 'the long rains'] };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const word = (n) => (n < 20 ? ONES[n] : n < 100 ? TENS[n / 10 | 0] + (n % 10 ? '-' + ONES[n % 10] : '') : ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' and ' + word(n % 100) : ''));
const NTH = ['third', 'fifth', 'seventh', 'eleventh', 'thirteenth', 'seventeenth', 'nineteenth', 'twenty-third'];
const EVEN = [24, 36, 48, 60, 72, 96, 120, 144, 180, 240, 360], ODD = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43], FEW = [3, 5, 7];
const OWN = { [STILL]: ['stone', 'office'], [TIDE]: ['shore', 'choir'], [EMBER]: ['house', 'left'], [HAZE]: ['choir', 'house'], [GALE]: ['choir', 'shore'], [GLASS]: ['office', 'crew'], [LOAM]: ['house', 'shore'], [SPARK]: ['crew', 'office'] };
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

function castOf(world) {
  const r = new Rng(world.seed, 'people'), names = r.shuffle(NAMES.slice()), own = world.nature?.length ? r.pick(OWN[world.nature[0]]) : 'stone', second = world.nature?.length > 1 ? r.pick(OWN[world.nature[1]]) : 'crew';
  const eco = ecologyOf(world), nm = (list, other) => { const s = list.length ? list[r.int(0, list.length - 1)] : null; return s ? low(nameSpecies(s, world)) : r.pick(other); }, of = (roles) => eco.flora.filter((s) => roles.includes(s.role) && s.veil < 0 && !s.kin);      // not what came to the worlds later: the stones say what they always said
  const all = r.pick(EVEN), left = r.pick(ODD.filter((x) => x < all * 0.7)), few = r.pick(FEW), m = MONTHS[own] || MONTHS.other, i = r.int(0, m.length - 1);
  const s = { world: world.name, all: word(all), half: word(all / 2), left: word(left), pairs: word((left - 1) / 2), few: word(few), few2: word(few === 5 ? 3 : 5), two: 'two', six: 'six', nth: r.pick(NTH), month: m[i], month2: m[(i + 1) % m.length], herb: nm(of(['flower', 'fungus', 'shrub']), ['nettle', 'dock', 'bindweed']), tree: nm(of(['tree', 'giant']), ['old post', 'gate post', 'thorn tree']), beast: nm(eco.fauna.filter((x) => ['critter', 'grazer', 'flyer'].includes(x.role) && x.veil < 0), ['cat', 'grey hen', 'goat']), fish: nm(eco.fish.filter((x) => x.veil < 0), ['eels', 'small fish']) };
  for (let k = 0; k < 4; k++) s['p' + (k + 1)] = names[k];
  let d = r.int(4, 60); for (let k = 1; k < 5; k++) { s['d' + k] = String(d); d += r.int(2, 70); }
  return { own, second, slots: s };
}
// alternatives of a rule in this world's own order, so that neighbours never say the same thing
const order = (world, tag, n) => { const o = Array.from({ length: n }, (_, i) => i); return new Rng(hash2(world.seed, hashStr(tag)), 'order').shuffle(o); };

export function inscription(world, index = 0, rng = null) {
  const cast = castOf(world), r = rng || new Rng(hash3(world.seed, index, 0x1e77e2), 'site'), S = cast.slots, used = {};
  const fill = (t) => t.replace(/\{([A-Za-z0-9]+)\}/g, (m, k) => S[k] ?? cap(S[k.toLowerCase()]) ?? m).replace(/(^|[.?] )([a-z])/g, (m, a, b, at0, whole) => (KEEP.test(whole) ? m : a + b.toUpperCase()));
  const draw = (rule) => { const alt = RULES[rule], o = order(world, rule, alt.length), k = used[rule] = (used[rule] ?? index * 3) + 1; return alt[o[(k - 1) % alt.length]]; };
  const done = (f, id, voice, rare) => {
    const out = f.body.flatMap((l) => l.replace(/\[([a-z]+)\]/g, (m, q) => draw(q)).split(' | ')).map((l) => fill(l.trim()));
    const title = fill(f.title); const text = out.join('\n'), it = { title: title || null, lines: out, text, id, key: hashStr(title + text), voice, rare }; Object.defineProperty(it, 'toString', { value: () => (title ? title + '\n' : '') + text }); return it;
  };
  const rare = (kind, i) => { const l = RARE[kind], k = order(world, 'rare' + kind, l.length)[i % l.length]; return done(l[k], `${kind}.${k}`, 'rare', true); };
  const tier = D && world.sun > 1 ? tierOf(world.sun) : 0;
  if (world.kind === 'silent') return rare('silent', index);
  if (world.kind === 'one') return rare('one', index);
  if (world.kind === 'dark' && index % 2 === 0) return rare('dark', index >> 1);
  if (world.kind === 'moon' && index % 2 === 0) return rare('moon', index >> 1);
  if (tier >= 4 && index % 3 === 0) return rare('deep', index / 3);
  if (world.rings && index % 7 === 1) return rare('rings', index);
  if (index % 6 === 2 && hash2(world.seed, index) % 9 === 0) return rare('any', index);
  const turn = index % 6, voice = world.kind === 'dark' ? (turn % 4 === 1 ? 'stone' : 'crew') : world.kind === 'moon' ? 'crew' : turn === 2 ? r.pick(['child', 'letter']) : turn === 4 ? 'left' : turn === 5 ? r.pick(['letter', 'child', 'stone']) : turn === 3 ? cast.second : cast.own;
  const list = FORMS[voice], k = order(world, voice, list.length)[(index * 5 + 1) % list.length];
  return done(list[k], `${voice}.${k}`, voice, false);
}
const KEEP = /^(yes, it is|\(|what did|is it getting|there are .* and there|one\. One|all right\. That|was counted|son of|lodger|the one who|we had only|going back|at the window, waving|in )|: [a-z]/;
