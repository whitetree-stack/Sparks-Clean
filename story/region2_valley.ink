// REGION 2: THE IRONWOOD VALLEY (Uncle Ryan - Explorer)
// Uncle Ryan is a gentle giant: very tall, a former college athlete, works outdoors and loves nature.
// He is calm and warm, knows a fact about every creature, and gives the boys a coach's pep talk.
// Bedimurk is glimpsed in the canopy and leaves a scrap of his robe on the vines (his second clue).

VAR vines_cleared = true

=== region_2_valley ===
// Valley region music and ambient
// --- EXTERIOR: Arrival at the Valley entrance ---
# sound: portal_exit
# music: valley 2 # ambience: forest 2 # room: valley_edge # with: tristan, henry, pipwick # wait: 3.0 # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves at the edge of a forest unlike anything they'd ever seen.
Towering trees of gleaming metal stretched toward a dark sky, their branches humming with faint electrical pulses.
# face: henry surprised
Tristan: Whoa, look at this place... # face: surprised
Tristan: Wait, are those trees made of metal? # face: confused
Henry: And they're buzzing! How come they're buzzing? # face: skeptical
Pipwick: Welcome to the Ironwood Valley, Luminari! # face: happy
Pipwick: The trees here are full of a special kind of energy. They carry light from the Ironwood Beacon all through the forest. # face: proud
Pipwick: And the Guardian of Nature watches over it all from deep within.
Tristan: Listen, the whole forest is humming! # face: neutral
Henry: Can we touch one? Just one? # face: smiling
Pipwick: Absolutely not! They're electrified! # face: frustrated
Pipwick: And they're alive, in a way. Living things don't like being poked. # face: nervous
Pipwick: Now, we must press on! The Beacon here is in terrible danger. # face: offended
Tristan: What kind of danger? # face: confused
Pipwick: The worst kind! But I think you'd better see it for yourselves. # face: frustrated
Pipwick: Follow me into the forest!
# face: tristan neutral # face: henry neutral
The boys followed, stepping carefully over roots that sparked with each footfall.
// --- INTERIOR: Deep within the Valley ---
# room: valley # with: tristan, henry, pipwick # face: pipwick neutral
As they ventured deeper into the valley, they heard thumping footsteps coming from down the trail.
Through the underbrush, they saw a figure walking towards them.
# enter: ryan # face: ryan neutral
Henry: Hey, I know who that is! # face: smiling
# wait: 1.0
Henry: UNCLE RYAN! # face: cheering
# face: ryan surprised
The man ducked under a branch, stepped through the bushes, and grinned down at them.
Uncle Ryan: Woah! Look who it is!
Uncle Ryan: Hey, fellas! What are you two doing all the way out here? # face: happy
Tristan: Uncle Ryan! You're here too! # face: smiling
Henry: We're saving the world! # face: determined
Uncle Ryan: How'd you even get here? This place isn't exactly on the map. # face: skeptical
Pipwick: I brought them here, Guardian Ryan! # face: happy
Pipwick: They are the Luminari, chosen to restore light to this realm! # face: proud
Uncle Ryan: Oh, enough with the 'Guardian' thing, Pipwick. # face: shrug
Pipwick: It is a TITLE. Earned through CERTIFICATIONS and PAPERWORK. # face: frustrated
Uncle Ryan: Sure thing, little buddy. # face: laughing
Pipwick: Don't you "little buddy" me. I am Pipwick Lanternfirth, certified Messenger of the— # face: offended
Uncle Ryan: I'm more of an explorer, really. I just like it out here, because every day there's something new to find. # face: neutral
Henry: Aunt Kayla says to be careful! She says it's dangerous to be all alone out here. # face: smiling
Uncle Ryan: ...Yeah, she's not wrong. But exploring alone makes it more exciting. # face: laughing
{ conservatory_complete:
    Tristan: Oh, and Mom's here too! We saw her in the Crystal Conservatory. # face: smiling
    Uncle Ryan: I love that place! So many cool plants and sounds to hear. # face: worried
}
{ clocktower_complete:
    Henry: And Dad fixed a GIANT clock! It was so cool. # face: smiling
    Uncle Ryan: That doesn't surprise me at all. He rocks. # face: laughing
}
Henry: Pipwick says the Beacon's in trouble. # face: unsure
Uncle Ryan: Yeah, he's right about that. Look up there... # face: worried
// The Beacon in its vines stays up while Uncle Ryan explains, then the claw marks bring everyone back.
Uncle Ryan pointed toward the sky. High above the metallic canopy, something glowed faintly— # picture: rooms/valley_canopy_dark, none # push: 18
—and it was wrapped in massive, thorny vines as black as night.
# face: henry surprised
Tristan: Whoa, what IS that?! # face: surprised
Uncle Ryan: That's the Ironwood Beacon. Or what's left of it...
Uncle Ryan: Those vines showed up about a week ago, and they've been squeezing the life out of the beacon ever since.
At the base of the nearest tree, fresh claw marks scarred the metal bark. # picture: none
Tristan: Was it Bedimurk? The raccoon in the robe? # face: confused
Uncle Ryan: You've heard of him, huh? Yeah, I think he planted these vines himself.
Uncle Ryan: I saw him scamper off into the shadows, but when I got to the spot he was digging, he was long gone.
Uncle Ryan: I don't know why anybody would want to bring darkness here.
High in the branches, two eyes blinked in the shadows. # picture: bedimurk_valley_close, bedimurk_valley, none # push: 14
# wear: bedimurk robe # enter: bedimurk # face: bedimurk angry # face: henry determined
Henry lifted his lantern. The eyes squeezed shut, and a robed shape scrambled higher, out of sight.
# exit: bedimurk
Henry: There! Did you see him? He was right there! # face: determined # picture: none
Uncle Ryan: He's the worst. # face: neutral
Uncle Ryan: Raccoons are nocturnal, so I'm surprised we saw him in the daylight...
Tristan: He must have a reason to be out at this time. # face: unsure
Uncle Ryan: I guess so. But he can't strangle the whole forest. # face: shrug
Uncle Ryan: Funny thing, though. Most nights I hear him up in the treetops, talking away like he's chatting with somebody. # face: neutral
Henry: Who's he talking to? # face: confused
Uncle Ryan: That's the thing. Every time I shine a light up there, there's nobody but him. # face: shrug
Tristan: Maybe he's got a helper who's really good at hiding. # face: unsure
Henry: Can't you just chop the vines down? # face: skeptical
Uncle Ryan: Oh, believe me, I've tried. Those vines are made of some kind of super tough metal. # face: neutral
Uncle Ryan: I broke three axes, two saws, and my favorite machete trying to get through them. # face: sad
Tristan: You broke a machete? # face: neutral
Uncle Ryan: Yeah, she was a good one. Twenty years we went exploring together. # face: sad
Pipwick: The vines are draining the Beacon's energy! If we don't act soon, the entire valley will go dark! # face: offended
Pipwick: And when that happens, the creatures here get... grumpy. # face: frustrated
Henry: Um... what kind of creatures? # face: unsure
# sound: spider_roar # music: tension 1
# face: tristan surprised # face: henry surprised # face: ryan skeptical
As if on cue, a chilling, inhuman sound echoed from somewhere in the forest.
Uncle Ryan: Spiders, mostly. Giant metal spiders.
Henry: GIANT metal spiders?! # face: skeptical
Uncle Ryan: Back home, spiders just want to be left alone. These ones? Not so much. # face: worried
Tristan: Is EVERYTHING here out to get us? # face: neutral
Pipwick: Not at all! The butterflies are quite friendly! # face: nervous
Pipwick: When they're not on fire, that is. # face: happy
...
Uncle Ryan: So here's the deal. The Beacon's way up there, all tangled up in those vines. # face: neutral # music: valley 3
Uncle Ryan: And I can't get up there. I tried, but I got stuck in the very first knothole. # face: shrug
Uncle Ryan: Turns out I'm not exactly built for climbing.
Henry: We could climb up there! # face: determined
Tristan: Yeah! We climb stuff all the time at home! # face: smiling
Uncle Ryan: These aren't like the trees in your backyard, though, guys. # face: skeptical
Uncle Ryan: You can't climb the outside, because the bark is electrified.
Uncle Ryan: The only way up is through the inside. The trunks are mostly hollow.
Pipwick: That's right! And you'll see so many exciting local creatures on the way up! # face: nervous
Pipwick: Spiders, bats, rats, the occasional cobra...
Pipwick: Just don't touch them. Or go near them. Or look them in the eye...
Tristan: We can do it, Uncle Ryan. You can trust us.
Henry: Yeah, I'm a super good climber! # face: smiling
Uncle Ryan: It's pretty dangerous...
Uncle Ryan: Well, you two sure are brave. I'll give you that.
Uncle Ryan: Okay. But even if you make it up there, how are you gonna cut through those vines?
-> valley_choice_loop

