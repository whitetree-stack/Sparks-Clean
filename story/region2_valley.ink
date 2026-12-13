// REGION 2: THE IRONWOOD VALLEY (Uncle Ryan - Explorer)
// Uncle Ryan is a gentle giant: very tall, a former college athlete, works outdoors and loves nature.
// He is calm and warm, knows a fact about every creature, and gives the boys a coach's pep talk.
// Bedimurk is glimpsed in the canopy and leaves a scrap of his robe on the vines (his second clue).

VAR vines_cleared = true

=== region_2_valley ===
// Valley region music and ambient
// --- EXTERIOR: Arrival at the Valley entrance ---
// SOUND: portal_exit
# music: valley 2 # ambience: forest 2 # room: valley_edge # with: tristan, henry, pipwick # wait: 3.0 # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves at the edge of a forest unlike anything they'd ever seen.
Towering trees of gleaming metal stretched toward a dark sky, their branches humming with faint electrical pulses.
# face: henry surprised
Tristan: Whoa... # face: surprised
Tristan: Are those trees made of... metal? # face: confused
Henry: They're buzzing. Why are they buzzing? # face: skeptical
Pipwick: Welcome to the Ironwood Valley, Luminari! # face: happy
Pipwick: The trees here are infused with a special kind of energy. They conduct light from the Ironwood Beacon throughout the entire forest. # face: proud
Pipwick: And the Guardian of Nature watches over it all from deep within.
Tristan: It's like the whole forest has a heartbeat. # face: neutral
Henry: Can we touch one? # face: smiling
Pipwick: Absolutely not! They're electrified! # face: frustrated
Pipwick: And alive, in a manner of speaking. Living things don't like being poked. # face: nervous
Pipwick: But we must press on! The Beacon here is in grave danger. # face: offended
Tristan: Danger? What kind of danger? # face: confused
Pipwick: The worst kind! But I think it's better if you see for yourselves. # face: frustrated
Pipwick: Follow me into the forest!
# face: tristan neutral # face: henry neutral
The boys followed, stepping carefully over roots that sparked with each footfall.
// --- INTERIOR: Deep within the Valley ---
# room: valley # with: tristan, henry, pipwick # face: pipwick neutral
As they ventured deeper into the valley, they heard thumping footsteps coming from down the trail.
Through the underbrush, they saw a figure walking towards them. A very, very tall figure.
# enter: ryan # face: ryan neutral
Henry: There's only one person in any world who's that tall. # face: smiling
# wait: 1.0
Henry: UNCLE RYAN! # face: cheering
# face: ryan surprised
The man ducked under a branch, stepped through the bushes, and grinned down at them.
Uncle Ryan: Well, look at that.
Uncle Ryan: Tristan. Henry. What are you two doing all the way out here? # face: happy
Tristan: We could ask you the same thing! # face: smiling
Henry: We're on a quest to save the realm! # face: determined
Uncle Ryan: How did you get here? This place isn't exactly on any tourist maps. # face: skeptical
Pipwick: I brought them here, Guardian Ryan! # face: happy
Pipwick: They are the Luminari, chosen to restore light to this realm! # face: proud
Uncle Ryan: Oh, enough with the 'Guardian' stuff, Pipwick. # face: shrug
Pipwick: It is a TITLE. Earned through PAPERWORK. # face: frustrated
Uncle Ryan: Sorry, little buddy. # face: laughing
Pipwick: Don't you "little buddy" me. # face: offended
Uncle Ryan: I'm more of an explorer, really. I just like it out here. Every day there's something new to learn. # face: neutral
Henry: Aunt Kayla says to be careful. She says you think being big means nothing can hurt you. # face: smiling
Uncle Ryan: ...She's not wrong. Don't tell her I said that. # face: laughing
{ conservatory_complete:
    Tristan: Mom's here too. She's the guardian of the Crystal Conservatory. # face: smiling
    Uncle Ryan: Then whatever happens in this forest, we tell your mom it was very, very safe. # face: worried
}
{ clocktower_complete:
    Henry: And Dad's fixing a giant clocktower. He wouldn't let anyone else help. # face: smiling
    Uncle Ryan: Yep. That sounds like your dad. # face: laughing
}
Henry: Pipwick mentioned the Beacon was in danger... # face: unsure
Uncle Ryan: Danger doesn't even begin to cover it. Look up. # face: worried
Uncle Ryan pointed toward the sky. High above the metallic canopy, something glowed faintly—
—and it was wrapped in massive, thorny vines as black as night.
At the base of the nearest tree, fresh claw marks scarred the metal bark.
# face: henry surprised
Tristan: What IS that?! # face: surprised
Uncle Ryan: That's the Ironwood Beacon. Or what's left of it.
Uncle Ryan: Those vines showed up about a week ago. They've been squeezing the life out of it ever since.
Tristan: Was it Bedimurk? The raccoon? # face: confused
Uncle Ryan: You've heard of him? Yeah, that furry menace planted these vines himself.
Uncle Ryan: Saw him scurrying away with my own eyes. A raccoon in a long robe, shielding his eyes from the light.
Uncle Ryan: He's got some kind of grudge against the light. Keeps muttering about 'too bright' and 'eternal night.'
High in the branches, two eyes blinked in the shadows.
# wear: bedimurk robe # enter: bedimurk # face: bedimurk angry # face: henry determined
Henry lifted his lantern. The eyes squeezed shut, and a robed shape scrambled higher, out of sight.
# exit: bedimurk
Henry: There! He was right there! # face: determined
Uncle Ryan: Raccoons are nocturnal. Their eyes are made for the dark. # face: neutral
Uncle Ryan: Bright light like that? For him, it's like staring straight at the sun.
Tristan: So the light actually hurts him. # face: unsure
Uncle Ryan: Hurts him, maybe. Doesn't give him the right to strangle a whole forest, though. # face: shrug
Henry: Can't you just... cut them down? # face: skeptical
Uncle Ryan: You think I haven't tried? Those vines are made of some kind of super-dense metal. # face: neutral
Uncle Ryan: I broke three axes, two saws, and my favorite machete trying to get through. # face: sad
Tristan: RIP machete. # face: neutral
Uncle Ryan: She was a good blade. Served me well for twenty years. # face: sad
Pipwick: The vines are draining the Beacon's energy! If we don't act soon, the entire valley will go dark! # face: offended
Pipwick: And when that happens, the creatures here will become... aggressive. # face: frustrated
Henry: Creatures? What creatures? # face: unsure
// SOUND: spider_roar
# face: tristan surprised # face: henry surprised # face: ryan skeptical
As if on cue, a chilling, inhuman sound echoed from somewhere in the forest.
Uncle Ryan: Spiders. Giant metal spiders.
Henry: Of course. Why wouldn't there be giant metal spiders? # face: skeptical
Uncle Ryan: Back home, spiders mostly want to be left alone. These ones... less so. # face: worried
Tristan: Is there anything in this realm that ISN'T out to get us? # face: neutral
Pipwick: The butterflies are quite friendly! # face: nervous
Pipwick: When they're not on fire, anyway. # face: happy
...
Uncle Ryan: So here's the situation. The Beacon is way up there, tangled in those vines. # face: neutral
Uncle Ryan: I just can't get up there. I tried. I got stuck in the first knothole. # face: shrug
Uncle Ryan: Turns out these trees weren't built for someone my size.
Henry: We could make it up there! # face: determined
Tristan: Yeah! We climb stuff all the time! # face: smiling
Uncle Ryan: Climbing these trees isn't the same as climbing the trees in your backyard, guys. # face: skeptical
Uncle Ryan: You can't climb the outside of these trees, anyway. They are electrified.
Uncle Ryan: The only way up is to go through the inside. The trunks are mostly hollow.
Pipwick: That's right! And you'll be able to see so many exciting local species on the way up! # face: nervous
Pipwick: Spiders, bats, rats, the occasional cobra...
Pipwick: Just don't touch them, or go near them, or make eye contact...
Tristan: We can do it, Uncle Ryan. Trust us.
Henry: We've got this. We'll be up there before you know it. # face: smiling
Uncle Ryan: ...
Uncle Ryan: You've got guts, I'll give you that.
Uncle Ryan: Alright, but even if you get up there... how are you going to cut through those vines?
-> valley_choice_loop

