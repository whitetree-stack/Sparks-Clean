// Act 1: The Messenger in the Night
// Tristan and Henry's bedroom, then the Lantern Realm.

=== prologue ===
// Ryan's opening film. Until it is in, clips/story/opening_film is a short stand-in card and the bedroom scene plays on.
The opening film plays. # clip: opening_film # silent
# room: bedroom # time: night # with: nobody # wear: tristan pajamas # wear: henry pajamas
# music: bedroom_soft_loop 1 # ambience: rain 1 # wait: 3
A soft rain pattered against the window, where a little glass crystal from G-Mom hung on a string.
The hum of a faraway thunderstorm filled the quiet little room.
# with: tristan, henry # face: tristan sleepy # face: henry sleepy # picture: bed_wide
Two brothers lay in their beds, drifting off to sleep.
They listened to the wind blow through the trees outside.
Tristan: Hey, Henry... are you asleep? # wait: 1 # picture: bed_tristan
Henry: I was, until you woke me up. # picture: bed_henry
Tristan: Okay, but I have to know. If five hippogriffs fought one dragon, who would win? # picture: bed_tristan
Henry: The hippogriffs, duh. That's easy. # face: happy # picture: bed_henry_happy
Tristan: No way! The dragon would just breathe fire on them, FWOOSH, and then they'd be five roasted hippogriffs. # picture: bed_tristan_happy
Henry: But there's FIVE of them, and they'd all go peck, peck, peck at it! # picture: bed_henry_happy
Tristan: Dragon scales are like armor. They'd just bounce right off. # face: happy # picture: bed_tristan_happy
Henry: Then they'd bite its wings so it can't fly anymore, and then the hippogriffs win! # picture: bed_henry_happy
Tristan: Yeah, but dragons are super smart. They would be expecting that. # picture: bed_tristan_happy
Henry: Well, hippogriffs are smart too, and they never, ever give up. # face: happy # picture: bed_henry_happy
Tristan: Oh yeah, and dragons give up all the time! # picture: bed_tristan_happy
# face: tristan laughing # face: henry laughing # picture: bed_wide_laughing
They laughed softly, the kind of sleepy laughter that only happens right before drifting off.
Henry: Hippogriffs would cook that dragon. # face: sleepy # picture: bed_henry
Tristan: The dragon would LITERALLY cook those hippogriffs. # face: sleepy # picture: bed_tristan
-> thunder

= thunder
// thunder (close)
// The flash is the cut: the pictures in bed come down, and the boys are up on their feet.
# sound: thunder # music: bedroom_storm 1 # flash: white 0.9 # shake: 0.7 # picture: none
# wait: 0.5 # face: tristan surprised # face: henry surprised
Henry: Whoa, did you hear that one?
Tristan: It sounded like it hit the house!
The crystal flashed on the windowsill, bright blue, though the lightning had already gone.
# face: tristan scared # face: henry scared # burst: blue middle 0.5 # sparkles: blue 0.4
A swirling blue light materialized just inside their window.
Henry: Tristan, what is that?!
Tristan: I don't know! I've never seen anything like it!
# enter: pipwick # face: pipwick frustrated # face: henry worried # flash: white 0.6 # smoke: blue pipwick
A burst of blue smoke and the smell of cinnamon filled the room — followed by a squeaky voice in distress.
-> pipwick_arrives

= pipwick_arrives
Pipwick: Oh dear heavens and half-lit lanterns! Wrong coordinates again! # music: prologue 2
Pipwick: Terribly sorry, young citizens! I appear to have... ah... misfired my landing spell! # face: nervous
Tristan: What the-?!
Henry: It's a goblin! # face: worried
Pipwick: Goblin? GOBLIN!? # face: offended
Pipwick: I'll have you know, I am *Pipwick Lanternfirth*, certified Messenger of the Lantern Realm, eighth rank, silver class, and— # face: frustrated
Tristan: What are you even TALKING about?!
Pipwick: Ah, yes, there it is, your faces! The resemblance is undeniable. # face: excited
Pipwick: Two boys. One with red-blonde hair, the other brown. Each with courageous, intelligent eyes!
Pipwick: Yes, yes, the *Luminari!*
Tristan: The Lumi-what-ee? # face: confused
Henry: Did he just say my eyes look smart? # face: confused
Pipwick: Indeed! You are prophesied saviors of my world. The Great Beacon has almost been extinguished, and our realm will perish if it's not restored. # face: proud
Pipwick: You were meant to receive this message through the proper channels, but time, alas, is not on our side. # face: sad
-> questions

// Ask Pipwick anything; once every question is asked, the story moves on.
= questions
* [Wait, this is a dream, right?]
    Tristan: This has to be a dream, right? Talking goblins aren't even real.
    Pipwick: Gremlin. # face: frustrated
    Pipwick: And it is absolutely not a dream. You're perfectly conscious. Well, moderately. # face: proud
    -> questions