= valley_choice_loop
    * [We could try karate-chopping them!]
        Tristan: We could karate-chop them! HI-YA! # face: cheering
        Uncle Ryan: Ha! I love the attitude, buddy, but those vines would break your hands before you made a dent. # face: neutral
        -> valley_choice_loop
    * [What if we used some tools? Like a laser saw?]
        Henry: Ooh, what about a laser saw? A super laser saw! # face: excited
        Uncle Ryan: A laser saw? I don't think I've ever heard of one of those.
        Pipwick: Well, actually... # face: proud
        -> valley_choice_loop
    * [Pipwick, do you have anything that could help?]
        Tristan: Pipwick, do you have any gadgets that can cut metal? # face: confused
        Pipwick: I thought you'd never ask! # face: happy
        Pipwick: As it happens, I have a portable energy cutter! It can slice through almost anything. # face: proud
        Uncle Ryan: You've had that this WHOLE TIME?! # face: frustrated
        # face: ryan skeptical
        Pipwick: Well, yes, but you never asked! # face: nervous
        Pipwick: Besides, it takes two to keep it charged. One of you fires while the other one's turn charges it back up. # face: offended
        Pipwick: Perfect for a pair of Luminari, wouldn't you say? # face: happy
        # face: tristan smiling # face: henry smiling
        -> valley_after_choices
    * -> valley_after_choices

