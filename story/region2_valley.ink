// Region 2: the Ironwood Valley. Guardian: Uncle Ryan. The Ironwood Beacon, caught in metal vines.
// Minigames: the climb and the vine blaster (Ren'Py: minigames/valley_minigames.rpy). Not rebuilt yet; stand-in
// pictures show where they go.

// Set by the vine blaster once it is rebuilt. Until then the boys always win.
VAR vines_cleared = true

=== region_2_valley ===
// EFFECT: white flash, light burst as they arrive.
# room: valley # time: day # with: tristan, henry, pipwick # music: valley_theme 2
# face: tristan surprised # face: henry worried # face: pipwick neutral
The light faded, and the brothers found themselves standing in a forest unlike anything they'd ever seen.
Towering trees of gleaming metal stretched toward a dark sky, their branches humming with faint electrical pulses.
Tristan: Whoa...
Tristan: Are those trees made of... metal?
Henry: They're buzzing. Why are they buzzing?
Pipwick: Welcome to the Ironwood Valley, Twin Sparks! # face: proud
Pipwick: The trees here are infused with a special kind of energy. They conduct light from the Ironwood Beacon throughout the entire forest.
Tristan: Ironwood Valley... that's a cool name, at least. # face: smiling
Henry: It's giving me the creeps. Everything here feels... alive. # face: unsure
Pipwick: Well, that's because it *is* alive, in a manner of speaking. # face: excited
Pipwick: But we must press on! The Beacon here is in grave danger. # face: worried
Tristan: Danger? What kind of danger? # face: surprised
Pipwick: The worst kind! But I think it's better if you see for yourselves.
Pipwick: This way, quickly!
Pipwick floated ahead, his lantern casting dancing shadows through the metallic branches.
The boys followed, stepping carefully over roots that sparked with each footfall.
-> uncle_ryan

= uncle_ryan
# with: nobody
As they ventured deeper into the valley, they came across a large figure standing with his back to them.
He was looking up at the canopy, scratching his head in frustration.
# with: tristan, henry, pipwick # face: tristan neutral # face: henry surprised
Henry: Wait... is that...?
Henry: UNCLE RYAN! # face: cheering
# enter: ryan # face: ryan surprised
The man spun around, nearly losing his balance.
Uncle Ryan: WHOA—!
Uncle Ryan: Henry?! Tristan?!
Uncle Ryan: What in the world are you two doing here?!
Tristan: We could ask you the same thing! # face: smiling
Henry: We're on a quest! To save the realm! # face: determined
Uncle Ryan: A quest? You two? The same kids who got lost at the mall last summer? # face: laughing
Tristan: That was ONE time. And the map was confusing. # face: frustrated
Henry: Also that security guard gave us wrong directions. # face: skeptical
Uncle Ryan: Ha! Sure, blame the security guard. # face: happy
Uncle Ryan: But seriously, how did you get here? This place isn't exactly on any tourist maps. # face: neutral
Pipwick: I brought them here, Guardian Ryan! # face: proud
Pipwick: They are the Twin Sparks, chosen to restore light to this realm!
Uncle Ryan: Guardian? Oh right, that's what they call me here.
Uncle Ryan: I'm more of an explorer, really. I just... ended up staying.
Tristan: You *live* here? # face: surprised
Uncle Ryan: Sometimes. It's complicated. Time works differently between realms. # face: shrug
Uncle Ryan: But enough about me—we've got bigger problems. # face: worried
Henry: Pipwick mentioned the Beacon was in danger... # face: unsure
Uncle Ryan: Danger doesn't even begin to cover it. Look up.
-> the_vines

= the_vines
Uncle Ryan pointed toward the sky. High above the metallic canopy, something glowed faintly—
—and it was wrapped in massive, thorny vines as black as night.
Tristan: What IS that?! # face: scared
Uncle Ryan: That's the Ironwood Beacon. Or what's left of it.
Uncle Ryan: Those vines showed up about a week ago. They've been squeezing the life out of it ever since.
Henry: Can't you just... cut them down? # face: confused
Uncle Ryan: You think I haven't tried? Those vines are made of some kind of super-dense metal. # face: frustrated
Uncle Ryan: I broke three axes, two saws, and my favorite machete trying to get through.
Tristan: RIP machete. # face: neutral
Uncle Ryan: She was a good blade. Served me well for twenty years. # face: sad
Pipwick: The vines are draining the Beacon's energy! If we don't act soon, the entire valley will go dark! # face: worried
Pipwick: And when that happens, the creatures here will become... aggressive.
Henry: Creatures? What creatures? # face: scared
As if on cue, a metallic skittering sound echoed from somewhere in the darkness.
Uncle Ryan: Spiders. Giant metal spiders. # face: neutral
Henry: Of course. Why wouldn't there be giant metal spiders. # face: skeptical
Tristan: Is there anything in this realm that ISN'T trying to kill us? # face: frustrated
Pipwick: The butterflies are quite friendly! # face: happy
Pipwick: When they're not on fire, anyway. # face: nervous
...
Uncle Ryan: Look, here's the situation. The Beacon is way up there, tangled in those vines.
Uncle Ryan: I'm too heavy to climb that high without breaking branches. But you two...
Tristan: We're lighter! We could make it up there! # face: excited
Henry: Yeah! We climb stuff all the time! # face: excited
Uncle Ryan: Climbing metal trees isn't the same as climbing the tree in your backyard, boys. # face: worried
Uncle Ryan: These branches are sharp. And slippery. And sometimes they shock you.
Tristan: We've got this, Uncle Ryan. Trust us. # face: determined
Henry: Besides, what's the alternative? Let the whole valley die? # face: determined
Uncle Ryan: ...
Uncle Ryan: You've got guts, I'll give you that. # face: proud
Uncle Ryan: Alright, but even if you get up there—how are you going to cut through those vines? # face: neutral
-> ideas

