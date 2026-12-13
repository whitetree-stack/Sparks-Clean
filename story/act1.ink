// Act 1: The Messenger in the Night
// Tristan and Henry's bedroom, then the Lantern Realm.

=== prologue ===
# room: bedroom # time: night # with: nobody # wear: tristan pajamas # wear: henry pajamas
# music: bedroom_soft_loop 1 # ambience: rain 1 # wait: 3
A soft rain pattered against the window, where a little glass crystal from G-Mom hung on a string.
The hum of a faraway thunderstorm filled the quiet little room.
# with: tristan, henry # face: tristan sleepy # face: henry sleepy
Two brothers lay in their beds, drifting off to sleep.
They listened to the wind blow through the trees outside.
Tristan: Hey, Henry... you asleep? # wait: 1
Henry: I was... but not anymore.
Tristan: I've been thinking. Five hippogriffs against one dragon. Who wins?
Henry: The hippogriffs. Easy. # face: happy
Tristan: No way. The dragon breathes fire. One blast and that's five roasted hippogriffs.
Henry: Five of them, Tristan. They'd come at it from every side. Beaks, claws, the works.
Tristan: Dragon scales are like armor. Beaks would just bounce off. # face: happy
Henry: Then they go for the wings. No wings, no flying. Hippogriffs win.
Tristan: A dragon would see them coming from a mile away. Dragons are smart.
Henry: Hippogriffs are proud. They never give up. # face: happy
Tristan: That's not a strategy, that's a personality.
# face: tristan laughing # face: henry laughing
They laughed softly, the kind of sleepy laughter that only happens right before drifting off.
Henry: Ask me again in the morning. Still hippogriffs. # face: sleepy
Tristan: Dragon. # face: sleepy
-> thunder

= thunder
// SOUND: thunder (close). EFFECT: white flash and screen shake.
# wait: 0.5 # face: tristan surprised # face: henry surprised
Henry: Whoa... that one was close.
Tristan: That sounded like it hit the house!
G-Mom's crystal flashed on the windowsill, bright blue, though the lightning had already gone.
// EFFECT: a swirling blue magic orb appears by the window.
# face: tristan scared # face: henry scared
A swirling blue light materialized just inside their window.
Henry: Tristan, what is that?!
Tristan: I... I don't know!
// EFFECT: white flash, then blue smoke.
# enter: pipwick # face: pipwick frustrated # face: henry worried
A burst of blue smoke and the smell of cinnamon filled the room — followed by a squeaky voice in distress.
-> pipwick_arrives

= pipwick_arrives
Pipwick: Oh dear heavens and half-lit lanterns! Wrong coordinates again!
Pipwick: Terribly sorry, young citizens! I appear to have... ah... misfired my landing spell! # face: nervous
Tristan: What the—
Henry: It's a goblin! # face: worried
Pipwick: Goblin? GOBLIN!? # face: offended
Pipwick: I'll have you know, I am *Pipwick Lanternfirth*, certified Messenger of the Lantern Realm, eighth rank, silver class, and— # face: frustrated
Tristan: What are you TALKING about?!
Pipwick: Ah, yes, there it is, your faces! The resemblance is undeniable. # face: excited
Pipwick: Two boys. One with red-blonde hair, the other brown. Each with courageous, intelligent eyes!
Pipwick: Yes, yes, the *Luminari!*
Tristan: The what now? # face: confused
Henry: Did he just call me eyes smart? # face: confused
Pipwick: Indeed! You are prophesied saviors of my world. The Great Beacon has almost been extinguished, and our realm will perish if it's not restored. # face: proud
Pipwick: You were meant to receive this message through the proper channels, but time, alas, is not on our side. # face: sad
-> questions

// Ask Pipwick anything; once every question is asked, the story moves on.
= questions
* [Wait, this is a dream, right?]
    Tristan: Wait, this is a dream, right? Henry, tell me I'm not talking to a goblin with manners.
    Pipwick: Gremlin. # face: frustrated
    Pipwick: And absolutely not. You're perfectly conscious. Well, moderately. # face: proud
    -> questions