* [What's a Great Beacon?]
    Tristan: What's a Great Beacon? Is it like a lighthouse or something?
    Pipwick: The most important! It's the heart of our realm — a light that keeps shadows from devouring the skies! # face: proud
    -> questions
* [You sure you got the right kids?]
    Tristan: Are you sure you've got the right kids? We're not even allowed to use matches.
    Pipwick: Quite sure! I triple-checked the constellation coordinates. And your freckles match the prophesied profile exactly! # face: proud
    -> questions
* -> the_lantern

= the_lantern
Pipwick: Now, I mustn't waste any more time — darkness is already on my trail. # face: worried
Henry: Wait, what darkness? # face: confused
Pipwick: Bedimurk. A raccoon in a robe who hates the light more than anything. He's been snuffing out lanterns all over the realm. # face: frustrated
Pipwick: And he would very much like to snuff out mine. So I must— # face: nervous
# burst: gold pipwick 0.6
The lantern in Pipwick's hand flickered, swelling with a warm gold light.
Henry: Whoa, it's glowing! # face: surprised
Tristan: What's it doing? Is it supposed to do that? # face: surprised
Pipwick: Oh, it's perfectly safe! # face: proud
# face: henry reaching
Pipwick: This is really a very harmless tool.
Pipwick: As long as nobody touches it—
# shake: 0.5
Henry reached out and grabbed the lantern.
# picture: lantern_light # face: pipwick worried # flash: gold 0.7 # push: 12
The glow brightened, spilling across the room like liquid sunlight.
Pipwick: No! Wait! It's not—!
In an instant, the light engulfed them all.
# picture: none # with: nobody # music: stop 1 # ambience: stop 1
# sound: magic_whoosh
The world stretched, twisted, and turned inside out.
-> the_realm

= the_realm
# room: realm_vista # time: day # wear: tristan armor # wear: henry armor # face: pipwick neutral # music: realm_reveal 2 # ambience: wind_high 2
When the light faded, the boys were no longer in their room.
They found themselves in a strange land beneath an enormous sky. Mountains drifted like islands. Ancient structures stood proudly amongst cascading sky waterfalls.
# with: pipwick
Pipwick: There it is, my brave young companions — the Great Beacon. Heart of the Lantern Realm. # face: proud
Pipwick: Once, its light filled every corner of this world. It kept the stars bright, the dreams alive, and the shadows asleep.
Pipwick: But now the Beacon weakens. Five guardian lanterns, each tied to a pillar of the realm's harmony, have started to go dark. # face: sad
Pipwick: Without them, the Beacon cannot hold against the dark that creeps from the edges of unlit space.
-> armor

= armor
# room: realm_closeup # with: henry, tristan, pipwick # face: tristan confused # face: henry neutral # face: pipwick neutral
Tristan: This all seems important, but uhh... why am I wearing armor?
Henry: Me too! Look, I have armor too! # face: excited
Pipwick: Ah, yes! The outfits! A necessary precaution. You see, in this realm, danger lurks around every corner. # face: excited
-> attire_questions

= attire_questions
* [Where did these outfits come from?]
    Henry: But where did all this armor come from? # face: confused
    Pipwick: This is the manifestation of your heroic destinies! The realm has... equipped you accordingly. # face: proud
    -> attire_questions
* [How do we get back home?]
    Henry: So how do we get back home? # face: unsure
    Pipwick: Oh... you can't. Not yet, at least. # face: nervous
    Tristan: Wait, you mean we're *stuck here?!* # face: surprised
    Pipwick: Temporarily. Until we save the world, yes. # face: worried
    -> attire_questions
* [Do we really have to save the world?]
    Henry: We have to save the whole entire world? # face: unsure
    Pipwick: Yes, precisely! No time to waste! The Great Beacon must be restored, and you two are the only ones who can do it. # face: excited
    Tristan: That sounds like a really big job. # face: unsure
    -> attire_questions
* -> the_plan

= the_plan
Tristan: Okay, so what do we do first? # face: unsure
Pipwick: You must find each lantern, mend what's broken, and rekindle its flame. # face: proud
Pipwick: Only then will the Beacon's heart burn bright enough to restore balance.
Henry: Five whole lanterns? My legs are gonna get so tired. # face: unsure
Tristan: It'll be okay, Henry. We walk all the time.
Pipwick: Oh, thankfully the walking will be kept to a minimum. # face: nervous
Pipwick: Each lantern possesses the ability to teleport you to the next region!
Pipwick: So you won't have to trek across the entire realm. # face: happy
Tristan: But how will we know where to go? # face: surprised
Pipwick: You will not be alone! Each lantern is watched over by a guardian, and you'll know every one of them. # face: proud
Pipwick: The realm borrows its guardians from the people who love you most. Their light shines here as a sort of reflection from your world.
Tristan: People we know are here too? # face: surprised
Pipwick: In a manner of speaking. They'll know you the moment they see you, but they are just projections of their true selves, not the real thing. # face: nervous
Henry: So... basically they're ghosts. That's kind of creepy.
Pipwick: Touching and ethereal, my boy, not creepy! Language matters! # face: excited
The group paused, taking in the gravity of the situation.
Henry: Okay, I'm in. Let's save the world! # face: determined
Tristan: Me too. We'll do it together. # face: determined
Pipwick: Splendid! # face: excited
Pipwick: Now, first things first—
# face: tristan surprised # face: henry surprised # picture: lantern_light # flash: gold # sparkles: gold # shake: 0.4 # push: 10
The lantern flickered again, pulling them into the void.
Tristan: Whoa, here we go! # face: unsure
And so, their adventure began.
# picture: none
-> region_1_library