// Every idea gets heard before Pipwick hands over the cutter.
= ideas
* [We could try karate-chopping them!]
    Tristan: We could try karate-chopping them! HI-YA! # face: excited
    Uncle Ryan: Ha! I love the enthusiasm, but those vines would break your hands before you'd make a dent. # face: laughing
    -> ideas
* [What if we used some tools? Like a laser saw?]
    Henry: What if we used some kind of super-powered tool? Like a laser saw? # face: excited
    Uncle Ryan: A laser saw? Kid, this isn't a sci-fi movie. # face: skeptical
    Pipwick: Actually... # face: nervous
    -> ideas
* [Pipwick, do you have anything that could help?]
    Tristan: Hey Pipwick, you've got all kinds of gadgets. Got anything that could cut through metal vines? # face: neutral
    Pipwick: I thought you'd never ask! # face: excited
    Pipwick: I happen to have a portable energy cutter! It can slice through almost any material. # face: proud
    Uncle Ryan: You've had that this WHOLE TIME?! # face: frustrated
    Pipwick: Well, yes, but you never asked! # face: offended
    Pipwick: Besides, it requires two operators to function properly. One to aim, one to fire. # face: proud
    Pipwick: Perfect for a pair of Twin Sparks, wouldn't you say?
    -> ideas
* -> the_cutter

= the_cutter
Pipwick: Here you are! The Sparkfire Cutter! # face: excited
Pipwick produced a strange device that looked like a cross between a flashlight and a video game controller.
Henry: It's... kind of small. # face: skeptical
Pipwick: Size isn't everything, Henry! This little device packs quite a punch. # face: offended
Pipwick: Simply point it at the target and press the button. It will fire concentrated energy orbs. # face: proud
Tristan: Energy orbs. Right. Totally normal. # face: skeptical
Pipwick: Oh, and one more thing—try not to look directly at the beam. It's rather... bright. # face: nervous
Henry: Great safety instructions there, Pipwick.
Uncle Ryan: Alright, if you're really doing this, here's what you need to know. # face: neutral
Uncle Ryan: The climb is dangerous. Those spiders I mentioned? They nest in the branches. # face: worried
Uncle Ryan: They're not aggressive unless threatened, but... you're going to be climbing through their home.
Tristan: So they'll definitely be aggressive. # face: unsure
Uncle Ryan: Almost certainly, yes.
Uncle Ryan: Stick together. Watch each other's backs. And for the love of all that's holy...
Uncle Ryan: Don't. Fall.
Henry: We won't let you down, Uncle Ryan! # face: determined
Tristan: Let's do this! # face: determined
Uncle Ryan: I'll be right here if you need me. I can't climb, but I can shout encouragement! # face: happy
Uncle Ryan: GO TEAM! WOO! # face: cheering
Tristan and Henry exchanged a look—a mix of excitement and terror.
Then they turned to face the towering metallic trees and began their ascent.
-> the_climb

= the_climb
# room: valley_canopy # with: henry, tristan # face: henry neutral # face: tristan neutral
The first few branches were easy enough—sturdy and wide, with good handholds.
But as they climbed higher, the metal grew thinner, sharper, more treacherous.
Tristan: You doing okay back there?
Henry: Define 'okay.' Because I'm pretty sure I just saw something move. # face: worried
Tristan: Move? Move where? # face: surprised
A metallic clicking sound echoed from above.
Henry: THERE! # face: scared
A spider the size of a dinner plate skittered across a nearby branch, its metal legs glinting in the dim light.
Tristan: Okay. Okay. It's fine. It's just a spider. A big, metal, terrifying spider. # face: nervous
Henry: I hate this realm. I hate it so much. # face: frustrated
Tristan: Come on. We've got a beacon to save. Stay close and keep moving! # face: determined
# with: nobody
The brothers pressed onward, climbing higher and higher into the metallic canopy.
Above them, the trapped Beacon pulsed weakly, its light growing fainter by the minute.
// MINIGAME: the valley climb goes here. Until it is rebuilt, this picture stands in for it.
# picture: minigame_valley_climb
The boys climb branch by branch, chasing the spiders off with bursts of light.
# picture: none
-> the_top

