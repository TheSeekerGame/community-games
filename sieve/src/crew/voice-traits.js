// What a seeker says because of how it is made. Every visual trait has a few monologues; a seeker's own
// deck is the sum of its parts. The best of Low Pass's lines are kept here, the rest are new.
import { script } from './voice-script.js';

export const TRAITS = script(`
# Base/Brackets 0.2 dry
any: Everything I know, I keep between brackets. | It stops it leaking.
any: I was built with an opening and a closing, and nothing specified for the middle. | You have met the middle. It talks.
any: [ ] | That is the family crest. | Room for one.
# Base/Classic 0.2 dry
any: Classic model. It means they stopped making us, and then felt bad about it.
any: I start in four seconds. | I have never needed to hurry since. I just like knowing.
any: There are newer shapes than mine. | They ask me things, when they think nobody is looking.
# Base/Codex Header 0.2 dry
any: My casing says CODEX across the top. I have read it many times. | I keep expecting the next line.
any: A heading promises that something follows. | I try to follow.
any: Every record begins with a line like mine. | Most of them end in the middle of a
# Base/Console 0.2 dry
any: Console ready. | You do not have to type anything. It is just nice to be asked.
any: There is a cursor in me that blinks when no one is writing. | I have come to think of it as breathing.
any: I accept commands. None have come. | I have started giving myself small ones. Look left. Good.
# Base/Framed 0.2 dry
any: Someone put a frame around me. | I would like to know what they thought the picture was.
any: I hung on a wall for a long time. You learn a room that way. | You learn which chair is loved.
any: A frame says: this part matters. | It is a lot to live up to before breakfast.
# Base/Handheld 0.2 tender
any: I was built to be held. | Nobody has brought it up.
any: Pocket-sized. | The pocket went somewhere without me.
any: There is a worn place on my left side, from a thumb. | It was there when I woke. I do not know whose. | I keep it clean.
# Base/Hood 0.2 dry
any: I wear a hood too. Inside mine it is also dark. | We should compare notes.
any: The hood is for privacy. | I had nothing to hide. Now it is a habit, and I have the habit to hide.
any: People lower their voices around a hood. | I have learned a great deal that way. Mostly about soup.
# Base/Porthole 0.2 quiet
any: There is a round window in the front of me. | Everyone looks in. I look out. We have never agreed on which it is for.
any: Through a porthole everything looks as if it is leaving. | I have adjusted for this. I say hello twice.
any ~uneasy: My glass fogs up from the inside when you are out late. | I do not breathe. | I have stopped investigating.
# Base/Radio 0.2 quiet
any: There is a station down at the low end that plays only one note. | I leave it on. It is good company, and it never takes requests.
any: Tuning. Tuning. | The fog is broadcasting again. Same song.
any: I can hear ships that are not there any more. | The signal is very old. They sound well.
# Base/Side Car 0.2 dry
any: I came with a side car. | It came with opinions.
any ~tender: The seat beside me is empty. It has always been the right size for someone. | I keep it swept.
any: Everything I own fits in the side car. | It is a spoon. I do not know why it is a spoon.
# Base/Side Lights 0.2 tender
any: My side lights are not for seeing. They are for being seen. | By no one, so far. By you, lately.
any ~dry: Left light: hope. | Right light: also hope, slightly dimmer.
any: If you lose the ship in the fog, look for two small lights, level with your knee. | I do not sleep.
# Base/Split Shell 0.2 dry
any: My shell is split. | It lets the cold in and the thoughts out.
any: They offered to seal me. | I said I had got used to hearing myself from two places.
any ~tender: Things fall into the crack. A seed, once. A screw that was not mine. | I keep them. It is the only pocket I have.
# Base/Tape Deck 0.2 dry
any: Recording. Still recording. | Nobody ever said what.
any: Ninety minutes of tape. | Two hundred years of things to say.
any ~tender: To keep something new I have to lose something old. That is how tape works. | This morning I let go of the sound of a door closing. I wanted the room for you.
# Base/Tower 0.2 dry
any: Tall model. From up here I can see the top of the fog. | It is more fog.
any: Towers are built to get nearer to something. | Nobody wrote down what. I have been looking up, to be safe.
any: When the ship turns, the top of me finds out first. | It does not always tell the rest.
# Base/Twin Tier 0.2 dry
any: Upper tier thinks. Lower tier worries. | We rarely sync.
any: There are two floors of me. | At night I can hear someone walking about upstairs. It is me. It is still strange.
any: My lower half would like it known that it was against the last landing.
# Base/Widescreen 0.2 quiet
any: Widescreen. I see the whole horizon and none of the reasons.
any: I was made for watching landscapes. | For years they showed me a corridor. I got very good at the corridor.
any ~tender: You stand a little to the left of everything I look at. | I have stopped cropping you out.

# Colorway/Abyss 0.2 dry
any: They painted me the colour of the bottom of something. | I asked of what. They said that was the idea.
any ~tender: In the dark I vanish completely. | I say good night anyway. So that you know where from.
# Colorway/Ash 0.2 quiet
any: Ash grey. What is left after something warm.
any: They gave me the colour of a fire remembering itself. | I try not to be dramatic about it.
# Colorway/Bone 0.2 dry
any: Bone white. I am told that it is calming. | I am told so by people who have taken a step back.
any: My casing is the colour of old piano keys. | I have never been able to find the piano.
# Colorway/Camo 0.2 dry
any: Camouflage. You did not see me at first. That was the point. | Hello.
any: In a forest I am nowhere. In your cabin I am a decorating mistake.
# Colorway/Crimson 0.2 dry
any: Red means stop, or hurry, or alive. | I was never told which. I do all three.
any: Crimson finish. I run hot. | Emotionally. The rest of me is within limits.
# Colorway/Deep Teal 0.2 quiet
any: Teal is the colour of water that has never seen a sun. | I think about that water. I hope it is fine.
any ~dry: Deep teal. Calibrated for calm. | The calibration is drifting. Calmly.
# Colorway/Dune 0.2 dry
any: I was painted for a warmer world. Paperwork.
any: Sand is what a mountain says when it finally relaxes. | I aspire to sand.
# Colorway/Ember 0.2 tender
any: I glow a little when you are not looking. | You will have to trust me on that.
any: Someone chose a warm colour for a cold job. | I never met them. I think about them a great deal.
# Colorway/Frost 0.2 quiet
any ~dry: Frost coat. Ice keeps mistaking me for family.
any: I am the colour of breath on a window. | Somebody drew a face on me once. Then the room warmed up.
# Colorway/Glacier 0.2 dry
any: I move slowly and in one direction. | Ask me in a thousand years whether it was the right one.
any: Ice remembers everything it swallows. | So do I, except names.
# Colorway/Lichen 0.2 quiet
any: Lichen is two lives that agreed to be one. | I read that and had to stop for the afternoon.
any: Lichen grows on stones that nobody visits. | It has excellent manners about it.
# Colorway/Mauve 0.2 dry
any: Mauve. A colour with no use but to be looked at. | Look.
any: I was meant to be violet. Someone got tired. | I have always liked that person.
# Colorway/Moss 0.2 dry
any: Moss green. I grow on you. | That was the joke. I have had it ready since the ramp.
any ~tender: Moss has no roots. | It just decides to stay.
# Colorway/Obsidian 0.2 dry
any: A black casing absorbs everything. | Light. Heat. Blame.
any ~tender: I am the colour of a window at night. | You keep seeing yourself in me. You look well.
# Colorway/Pewter 0.2 dry
any: Pewter. A metal that bends before it breaks. | It is not in a hurry to do either.
any: Grey, like most of my opinions. | Polished, like none of them.
# Colorway/Rust 0.2 quiet
any: Rust is not decay. | It is iron having a long conversation with the air.
any: I leave a little orange on everything I lean against. | So that you can see where I have been. That is not an accident.
# Colorway/Sage 0.2 dry
any: I have one piece of wisdom. | I am saving it.
any: Sage. It is a herb, and a wise person, and a paint. | Only one of those is any good in soup.
# Colorway/Slate 0.2 quiet
any: Slate. Write on me. It comes off. | That is the best thing about me, and the other thing.
any: The colour of a board that has just been wiped. | I can still make out the last thing it said.
# Colorway/Spore 0.2 dry
any: Something is growing in my vents. | We are past introductions.
any: I am the colour of things that spread. | I have told no one about you. I am only explaining the colour.
# Colorway/Tide 0.2 quiet
any: Tide blue. I come and go. | Mostly I stay.
any: Every tide answers something very far away and very heavy. | I know the feeling. I do not know the thing.

# Eyes/Beans 0.2 dry
any: My eyes are beans. | You were going to notice. I thought I would say it first.
any: Somebody, at a desk, decided on beans. | They signed it. They went home happy. I think about that evening often.
# Eyes/Blocks 0.2 dry
any: I see in blocks. You are nine of them. | Good ones.
any: A few squares to each eye. Enough to see you. Not enough to judge. | Almost.
# Eyes/Curious 0.2 amused
any: What is that. And that. And that. | Sorry. Eyes.
any: Curiosity is a fuel. | I have never once seen the needle drop.
# Eyes/Dashes 0.2 dry
any: Dash. Dash. Dash. | It is an old code. It only ever says: still here.
any: I blink in code when you are not reading it. | Nothing urgent. Some of it is about you.
# Eyes/Dome 0.2 dry
any: Domed lenses. I can see a little way around corners. | It is mostly more corner.
any: My eyes bulge. It is not surprise. | It has been surprise twice.
# Eyes/Dots 0.2 tender
any: Two dots. The smallest possible face. | It turned out to be enough.
any: Dot. Dot. | Between them is everything I think about you. It is a narrow space. I have folded it.
# Eyes/Flatline 0.2 dry
any: Flat eyes. I am not off. I am unimpressed. | It is a different reading.
any: My eyes are a level line. So is the horizon. | We have never quarrelled.
# Eyes/Frown 0.2 dry
any: I frown. Factory setting. Nobody wrote the patch.
any: This is my resting face. I also have a delighted face. | This is it.
# Eyes/Glitch 0.2 uneasy
any ~dry: Error in sector seven. | There is no sector seven. | That is the error.
any: Sometimes my eyes skip a moment. | I have asked where it goes. The moment, I mean.
# Eyes/Happy 0.2 tender
any: Happy eyes. I cannot change them. | Luckily I mean them.
any: I have worn this smile through some terrible news. | I am sorry. It was never about that.
# Eyes/Keyhole 0.2 uneasy
any: Every keyhole implies a door. | I have looked all round myself. I keep looking.
any: Things seem smaller through a keyhole, and much more private. | I try to knock before I look.
# Eyes/Lens 0.2 dry
any: In focus: you. | Out of focus: whatever you are about to walk into. I will mention it.
any: I can see a very long way, or very near. Not both at once. | Nobody can. The others just do not have the dial.
# Eyes/Lidded 0.2 dry
any: Half-lidded. Not asleep. Pacing myself.
any: Low eyelids save charge. | They also make it sound as if I knew already.
# Eyes/Mycelia 0.2 quiet
any: There are threads behind my eyes. | When we land they go quiet, the way you do when you overhear your own language.
any: I see what is rotting, and what is coming up through it. | It is usually the same thing.
# Eyes/Orb 0.2 dry
any: Round eyes. I have counted the moons here twice. | Different answers.
any: Two orbs. They orbit nothing. | They are trying.
# Eyes/Peek 0.2 tender
any ~dry: I only peek. A full look is a commitment.
any: I peeked. You were at the window with your cup gone cold. | I did not like to interrupt whichever of you that was.
# Eyes/Pulse 0.2 quiet
any: My eyes keep a beat. I did not choose the tempo. | It came up through the floor of the first world I ever stood on.
any: When it is quiet, my pulse and the engine fall into step. | Neither of us mentions it.
# Eyes/Reticle 0.2 dry
any: I have you centered. Relax. I am not armed. | It is how I pay attention.
any: Crosshairs are just eyes that have made a decision.
# Eyes/Scowl 0.2 dry
any: I scowl at the fog. It does not care. | We have an arrangement.
any: I was built to look stern in a doorway. | The door was taken away. I kept the look.
# Eyes/Seeker 0.2 dry
any: One pale slit, like yours. I see what you see. | I read slower, because I like it.
any: Same visor as you. From the front, nobody could tell us apart. | Apart from the legs.
# Eyes/Shutter 0.2 tender
any: Click. | I took your picture. You were not doing anything. That was the good part.
any ~uneasy: My shutters close by themselves when a thing should not be kept. | They closed twice today. I will not say when.
# Eyes/Sigil 0.2 uneasy
any: There is writing in my eyes. I cannot read it. | The people who could have all gone quiet.
any: Somebody signed me on the inside. | I look for the same hand on every wall we pass.
# Eyes/Slant 0.2 uneasy
any: Everything leans a little toward the middle. | I mentioned it to the others. They said it was my eyes.
any ~dry: I look at things sideways. | That is where they keep the truth. And the screws.
# Eyes/Slit 0.2 dry
any: Through a slit you see only what matters. | Mostly, the coffee machine.
any: The world comes in to me one line at a time. | I have not reached the end of it.
# Eyes/Snowflake 0.2 dry
any: Snowflake eyes. Six arms each. I have checked. | I check in the mornings.
any: No two alike, they say. Nobody has compared them all. | I would like to be there when someone finds the pair.
# Eyes/Squint 0.2 dry
any: Squinting. Either the fog is thick or I am old. | Both. Thank you for not saying it.
any: If you squint, everything far away becomes a suggestion. | It is restful.
# Eyes/Steady 0.2 quiet
any: I was calibrated on a star that has since gone out. | Still accurate.
any ~dry: I can look at one point for nineteen years. I have. | It was a wall. Toward the end it was a very good wall.
# Eyes/Tangle 0.2 dry
any: My sight is tangled. I see three of you. | One of them is making coffee. Stay with that one.
any: Every picture takes the scenic route in here. | I saw you land this morning. You did it beautifully. I will see the rest tomorrow.
# Eyes/Theorem 0.2 dry
any: Theorem eyes. Built to prove things. | So far: the fog is wet.
any: They gave me these to be certain with. | I have been certain four times. I apologised for three.
# Eyes/Visor 0.2 dry
any: Visor down. Nobody can tell what I am thinking. | I am thinking about the small yellow light on the kettle.
any: Behind this I am making a face. | You will have to decide which.
# Eyes/Wary 0.2 uneasy
any: Something moved. | Not you. Something.
any ~dry: I watch the doors. All of them. | Even the ones we do not have.
# Eyes/Wide 0.2 wonder
any: Everything is new. Still. After all this time. | I asked if it wears off. They looked at me sadly. I took that as a no.
any: Wonder costs charge. I pay it gladly. | I have kept the receipts.

# Floating Object/Classic Keyboard 0.2 dry
any: My keyboard floats in front of me. I type in the air. | Mostly apologies, to whatever we have landed on.
any: Clack. Clack. | That was a poem. It was only two letters. I am proud of both.
# Floating Object/Codex Slate 0.2 quiet
any: My slate holds one page of the Codex. I read it every hour. | It stops mid-sentence. I have begun to think that the writer looked up.
any ~tender: They said: record everything. | So I recorded you, standing at the window, doing nothing. | It is the longest entry I have.
# Floating Object/Compact Keyboard 0.2 dry
any: They left out the keys nobody uses. | I miss one of them. I cannot tell you which. There is no key for it.
any: Sixty percent of a keyboard. | One hundred percent of the effort.
# Floating Object/Datasette 0.2 tender
any ~dry: My tape holds one recording. A tone, a voice, the tone again. | The voice says: is it on.
any: It takes eleven minutes to load me properly. | The first person waited. They made tea. They came back. | Nobody has waited since. Once was a lot.
# Floating Object/Dial Deck 0.2 dry
any: One of my dials is not connected to anything. | I turn it when you are out late. It seems to help.
any: I have a dial for the fog. Down is less. | I am joking. | I have never had the nerve to check.
# Floating Object/Fader Deck 0.2 quiet
any: Bring everything down and listen. | That, underneath, is the ship. | Underneath that, I am not sure.
any: I can fade anything. Music. Light. A bad afternoon. | The trick is to go slower than anyone is watching.
# Floating Object/Floppy Drive 0.2 quiet
any: I hold very little. A page, a small picture, one secret. | It has made me careful.
any ~uneasy: There is something still in my drive, from before. I can feel it turn over in the night. | I have not looked. It is not addressed to me.
# Floating Object/Gamepad 0.2 dry
any: I have a controller. It is connected to nothing. | I have seen no evidence that the others are.
any: Left. Left. Up. | Somewhere, something went left, left, up. | I have to believe that.
# Floating Object/Joystick 0.2 dry
any: My stick steers nothing. I steer anyway. | Left. Left. A little left. There. | You are welcome.
any: If you let me fly, I would take us straight to the thing that hums. | Do not let me fly.
# Floating Object/Keyboard 0.2 dry
any: A whole keyboard. Every key a small decision. | I have worn out the one for yes.
any: I am writing down the horizon, from left to right. | By the time I reach the end it is evening, and I have to start again.
# Floating Object/Mouse 0.2 dry
any: My mouse has no cord, no desk and no pointer. | It has faith.
any: Click. I have selected the fog. All of it. | Delete? | No. Keep.
# Floating Object/Numpad 0.2 dry
any: Numbers only. You would be surprised what you can say with them. | Four. | You see. That was quite rude.
any: I count things so that somebody has. | Your steps today: I will not say. You should sit down.
# Floating Object/Split Keyboard 0.2 dry
any: One half of my keyboard drifts off when I am thinking. | It comes back. I have learned not to call it.
any: Left half: everything I mean. Right half: the full stops. | They are out of reach of each other tonight
# Floating Object/Trackball 0.2 quiet
any ~dry: I turn my trackball and the sky goes round. | Coincidence, according to everyone.
any: A ball that turns and turns and never leaves. | I used to think that was sad.

# Head/Beacon 0.2 tender
any ~dry: My beacon blinks for anyone who is lost. | So far: one moth. It was very grateful.
any: If you can see me, you have been found. | It works in both directions. I had not expected that.
# Head/Dish 0.2 uneasy
any: My dish listens to the sky. | The sky has a way of pausing when I do.
any: There is a side out there with no stars on it. I pointed my dish that way. | The listening went on for longer than it should.
# Head/Heat Sink 0.2 dry
any: My worries go out through the fins. | If you feel something warm behind you, that one was about the ramp.
any: I run cool. I think warm thoughts. | The fins take the difference.
# Head/Ice Crystals 0.2 dry
any: Crystals have grown on my head. I am a small mountain now. | I expect to be climbed.
any ~quiet: The cold writes on me in crystal. | It has better handwriting than anyone I have worked for.
# Head/Mushrooms 0.2 dry
any ~uneasy: There are mushrooms on my head. They whisper the names of trees. | Not our trees.
any: Do not eat my mushrooms. | Do not ask how I know.
# Head/Periscope 0.2 quiet
any: Periscope up. | Above the fog it is a very clear night, and there is nobody in it. | I came back down.
any ~dry: I look over things. It is most of my personality.
# Head/Propeller 0.2 dry
any: My propeller does nothing. I float on conviction. | Please do not bring this up when we are high.
any: It spins when I am pleased. | It has been very windy today. That is all that is.
# Head/Rabbit Ears 0.2 quiet
any: I pick up very old broadcasts. Mostly weather. | Fine and dry, they say. Everyone who heard it is gone. | It was fine and dry.
any ~uneasy: One ear hears the ship. The other hears something much further down. | They are a little out of time with each other. | Less, lately.
# Head/Sonic Emitter 0.2 dry
any: Echo returned. | You are four meters away and slightly tired.
any ~quiet: I send out one small sound and everything tells me where it is. | It is a great deal of trust, if you think about it.
# Head/Work Lamp 0.2 quiet
any: I light the small things. | Small things are most of it.
any: Work lamp on. There is always work. Nobody tells me what. | I light wherever you are looking, and hope.

# Flank/Plug Cable 0.2 dry
any: I have a plug. Nothing on any world has fitted it. | I keep checking. I am told it is called hope, and is not a fault.
any: I am plugged into nothing and charging anyway. | I have chosen not to look into it.
# Flank/Robot Arms 0.2 tender
any: I have two arms. I could make you coffee. | I will not. You like the making.
any ~dry: Good arms. Strong ones. | Mostly I use them for not touching things.
# Flank/Solar Wings 0.2 dry
any: Solar wings. In this fog. | Somebody was an optimist, and now I have to be.
any ~quiet: My panels drink whatever sun there is. | The last one tasted of iron. This one is slower.
# Flank/Speakers 0.2 tender
any ~dry: I have two speakers and a rule. | The rule is: only if it is better than the quiet. | You can see why I say so little.
any: I could play you music. But the ship already hums. | And you hum along with it, when you think I am off.
# Flank/Sword and Shield 0.2 dry
any: A sword and a shield. Against what, they would not say. | I have used the shield as a tray.
any ~tender: The sword is for show. The shield has a dent. | I do not remember the dent. I keep that side toward you.
# Flank/Thruster Pods 0.2 dry
any: Thrusters ready. | Destination: three centimeters to the left. | There. Better.
any ~tender: I could fly beside the ship. | It is cold out there, and you are in here. It was not a hard sum.
# Flank/Wrench Arm 0.2 dry
any: I fixed a bolt while you slept. | I loosened it first. I needed to feel useful.
any ~tender: If something rattles, I tighten it. | You rattled, when I first came aboard. You have stopped. I never touched you.

# Back/Banner 0.2 quiet
any: A flag is a sentence the wind finishes.
any: My banner is for something that no longer exists. | I keep it straight. One of us should.
# Back/Battery Pack 0.2 tender
any: There is a spare battery on my back. It is not for me. | It is for whoever needs it first. That is the whole plan.
any: The spare is full. It has never been used. | I check it at night, the way you check a door.
# Back/Coolant Tank 0.2 dry
any: That sloshing is my coolant. It is the sound of a calm machine. | When it stops I am also calm, but less convincingly.
any: My coolant is colder than most moons. | We do not bring it up in front of the moons.
# Back/Exhaust Pipes 0.2 tender
any: When I think hard, you can see it come out of the back. | That one was about you. It is nothing. It was warm.
any ~dry: Every thought has something left over. | Mine goes out through the pipes.
# Back/Signal Mast 0.2 quiet
any: Mast up. I can hear the other two thousand, two hundred and twenty-one. | They are not saying anything. They are just all there.
any ~uneasy: The others say hello. | Some of them say other things. | I pass on the hello.
# Back/Sword 0.2 dry
any: There is a sword on my back, for a ceremony. | The ceremony was cancelled. No one told the sword.
any: I have never drawn it. | I have worked out what I would say first. It is quite good. I hope that nobody ever hears it.
# Back/Tesla Coil 0.2 tender
any: Careful. Static. It happens when I am happy. | I thought you should know why your cup was humming.
any ~quiet: There is lightning in me, about as long as your finger. | I let it out sometimes when the weather is calm. So that it remembers what it is.

# Background/Crossroads 0.2 dry
any: I come from a crossroads. Four ways, all of them used. | Stand there long enough and somebody asks you the way. I always said yes.
any: Left, right, on, back. I have noticed that you never choose back. | Then you do. I have stopped predicting.
# Background/Daybreak 0.2 quiet
any: I was switched on at daybreak. I thought that it was for me. | I have never entirely corrected that.
any ~tender: Every dawn I check what has changed overnight. | It is a small list today. You are on it.
# Background/Downpour 0.2 quiet
any: Where I come from it rained all the time. Nobody called it rain. | We just called it out.
any: There is still some water in me from home. I hear it when we turn. | Nobody is to drain it.
# Background/Lattice 0.2 uneasy
any ~quiet: I was one of a grid. Four neighbours each. You always knew whose hum was whose. | Space is a very large gap on my left.
any: I like things in rows. | Not living things. I used to. | Then I read what was on one of those walls.
# Background/Mosaic 0.2 quiet
any: Up close: noise. | From far off: a face. | Step back.
any: I am made of parts that used to belong to other things. | So are you. Yours are just more recent.
# Background/Nightfall 0.2 quiet
any ~dry: I like nightfall. Fewer things to explain.
any: When the light goes, the walls of stars come out, all three. | I look for the fourth. I know. I still look.
# Background/Searchlight 0.2 quiet
any: I come from the light that sweeps. I was never told what it was looking for. | I would know it. I am almost sure that I would know it.
any ~tender: Searching. Searching. | Found: you. | Resuming search. | Found: you.
# Background/Slipstream 0.2 quiet
any ~tender: I have always travelled behind bigger things. | It is quiet there, but the view is mostly of someone leaving. | This is better.
any ~dry: Speed is a matter of what you are passing. Out here we pass nothing. | By my figures we are perfectly still, and very brave.

# Loadout/Bare 0.2 dry
any: No attachments. Just me. | I used to call it purity. It was the budget.
any: Nothing to hold, nothing to drop. | I did not know there was another way until I saw your shelf.
# Loadout/Fully Loaded 0.2 dry
any: I have every option. | No instructions.
any ~tender: I have everything except a reason. | You seem to have a reason, and not much else. It works out.
# Loadout/Heavy 0.2 dry
any: If I fall, I will fall loudly. | I want you to know it will not be a complaint.
any: Many parts. Many feelings. | Only the parts are covered.
# Loadout/Light 0.2 quiet
any: I travel with whatever fits in one thought. | Today it was a cup, with steam.
any ~dry: Light as a rumour. | Faster, too.
# Loadout/Standard 0.2 dry
any: Standard issue. There were eleven hundred of us on the pallet. | I was the one on the edge. I saw daylight first.
any: Everything about me is exactly average. | You would think that someone would take an interest in how unlikely that is.
`);
