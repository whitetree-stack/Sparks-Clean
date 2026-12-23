// The Crossroads: after the library, the boys choose the valley, the conservatory and the clocktower in any order.
// After the second lantern, Bedimurk blocks the road for a moment: the boys' only face-to-face meeting with him before the finale.
// After the third, Pipwick admits he hid from Bedimurk instead of guarding the lanterns.
// Once all four lanterns are lit, the way to the Eternal Skybridge opens.
// The Ren'Py version also has an arcade for replaying minigames; that comes back when the minigames are rebuilt.

VAR library_complete = false
VAR valley_complete = false
VAR conservatory_complete = false
VAR clocktower_complete = false

=== function beacons_lit() ===
~ return library_complete + valley_complete + conservatory_complete + clocktower_complete

=== navigation_hub ===
{ beacons_lit() >= 4: -> finale | -> choose }

= choose
# room: crossroads # time: day # with: tristan, henry, pipwick # face: pipwick happy # face: tristan neutral # face: henry neutral # music: hub 2 # ambience: forest 2
{ beacons_lit():
- 1:
    Pipwick: Wonderful work in the library, Luminari! # face: happy
    Pipwick: Welcome to the Crossroads. Every road in the realm starts right here.
    Henry: There are so many ways to go... # face: excited
    Pipwick: Three of these roads lead to lanterns that have gone dark, and you can go in whatever order you like. # face: proud
- 2:
    -> bedimurk_on_the_road
- 3:
    -> pipwick_confesses
- else:
    Pipwick: Only one lantern left before the Skybridge! # face: happy
}
-> pick_a_road

= pick_a_road
Pipwick: So, where should we go next? # face: proud
+ {not valley_complete} [The Ironwood Valley (Uncle Ryan)]
    Pipwick: To the valley we go! Hold on tight!
    -> travel(-> region_2_valley)
+ {not conservatory_complete} [The Crystal Conservatory (Mom)]
    Pipwick: To the conservatory! Let's go help those crystals sing again!
    -> travel(-> region_3_conservatory)
+ {not clocktower_complete} [The Celestial Clocktower (Dad)]
    Pipwick: To the clocktower! Time to go fix time itself!
    -> travel(-> region_4_clocktower)

// --- After the second lantern: Bedimurk, face to face ---
= bedimurk_on_the_road
Pipwick: Two lanterns shining bright! Can you feel it? The whole realm is waking up! # face: excited
The signposts at the Crossroads glowed a little warmer than before, and the road under their feet sparkled.
Henry: It's way brighter here now! # face: excited
# face: tristan unsure
Then a long shadow fell across the road.
# wear: bedimurk robe # enter: bedimurk # face: bedimurk arms-crossed # face: pipwick nervous # face: henry determined # music: sneaky 1 # push: 14
A raccoon in a midnight-blue robe stood in the middle of the path, squinting hard, with one paw held up against the glow. # picture: bedimurk_crossroads, none
Pipwick: Eep! # face: nervous
Pipwick ducked behind Henry so fast that his satchel spun around. # picture: none
Bedimurk: So. You're the ones lighting everything up. # face: arms-crossed
Henry stepped right up in front of everybody and held his lantern high.
Henry: Yeah, we are! And we're gonna light up ALL of them! # face: determined
Bedimurk looked from Henry to Tristan, and back again.
Bedimurk: Two of you. Of course there's two of you. # face: sad
Bedimurk flinched away from the lantern and pulled his hood down low. # face: bedimurk surprised
Bedimurk: Of course you are. Everybody just LOVES the light. # face: angry
Bedimurk: Did anybody ever stop and ask if everyone likes it this bright? # face: sad
# face: tristan unsure
For a moment, nobody said anything.
Tristan: ...Does it hurt your eyes? # face: unsure
# face: bedimurk surprised
Bedimurk looked at Tristan, and for just a second, he didn't look angry at all.
Bedimurk: I don't need to answer your questions! # face: angry
# exit: bedimurk # music: hub 3
He spun around, robe swishing, and vanished into the shadows between the signposts.
Henry: Hey! Get back here! # face: frustrated
Tristan: Did you see his face, Henry? He looked kind of sad. # face: unsure
Henry: He looked kind of mean. # face: skeptical
Tristan: Maybe he's mean because he's sad... # face: unsure
Pipwick: Is he gone? Is he really gone? # face: nervous
Henry: Yes Pipwick, you can come out now. # face: smiling
Pipwick: I was never IN, thank you very much. I was simply... standing behind you. Very bravely. # face: offended
-> pick_a_road