= valley_after_choices
Pipwick: Here you are! The Sparkfire Cutter! # face: proud # item: sparkfire_cutter pipwick # sound: item_pickup 0.5
Pipwick produced a strange device that hummed softly.
Henry: It's kind of tiny... # face: skeptical
Pipwick: Don't let it fool you! This little device packs quite a punch. # face: offended
Pipwick: Just point it at the vines and press the button, and it shoots little orbs of energy. # face: happy
Pipwick: Oh, and one more thing. Try not to look right at the beam. It's rather... bright. # face: nervous
Pipwick: Tristan, you carry it. You've got steady hands. # face: proud # item: sparkfire_cutter tristan
Henry: Hey, what about me? # face: skeptical
Pipwick: You already have a lantern, Henry! You light the way, and he cuts it clear. And your lantern can do quite a bit of damage on its own, you know. # face: happy # item: lantern henry
Henry: Ohhh. Okay, that's actually pretty cool. # face: smiling
Uncle Ryan: Alright. If you're really gonna do this, here's what you need to know. # face: neutral # item: none
Uncle Ryan: It's a tricky climb. And those spiders I told you about live in the cracks inside the trunk.
Uncle Ryan: They won't bother you unless they feel scared, but you're gonna be climbing right through their home.
Tristan: So they're gonna be mad at us, aren't they? # face: neutral
Uncle Ryan: Yeah, for sure. And there are other things, too.
Pipwick: And keep your eyes open, Luminari! There are things inside the tree that can help you along. # face: happy
Uncle Ryan knelt down, looking each of them in the eye.
Uncle Ryan: It's just like any big game. Take a deep breath, keep your eyes up, and go one step at a time. # face: proud
Uncle Ryan: And if you slip, you get right back up and try again. That's all climbing is.
Uncle Ryan: Stick together, and watch each other's backs.
Henry: We won't let you down, Uncle Ryan! # face: determined
Tristan: Come on, let's go! # face: determined
Uncle Ryan: I'll be right down here the whole time. Good luck, guys. # face: neutral
# face: tristan smiling # face: henry smiling
Tristan and Henry turned to face the towering metallic trees.
The largest trunk had a low opening, just big enough for them to squeeze through.
// The Climb plays once this line is read: stretches up the hollow trunk, the brothers taking turns.
Taking a deep breath, they stepped inside. # game: climb
Leaping from ledge to ledge, the boys climbed up through the hollow trunk, past the metal spiders, all the way to the canopy.
-> valley_vine_blaster_intro