= valley_choice_loop
    * [We could try karate-chopping them!]
        Tristan: We could try karate-chopping them! HI-YA! # face: cheering
        Uncle Ryan: I love the enthusiasm, but those vines would break your hands before you'd make a dent. # face: neutral
        -> valley_choice_loop
    * [What if we used some tools? Like a laser saw?]
        Henry: What if we used some kind of super-powered tool? Like a laser saw? # face: unsure
        Uncle Ryan: A laser saw? I don't think I've ever even heard of such a thing.
        Pipwick: Actually... # face: proud
        -> valley_choice_loop
    * [Pipwick, do you have anything that could help?]
        Tristan: Hey Pipwick, you've got all kinds of gadgets. Got anything that could cut through metal vines? # face: confused
        Pipwick: I thought you'd never ask! # face: happy
        Pipwick: I happen to have a portable energy cutter! It can slice through almost any material. # face: proud
        Uncle Ryan: You've had that this WHOLE TIME?! # face: frustrated
        # face: ryan skeptical
        Pipwick: Well, yes, but you never asked! # face: nervous
        Pipwick: Besides, it needs two to keep it charged. One fires while the other one's turn recharges it. # face: offended
        Pipwick: Perfect for a pair of Luminari, wouldn't you say? # face: happy
        # face: tristan smiling # face: henry smiling
        -> valley_after_choices
    * -> valley_after_choices