// --- After the third lantern: Pipwick's confession ---
= pipwick_confesses
Pipwick: Three lanterns! Just one more, and then... # face: happy
# face: pipwick sad
Pipwick stopped. He sat down on the edge of the road and turned his little lantern around and around in his hands.
Henry: Pipwick? What's wrong? # face: unsure
Pipwick: Luminari, may I tell you something? I haven't been entirely honest with you. # face: sad
Pipwick: Looking after the lanterns was MY job. Messenger of the Lantern Realm, eighth rank, silver class. That's me.
Pipwick: And the very first night Bedimurk came, I hid. In a broom cupboard. All night long.
Pipwick: When I told you darkness was on my trail, what I meant was that I've been running away from him ever since. # face: worried
Tristan: So that's why you always stand behind us. # face: unsure
Pipwick: ...Strategically. Yes. # face: sad
Henry: You were just scared, Pipwick. That's okay. # face: smiling
Henry: Everybody gets scared sometimes. Even me! Well, not very much. But sometimes!
Tristan: And you still came and found us, all by yourself. That was really brave. # face: smiling
Pipwick: You... you really think so? # face: sad
Tristan: You crash-landed in our bedroom in the middle of a thunderstorm. That's super brave. # face: laughing
Pipwick sniffed, wiped his nose on his sleeve, and stood back up as tall as a very short gremlin can stand.
Pipwick: Right. Well. Thank you, Luminari. # face: proud
Pipwick: And the next time Bedimurk shows up, I'll stand beside you. Not behind you. BESIDE you. # face: proud
Henry: Pinky promise? # face: smiling
Pipwick: Indeed, pinky promise. # face: happy
-> pick_a_road

// --- All four lanterns lit ---
= finale
# room: crossroads # time: day # with: tristan, henry, pipwick # face: pipwick happy # face: tristan neutral # face: henry neutral # music: hub 2 # ambience: forest 2
Pipwick: Luminari, you did it! # face: excited
Pipwick: All four lanterns are lit, and every single one is shining! # face: proud
Henry: Let's gooo! # face: cheering
Pipwick: But we're not finished yet. Bedimurk has gone to the Eternal Skybridge. # face: worried
Pipwick: He's trying to put out the very last light in the realm, the Great Beacon itself.
Tristan held his clue pouch tight. The cracked goggles, the scrap of robe, the crystal chip, the acorn caps on their string. # item: goggles robe_scrap crystal_chip acorn_caps tristan
Tristan: Pipwick, I think I know why he's doing all this. # face: unsure
Pipwick: Then you'll get to tell him yourself, because that's exactly where we're going. # face: proud # item: none
Pipwick: Are you ready? # face: neutral
-> ready

= ready
+ [We're ready! Let's go!]
    Henry: Let's go finish this! # face: determined
    Tristan: Together. # face: determined
    Pipwick: That's the spirit! To the Eternal Skybridge! # face: proud
    Pipwick's lantern blazed with the light of all four lanterns at once.
    This was it. The very last journey.
    -> region_5_skybridge
+ [Can we get ready for a minute first?]
    Pipwick: Of course! Take all the time you need. # face: happy
    Pipwick: Just say the word when you're ready.
    -> ready

=== travel(-> region) ===
# picture: lantern_light # sparkles: gold 0.5 # push: 8
Pipwick's lantern glowed bright, and the world dissolved into light...
# picture: none
-> region
