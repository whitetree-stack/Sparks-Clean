// REGION 2: THE IRONWOOD VALLEY (Uncle Ryan - Explorer)

VAR vines_cleared = true

=== region_2_valley ===
// Valley region music and ambient
// --- EXTERIOR: Arrival at the Valley entrance ---
# sound: portal_exit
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
Tristan: Ironwood Valley... that's a cool name, at least. # face: neutral
Henry: It's giving me the creeps. Everything here feels... alive. # face: unsure
Pipwick: Well, that's because it *is* alive, in a manner of speaking. # face: nervous
Pipwick: But we must press on! The Beacon here is in grave danger. # face: offended
Tristan: Danger? What kind of danger? # face: confused
Pipwick: The worst kind! But I think it's better if you see for yourselves. # face: frustrated
Pipwick: Follow me into the forest!
# face: tristan neutral # face: henry neutral
The boys followed, stepping carefully over roots that sparked with each footfall.
// --- INTERIOR: Deep within the Valley ---
# room: valley # with: tristan, henry, pipwick # face: pipwick neutral
As they ventured deeper into the valley, they heard thumping footsteps coming from down the trail.
Through the underbrush, they saw a large figure walking towards them.
# enter: ryan # face: ryan neutral
They froze, unsure of who it could be.
But then Henry noticed something familiar about the way the figure moved...
Henry: Wait... is that...?
# wait: 1.0
Henry: UNCLE RYAN!
# face: ryan surprised
The man crashed through the bushes, revealing himself in the sunlight.
Uncle Ryan: WHOA—!
Uncle Ryan: Tristan?! Henry?! What are you two doing here?
Tristan: We could ask you the same thing! # face: smiling
Henry: We're on a quest to save the realm! # face: determined
Uncle Ryan: How did you get here? This place isn't exactly on any tourist maps. # face: skeptical
Pipwick: I brought them here, Guardian Ryan! # face: happy
Pipwick: They are the Luminari, chosen to restore light to this realm! # face: proud
Uncle Ryan: Oh, enough with the 'Guardian' stuff, Pipwick. # face: skeptical
Uncle Ryan: I'm more of an explorer, really. I just... like it here. # face: neutral
Henry: Pipwick mentioned the Beacon was in danger... # face: unsure
Uncle Ryan: Danger doesn't even begin to cover it. Look up. # face: skeptical
Uncle Ryan pointed toward the sky. High above the metallic canopy, something glowed faintly—
—and it was wrapped in massive, thorny vines as black as night.
At the base of the nearest tree, fresh claw marks scarred the metal bark.
# face: henry surprised
Tristan: What IS that?! # face: surprised
Uncle Ryan: That's the Ironwood Beacon. Or what's left of it.
Uncle Ryan: Those vines showed up about a week ago. They've been squeezing the life out of it ever since.
Tristan: Was it Bedimurk? The raccoon? # face: confused
Uncle Ryan: You've heard of him? Yeah, that furry menace planted these vines himself.
Uncle Ryan: Saw him scurrying away with my own eyes. Big ol' raccoon in a cape, shielding his eyes from the light.
Uncle Ryan: He's got some kind of grudge against the light. Keeps muttering about 'too bright' and 'eternal night.'
Henry: Can't you just... cut them down? # face: skeptical
Uncle Ryan: You think I haven't tried? Those vines are made of some kind of super-dense metal. # face: neutral
Uncle Ryan: I broke three axes, two saws, and my favorite machete trying to get through.
Tristan: RIP machete. # face: neutral
Uncle Ryan: She was a good blade. Served me well for twenty years.
Pipwick: The vines are draining the Beacon's energy! If we don't act soon, the entire valley will go dark! # face: offended
Pipwick: And when that happens, the creatures here will become... aggressive. # face: frustrated
Henry: Creatures? What creatures? # face: unsure
# sound: spider_roar # music: tension 1
# face: tristan surprised # face: henry surprised # face: ryan skeptical
As if on cue, a chilling, inhuman sound echoed from somewhere in the forest.
Uncle Ryan: Spiders. Giant metal spiders.
Henry: Of course. Why wouldn't there be giant metal spiders? # face: skeptical
Tristan: Is there anything in this realm that ISN'T out to get us? # face: neutral
Pipwick: The butterflies are quite friendly! # face: nervous
Pipwick: When they're not on fire, anyway. # face: happy
...
Uncle Ryan: So here's the situation. The Beacon is way up there, tangled in those vines. # face: neutral # music: valley 3
Uncle Ryan: I just can't get up there. I'm not exactly built for climbing metal trees.
Tristan: We could make it up there! # face: smiling
Henry: Yeah! We climb stuff all the time! # face: determined
Uncle Ryan: Climbing these trees isn't the same as climbing the trees in your backyard, guys. # face: skeptical
Uncle Ryan: You can't climb the outside of these trees, anyway. They are electrified.
Uncle Ryan: The only way up is to go through the inside. The trunks are mostly hollow.
Pipwick: That's right! And you'll be able to see so many exciting local species on the way up! # face: nervous
Pipwick: Just don't touch them, or go near them, or make eye contact...
Tristan: We can do it, Uncle Ryan. Trust us.
Henry: We're braver than we look. # face: smiling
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
        Pipwick: Besides, it requires two operators to function properly. One to aim, one to fire. # face: offended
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
Henry: Got it. # face: unsure
Uncle Ryan: Alright, if you're really doing this, here's what you need to know.
Uncle Ryan: The climb is dangerous. Those spiders I mentioned? They burrow in the trunk's crevices.
Uncle Ryan: They're not aggressive unless threatened, but... you're going to be climbing through their home.
Tristan: So they'll definitely be aggressive. # face: neutral
Uncle Ryan: For sure.
Pipwick: There will be things in the tree that may help you, Sparks. Be on the lookout for ways to boost your efficacy. # face: happy
Uncle Ryan: Stick together. Watch each other's backs.
Henry: We won't let you down, Uncle Ryan! # face: determined
Tristan: Let's do this! # face: determined
Uncle Ryan: Good luck, guys. And be careful! # face: neutral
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
# sound: fireball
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
# sound: magic_whoosh
With one final burst of energy, the Sparkfire Cutter sliced through the last of the vines.
# sound: vine_destroy
The dark tendrils withered and fell away, dissolving into ash before they hit the ground.
# sound: beacon_activate
# sound: victory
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
Uncle Ryan: Hey, before you go — I want you to know I'm impressed with you both.
Uncle Ryan: You faced something scary and you didn't back down. That takes real courage.
Tristan: Thanks, Uncle Ryan. Will we see you again? # face: smiling
Uncle Ryan: In this realm? Maybe. But definitely back home.
Pipwick: Time to move on, Luminari! Touch the lantern when you're ready! # face: happy
# sound: lantern_glow
Pipwick held out his lantern, its light now burning stronger than before.
Tristan: Ready? # face: determined
Henry: Ready. # face: determined
# sound: magic_shimmer
Together, the brothers placed their hands on the lantern.
# sound: portal_enter
The light enveloped them, warm and welcoming, as the Ironwood Valley faded from view.
Uncle Ryan: Good luck, boys! Make the family proud! # face: waving
# sound: beacon_activate
// Mark Valley as complete
# with: nobody # picture: lantern_light
~ valley_complete = true
// Play beacon celebration animation
// EFFECT: beacon celebration.
And then they were gone, carried on beams of light toward their next adventure.
// Return to navigation hub
# picture: none
-> navigation_hub