= valley_vine_blaster_intro
# room: valley_canopy_dark # with: tristan, henry, pipwick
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
Pipwick: Oh, we were so close! But the Beacon still has a little energy left... # face: frustrated
Pipwick: We can try again whenever you're ready!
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
Something dark fluttered down from the last thorny vine. It was a torn scrap of robe, the color of midnight. # item: robe_scrap # sound: item_pickup 0.5
Tristan tucked it into his pouch, next to the cracked goggles. # item: robe_scrap tristan
# sound: beacon_activate
# sound: victory
# room: valley_canopy # with: tristan, henry, pipwick # flash: gold
The Ironwood Beacon blazed to life, its brilliant light flooding the valley below.
# face: henry cheering
Tristan: YES! WE DID IT! # face: cheering
Henry: THE BEACON IS FREE!
Pipwick: MAGNIFICENT! ABSOLUTELY MAGNIFICENT! # face: happy
Pipwick: The light is coming back to the valley! Look, the trees are already starting to heal! # face: proud
Below, they could hear Uncle Ryan's voice echoing up through the canopy.
Uncle Ryan: YEAH! THAT'S MY NEPHEWS! WOOOOO!
# face: tristan smiling # face: henry smiling
The brothers laughed, exhausted but triumphant.
-> valley_conclusion
// --- REGION CONCLUSION ---

= valley_conclusion
# room: valley # with: tristan, ryan, henry, pipwick # face: tristan happy # face: henry happy # face: pipwick proud
Uncle Ryan: That was INCREDIBLE! I've never seen anybody move like that! # face: laughing
Uncle Ryan: And the way you took care of those vines? You were like a couple of pros! # face: neutral
Tristan: I almost fell, like, three times! # face: neutral
Henry: I almost fell FIVE times! And I didn't even care! # face: skeptical
Pipwick: You did wonderfully, Luminari! The Ironwood Beacon is shining brighter than ever! # face: happy
The metallic trees around them hummed with renewed energy, their surfaces glowing with soft golden light.
// Not when this is the fourth lantern: then no region is left.
{ beacons_lit() < 3:
    Pipwick: But I'm afraid our work isn't done yet. There are still more regions that need your help. # face: offended
    Tristan: More? How many more are there? # face: surprised
    Pipwick: Oh, just a few more. Nothing you can't handle! # face: nervous
}
Uncle Ryan: Hey, before you go, I want you to know how proud I am of you both. # face: proud
Uncle Ryan: You faced something scary, and you didn't back down. That takes real courage.
Tristan: Thanks, Uncle Ryan. Will we get to see you again? # face: smiling
Uncle Ryan: Here? Maybe. But back home? Definitely.
Pipwick: Time to move on, Luminari! Touch the lantern whenever you're ready! # face: happy
# sound: lantern_glow
Pipwick held out his lantern, its light now burning stronger than before.
Henry: Last one to the lantern... # face: smiling
Tristan: ...is a roasted hippogriff! # face: laughing
# sound: magic_shimmer
The brothers raced for the lantern and slapped their hands on it at the very same moment.
# sound: portal_enter
The light enveloped them, warm and welcoming, as the Ironwood Valley faded from view.
Uncle Ryan: Go get 'em, boys! And tell your Aunt Kayla I was careful! # face: waving
Uncle Ryan: Mostly!
# sound: beacon_activate
// Mark Valley as complete
# with: nobody # picture: lantern_light # flash: gold # burst: gold middle # sparkles: gold # push: 10
~ valley_complete = true
// Play beacon celebration animation
And then they were gone, carried on beams of light toward their next adventure.
// Return to navigation hub
# picture: none
-> navigation_hub
