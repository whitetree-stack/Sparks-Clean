// Act 1: The Messenger in the Night
// Tristan and Henry's bedroom, then the Lantern Realm.

=== prologue ===
// Ryan's opening film: the bedtime scene, the storm, Pipwick's arrival, the lantern and the title. The story picks up
// in the realm. The film has its own sound, so the menu's music stops first.
# music: stop 1 # ambience: stop 1 # with: nobody # picture: none
The opening film plays. # clip: opening_film # silent
-> the_realm

= the_realm
# room: realm_vista # time: day # wear: tristan armor # wear: henry squire # face: pipwick neutral # music: realm_reveal 2 # ambience: wind_high 2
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

// The first two were asked in the bedroom until the film took its place.
= attire_questions
* [Wait, this is a dream, right?]
    Tristan: This has to be a dream, right? Talking goblins aren't even real. # face: confused
    Pipwick: Gremlin. # face: frustrated
    Pipwick: And it is absolutely not a dream. You're perfectly conscious. Well, moderately. # face: proud
    -> attire_questions
* [You sure you got the right kids?]
    Tristan: Are you sure you've got the right kids? We're not even allowed to use matches. # face: unsure
    Pipwick: Quite sure! I triple-checked the constellation coordinates. And your freckles match the prophesied profile exactly! # face: proud
    -> attire_questions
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