= valley_after_choices
Pipwick: Here you are! The Sparkfire Cutter! # face: proud
Pipwick produced a strange device that hummed softly.
Henry: It's... kind of small. # face: skeptical
Pipwick: Don't let it fool you! This little device packs quite a punch. # face: offended
Pipwick: Simply point it at the target and press the button. It will fire concentrated energy orbs. # face: happy
Pipwick: Oh, and one more thing—try not to look directly at the beam. It's rather... bright. # face: nervous
Pipwick: Tristan, you carry it. Steady hands. # face: proud
Henry: Hey! What about me? # face: skeptical
Pipwick: You already have a lantern. You light the way, he cuts it clear. # face: happy
Henry: ...Okay, that's actually pretty cool. # face: smiling
Uncle Ryan: Alright. If you're really doing this, here's what you need to know. # face: neutral
Uncle Ryan: The climb is dangerous. Those spiders I mentioned? They burrow in the trunk's crevices.
Uncle Ryan: They're not aggressive unless threatened, but... you're going to be climbing through their home.
Tristan: So they'll definitely be aggressive. # face: neutral
Uncle Ryan: For sure.
Pipwick: There will be things in the tree that may help you, Luminari. Be on the lookout for ways to boost your efficacy. # face: happy
Uncle Ryan knelt down, which put him almost at the boys' height.
Uncle Ryan: Same as any big game. Breathe. Eyes up. One hold at a time. # face: proud
Uncle Ryan: And if you slip, you get right back up and go again. That's all climbing is.
Uncle Ryan: Stick together. Watch each other's backs.
Henry: We won't let you down, Uncle Ryan! # face: determined
Tristan: Let's do this! # face: determined
Uncle Ryan: I'll be right down here. Good luck, guys. # face: neutral
# face: tristan smiling # face: henry smiling
Tristan and Henry turned to face the towering metallic trees.
The largest trunk had a low opening, just big enough for them to squeeze through.
// The Climb plays once this line is read: six stretches up the hollow trunk, the brothers taking turns.
Taking a deep breath, they stepped inside. # game: climb
Hand over hand, the boys climbed up through the hollow trunk, past the metal spiders, all the way to the canopy.
-> valley_vine_blaster_intro

= valley_vine_blaster_intro
# room: valley_canopy # with: tristan, henry, pipwick
The vines attacked from all directions, their thorny tips reaching for the glowing Beacon.
Tristan and Henry stood back to back, the Sparkfire Cutter humming with power.
Tristan: Here they come!
// SOUND: fireball
// Vine Blaster plays once this line is read: five waves, the brothers taking turns. It sets vines_cleared.
Henry: I see them! Firing! # game: vine_blaster vines_cleared
The Sparkfire Cutter flashed again and again as the boys drove the vines back from the Beacon.
{ vines_cleared: -> valley_victory | -> valley_retry }