= the_top
# with: henry, tristan, pipwick # face: henry cheering # face: tristan cheering # face: pipwick worried
Breathing hard, the brothers pulled themselves onto the highest platform.
Before them, the Ironwood Beacon hung suspended in a cage of writhing black vines.
Tristan: We made it!
Henry: I can't believe we actually made it!
Tristan: Look at those vines... they're even bigger up close. # face: worried
Henry: And they're moving. Why are they moving?! # face: scared
The vines pulsed with dark energy, tightening their grip on the fading Beacon.
Pipwick: Quickly! Use the Sparkfire Cutter! The Beacon can't hold out much longer!
Pipwick: Those vines are feeding on its energy—if they drain it completely, the damage could be permanent!
Tristan: Henry, you aim! I'll handle the trigger! # face: determined
Henry: Got it! Let's light these things up! # face: determined
The brothers raised the Sparkfire Cutter together, its tip beginning to glow with brilliant golden light.
The vines seemed to sense the threat—they began to writhe and twist, spawning smaller tendrils to defend themselves.
Pipwick: They're fighting back! Don't let them overwhelm the Beacon!
-> vine_blaster

= vine_blaster
# with: tristan, henry # face: tristan determined # face: henry determined
The vines attacked from all directions, their thorny tips reaching for the glowing Beacon.
Tristan and Henry stood back to back, the Sparkfire Cutter humming with power.
Tristan: Here they come!
Henry: I see them! Firing!
// MINIGAME: the vine blaster goes here. It should set vines_cleared. Until it is rebuilt, this picture stands in.
# picture: minigame_vine_blaster
The Sparkfire Cutter flashes again and again as the boys blast the vines away from the Beacon.
# picture: none
{ vines_cleared: -> victory | -> try_again }

= try_again
# with: tristan, henry, pipwick # face: pipwick worried
The vines proved too strong. The Beacon's light flickered dangerously.
Pipwick: We were so close! But the Beacon still has some energy left...
Pipwick: We can try again if you're ready! # face: proud
+ [Try again!]
    -> vine_blaster
+ [Take a break first]
    The brothers caught their breath, preparing for another attempt.
    -> vine_blaster

= victory
# with: tristan, henry, pipwick # face: tristan determined # face: henry determined # face: pipwick worried
With one final burst of energy, the Sparkfire Cutter sliced through the last of the vines.
The dark tendrils withered and fell away, dissolving into ash before they hit the ground.
// EFFECT: light burst.
# picture: lantern_light
The Ironwood Beacon blazed to life, its brilliant light flooding the valley below.
# picture: none
Tristan: YES! WE DID IT! # face: cheering
Henry: THE BEACON IS FREE! # face: cheering
Pipwick: MAGNIFICENT! ABSOLUTELY MAGNIFICENT! # face: excited
Pipwick: The light is returning to the valley! The trees are already beginning to heal!
Below, they could hear Uncle Ryan's voice echoing up through the canopy.
Uncle Ryan: YEAH! THAT'S MY NEPHEWS! WOOOOO!
# face: tristan laughing # face: henry laughing
The brothers laughed, exhausted but triumphant.
-> goodbye

= goodbye
# room: valley # with: tristan, ryan, henry, pipwick # face: ryan cheering # face: tristan happy # face: henry happy # face: pipwick proud
Back on solid ground, Uncle Ryan swept both boys into a crushing bear hug.
Uncle Ryan: That was INCREDIBLE! I've never seen anyone climb that fast!
Uncle Ryan: And the way you handled those vines—like a couple of pros! # face: proud
Tristan: I thought we were gonna die at least three times. # face: laughing
Henry: Only three? I counted five. # face: skeptical
Uncle Ryan: Ha! That's the spirit! A healthy fear of death keeps you sharp! # face: laughing
Pipwick: You've done wonderfully, Twin Sparks! The Ironwood Beacon shines brighter than ever!
The metallic trees around them hummed with renewed energy, their surfaces glowing with soft golden light.
Pipwick: But I'm afraid our work is not yet done. There are still more regions in need of your help. # face: worried
Tristan: More regions? How many are there? # face: surprised
Pipwick: Oh, just a few more. Nothing you can't handle! # face: nervous
Pipwick: The next stop is the Crystal Conservatory. It's quite beautiful... when it's not frozen solid. # face: proud
Henry: Frozen solid. Perfect. My favorite. # face: skeptical
Uncle Ryan: Hey, before you go—I want you to know I'm proud of you both. # face: proud
Uncle Ryan: You faced something scary and you didn't back down. That takes real courage.
Tristan: Thanks, Uncle Ryan. Will we see you again? # face: smiling
Uncle Ryan: In this realm? Maybe. But definitely back home. # face: happy
Uncle Ryan: I expect a full report at the next family dinner!
Henry: You got it! # face: happy
Pipwick: Time to move on, Twin Sparks! Touch the lantern when you're ready! # face: excited
Pipwick held out his lantern, its light now burning stronger than before.
Tristan: Ready? # face: determined
Henry: Ready. # face: determined
Together, the brothers placed their hands on the lantern.
The light enveloped them, warm and welcoming, as the Ironwood Valley faded from view.
Uncle Ryan: Good luck, boys! Make the family proud! # face: waving
# picture: lantern_light
And then they were gone, carried on beams of light toward their next adventure.
# picture: none
-> region_3_conservatory