* [What's a Great Beacon?]
    Tristan: What's a Great Beacon? Sounds important.
    Pipwick: The most important! It's the heart of our realm — a light that keeps shadows from devouring the skies! # face: proud
    -> questions
* [You sure you got the right kids?]
    Tristan: You sure you've got the right kids? We aren't even allowed to have matches.
    Pipwick: Quite sure! I triple-checked the constellation coordinates. And the freckles! # face: proud
    -> questions
* -> the_lantern

= the_lantern
Pipwick: Now, I mustn't waste any more time — darkness is already on my trail. # face: worried
Henry: What darkness? # face: unsure
Pipwick: Bedimurk! A raccoon in a robe who hates the light more than anything. He's been snuffing out lanterns all over the realm. # face: frustrated
Pipwick: And he would very much like to snuff out mine. So I must— # face: nervous
// EFFECT: the lantern swells with golden light.
The lantern in Pipwick's hand flickered, swelling with a warm gold light.
Henry: Whoa... it's glowing! # face: surprised
Tristan: What's it doing? # face: surprised
Pipwick: Oh, it's perfectly safe! # face: proud
# face: henry reaching
Pipwick: This is really a very harmless tool.
Pipwick: As long as nobody touches it—
// EFFECT: screen shake.
Henry reached out and grabbed the lantern.
# picture: lantern_light # face: pipwick worried
The glow brightened, spilling across the room like liquid sunlight.
Pipwick: No! Wait! It's not—!
In an instant, the light engulfed them all.
# picture: none # with: nobody # music: stop 1 # ambience: stop 1
// SOUND: whoosh
# clip: tunnel
The world stretched, twisted, and turned inside out.
-> the_realm

= the_realm
# room: realm_vista # time: day # wear: tristan armor # wear: henry armor # face: pipwick neutral
When the light faded, the boys were no longer in their room.
They found themselves in a strange land beneath a violet sky. Mountains drifted like islands. A giant moon glowed above.
# with: pipwick
Pipwick: There it is, my brave young companions — the Great Beacon. Heart of the Lantern Realm. # face: proud
Pipwick: Once, its light filled every corner of this world. It kept the stars bright, the dreams alive, and the shadows asleep.
Pipwick: But now the Beacon weakens. Five guardian lanterns, each tied to a pillar of the realm's harmony, have started to go dark. # face: sad
Pipwick: Without them, the Beacon cannot hold against the dark that creeps from the edges of unlit space.
-> armor

= armor
# room: realm_closeup # with: henry, tristan, pipwick # face: tristan confused # face: henry neutral # face: pipwick neutral
Tristan: Quick question - why am I wearing armor?
Pipwick: Ah, yes! The outfits! A necessary precaution. You see, in this realm, danger lurks around every corner. # face: excited
-> attire_questions

= attire_questions
* [Where did these outfits come from?]
    Henry: But where did it come from? # face: confused
    Pipwick: This is the manifestation of your heroic destinies! The realm has... equipped you accordingly. # face: proud
    -> attire_questions
* [How do we get back home?]
    Henry: How do we get back home? # face: unsure
    Pipwick: Oh, you can't. Not yet, at least. # face: nervous
    Tristan: You mean we're *stuck here?!* # face: surprised
    Pipwick: Temporarily. Until we save the world, yes. # face: worried
    -> attire_questions
* [Do we really have to save the world?]
    Henry: You're saying we have to save the world...? # face: unsure
    Pipwick: Yes, yes! No time to waste! The Great Beacon must be restored, and you two are the only ones who can do it! # face: frustrated
    Tristan: Oh boy. # face: unsure
    -> attire_questions
* -> the_plan

= the_plan
Tristan: So, what do we do? # face: unsure
Pipwick: You must find each lantern, mend what's broken, and rekindle its flame. # face: proud
Pipwick: Only then will the Beacon's heart burn bright enough to restore balance.
Henry: Five lanterns...? That's a lot of walking. # face: unsure
Tristan: Better than staying here till the world breaks apart.
Henry: If that's even really going to happen.
Pipwick: Oh, thankfully the walking will be kept to a minimum. # face: nervous
Pipwick: Each lantern possesses the ability to teleport you to the next region!
Pipwick: So you won't have to trek across the entire realm. # face: happy
Tristan: But... how will we know where to go? # face: surprised
Pipwick: You will not be alone! Each lantern is watched over by a guardian, and you'll know every one of them. # face: proud
Pipwick: The realm borrows its guardians from the people who love you most. Their light shines here while they sleep.
Tristan: So our family's out there too? # face: surprised
Pipwick: In a manner of speaking. They'll know you the moment they see you. But when they wake up at home, they won't remember a thing. # face: nervous
Henry: That sounds... kinda creepy.
Pipwick: Touching and ethereal, my boy, not creepy! Language matters! # face: excited
The group paused, taking in the gravity of the situation.
Henry: I'm in. # face: determined
Tristan: Yeah, me too. Let's do this. # face: determined
Pipwick: Splendid! # face: excited
Pipwick: Now, first things first—
// EFFECT: magic spiral and light burst, screen shake.
# face: tristan surprised # face: henry surprised # picture: lantern_light
The lantern flickered again, pulling them into the void.
Tristan: Oh great. # face: unsure
And so, their adventure began.
# picture: none
-> region_1_library