= valley_retry
# face: tristan frustrated # face: henry skeptical
The vines proved too strong. The Beacon's light flickered dangerously.
Pipwick: We were so close! But the Beacon still has some energy left... # face: frustrated
Pipwick: We can try again if you're ready!
    + [Try again!]
        -> valley_vine_blaster_intro
    + [Take a break first]
        The brothers caught their breath, preparing for another attempt.
        -> valley_vine_blaster_intro

= valley_victory
// SOUND: magic_whoosh
With one final burst of energy, the Sparkfire Cutter sliced through the last of the vines.
// SOUND: vine_destroy
The dark tendrils withered and fell away, dissolving into ash before they hit the ground.
Something dark fluttered down from the last thorny vine. It was a torn scrap of robe, the color of midnight.
Tristan tucked it into his pouch, next to the cracked goggles.
// SOUND: beacon_activate
// SOUND: victory
The Ironwood Beacon blazed to life, its brilliant light flooding the valley below.
# face: henry cheering
Tristan: YES! WE DID IT! # face: cheering
Henry: THE BEACON IS FREE!
Pipwick: MAGNIFICENT! ABSOLUTELY MAGNIFICENT! # face: happy
Pipwick: The light is returning to the valley! The trees are already beginning to heal! # face: proud
Below, they could hear Uncle Ryan's voice echoing up through the canopy.
Uncle Ryan: YEAH! THAT'S MY NEPHEWS! WOOOOO!
# face: tristan smiling # face: henry smiling
The brothers laughed, exhausted but triumphant.
-> valley_conclusion
// --- REGION CONCLUSION ---

= valley_conclusion
# room: valley # with: tristan, ryan, henry, pipwick # face: tristan happy # face: henry happy # face: pipwick proud
Uncle Ryan: That was INCREDIBLE! I've never seen anyone climb that fast! # face: laughing
Uncle Ryan: And the way you handled those vines — like a couple of pros! # face: neutral
Tristan: I thought we were gonna get crushed at least three times. # face: neutral
Henry: Only three? I counted five. # face: skeptical
Pipwick: You've done wonderfully, Luminari! The Ironwood Beacon shines brighter than ever! # face: happy
The metallic trees around them hummed with renewed energy, their surfaces glowing with soft golden light.
Pipwick: But I'm afraid our work is not yet done. There are still more regions in need of your help. # face: offended
Tristan: More regions? How many are there? # face: surprised
Pipwick: Oh, just a few more. Nothing you can't handle! # face: nervous
Uncle Ryan: Hey, before you go, I want you to know I'm impressed with you both. # face: proud
Uncle Ryan: You faced something scary and you didn't back down. That takes real courage.
Tristan: Thanks, Uncle Ryan. Will we see you again? # face: smiling
Uncle Ryan: In this realm? Maybe. But definitely back home.
Pipwick: Time to move on, Luminari! Touch the lantern when you're ready! # face: happy
// SOUND: lantern_glow
Pipwick held out his lantern, its light now burning stronger than before.
Henry: Last one to the lantern... # face: smiling
Tristan: ...is a roasted hippogriff! # face: laughing
// SOUND: magic_shimmer
The brothers raced for the lantern and slapped their hands on it at the very same moment.
// SOUND: portal_enter
The light enveloped them, warm and welcoming, as the Ironwood Valley faded from view.
Uncle Ryan: Go get 'em, boys! And tell your Aunt Kayla I was careful! # face: waving
Uncle Ryan: Mostly!
// SOUND: beacon_activate
// Mark Valley as complete
# with: nobody # picture: lantern_light
~ valley_complete = true
// Play beacon celebration animation
// EFFECT: beacon celebration.
And then they were gone, carried on beams of light toward their next adventure.
// Return to navigation hub
# picture: none
-> navigation_hub
