// REGION 3: THE CRYSTAL CONSERVATORY (Mom, the Guardian of Harmony)
// Mom is the realm's version of the real Lauren: a big reader who knows the Luminari legends from her books, and a dancer who leads the crystals' song like a performance.
// The Crystal Song turns out to be the song G-Mom sang to Mom as a girl: the first hint of G-Mom's secret.
// Bedimurk slips out of the dome as the boys arrive, and leaves a crystal shard scratched with TOO BRIGHT (his third clue).

VAR crystals_matched = true
VAR song_remembered = true
VAR mom_warned_about_spiders = false

=== region_3_conservatory ===
// --- EXTERIOR: Arrival outside the Conservatory ---
# sound: portal_exit
# music: conservatory 2 # ambience: crystals 2 # room: conservatory_outside_dark # time: day # with: tristan, henry, pipwick # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves before a magnificent glass dome.
Towering crystalline spires stretched toward the sky, catching and refracting what little light remained.
But something was wrong. The crystals, which should have been gleaming with radiant color, were dull and gray.
Tristan: Whoa... it's like a whole castle made out of crystal. # face: surprised
Henry: Yeah, but how come they all look so gray and sad? # face: unsure
Pipwick: Welcome to the Crystal Conservatory, Luminari! # face: happy
Pipwick: Though I must say, it looked a great deal more impressive the last time I was here.
# wear: bedimurk robe # enter: bedimurk # face: bedimurk surprised # face: henry determined # face: pipwick nervous
A side door creaked open, and a hunched figure in a long, dark robe crept out, a paw pressed over its eyes. # picture: bedimurk_conservatory, none # push: 14
Henry: It's HIM! Hey, stop! # face: determined
Henry held his lantern up high. The crystals around the door flickered, and the figure flinched as if it had been splashed with cold water.
# face: bedimurk angry
It hissed, pulled its hood down low, and scurried away into the long shadows behind the dome.
# exit: bedimurk # picture: none
// Bedimurk first ran from Henry's lantern at the Crossroads, after the second region, so not when this is the second.
{ beacons_lit() >= 2:
    Tristan: He ran away from your lantern again, Henry. Just like before. # face: unsure
}
Pipwick: And GOOD riddance! # face: offended
Pipwick: I was, ah, standing guard back here. Behind you. Strategically. # face: nervous
Henry: You were hiding. # face: skeptical
Pipwick: STRATEGICALLY. # face: frustrated
Tristan: Do you think he broke this place too? # face: unsure
Pipwick: I'm afraid so. This place was once full of the most beautiful music. All the crystals used to sing together. # face: sad
Henry: Wait, crystals can sing? # face: surprised
Pipwick: They used to. Now they're completely silent. The whole conservatory has lost its voice.
# sound: lantern_glow
# face: tristan surprised # face: henry surprised
A faint, wobbly hum drifted out of the dome, like an instrument that badly needed tuning.
Tristan: What was THAT? # face: surprised
Pipwick: That's what's left of the crystals' song. It's trying to heal itself, but it can't do it alone. # face: worried
Pipwick: And if the song fades away for good, the hope goes out of the whole realm with it. # face: sad
Henry: Then we'd better help it! Come on! # face: determined
Pipwick: That's the spirit! The Guardian of Harmony is inside. Let's go find her! # face: happy

// --- INTERIOR: Inside the Crystal Conservatory ---
# room: conservatory_inside_dark # with: tristan, henry, pipwick # face: henry neutral # face: pipwick neutral
As they went deeper into the conservatory, they heard a familiar voice.
# sound: humming
# music: stop 1 # wait: 1.0
Someone was humming a gentle tune to a cluster of gray crystals, swaying a little as she hummed, the way a dancer sways when she can't help it.
Henry: Wait... I know that humming... # face: surprised
# enter: mom # face: mom surprised
Henry: MOM! # face: cheering
# sound: portal_exit
# music: heartfelt 2
She spun around, and her eyes went wide.
Mom: Henry! Tristan! # face: surprised
Mom: Oh, come here, both of you! I was hoping you'd get here soon. # face: happy
Mom: I'm just so glad you're safe.
Tristan: Hi, Mom! We're on a quest! # face: smiling
Henry: We're the Luminari, and we're fixing all the lanterns! # face: determined
# face: henry smiling
Mom: Oh, I know all about the Luminari. Don't you know I know everything? # face: skeptical
Mom: Besides, I've read every book of Luminari legends in this realm. Twice. # face: presenting
Tristan: Wait, there are BOOKS about us? # face: surprised
Mom: Well, about the Luminari of long ago. But I think you two are going to earn a brand new one. # face: happy
Pipwick: Guardian Lauren! How wonderful to see you! # face: happy
Pipwick: Your sons are the chosen heroes of the realm, and they've been doing magnificently! # face: proud
Mom: Pipwick! It's been ages! # face: happy
Mom: And you never answer my invitations for tea anymore. # face: frustrated
Pipwick: Respectfully, Guardian, I am a very busy gremlin. # face: nervous
Pipwick: Between guiding the Luminari and keeping the realm in balance, my schedule is simply bursting.
Mom: I'm always proud of my boys. But I want to hear everything! # face: neutral
{ valley_complete:
    Pipwick: They've climbed through giant spiders, blasted dark vines, and solved puzzles that would stump most grown-ups!
- else:
    Pipwick: They've already solved puzzles that would stump most grown-ups!
}
{ valley_complete:
    Mom: I'm sorry. Giant... spiders? # face: surprised
    Tristan: Metal ones! They were kind of gross. # face: neutral
    Henry: They had fangs like the size of my arm! But I wasn't scared. # face: smiling
    Mom: Well, I'm scared enough for all three of us. # face: worried
    Mom: I'm going to have a little chat with your Uncle Ryan about letting you climb into spider territory. # face: skeptical
}
{ clocktower_complete:
    Tristan: And we saw Dad! He was fixing a giant clock. # face: smiling
    Mom: Of course he was. Did he let anybody help him? # face: skeptical
    Henry: Not at first! # face: smiling
    Mom: Yeah, well. That sounds right. # face: shrug
}
Tristan: And we saw Aunt Kayla in a library! # face: smiling
Henry: She's the guardian there, and she knows everything about everything! # face: excited
Mom: Of course your Aunt Kayla is the knowledge guardian. It's a perfect fit! # face: happy
Mom: Oh, I'm so proud of you both. And also terrified. But mostly proud. # face: neutral
Mom: But we can talk about all my mom feelings later. Right now, we have a problem. # face: worried
Tristan: The crystals, right? Pipwick said they used to sing. # face: unsure
Mom: That's right. This used to be the most beautiful place in the whole realm. # face: presenting
Mom: Every crystal held its own note, and when they sang together, it was like the whole room was dancing.
Mom: Then Bedimurk came through. # face: frustrated
Henry: We saw him! He was sneaking out the side door! # face: determined
Mom: He came back? That sneaky raccoon. He ruins everything. # face: frustrated
Mom: You know, the crystals glow brightest when they sing. And the brighter they glowed, the angrier he got.
Mom: He kept one paw over his eyes the whole time, and he scratched at the crystals until they went quiet and dim. # face: worried
Mom: Then he knocked everything over on his way out. I'm still finding muddy pawprints everywhere.
Tristan: Another paw over his eyes... # face: unsure
Henry: So now the crystals are broken? # face: unsure
Mom: Thankfully they're not broken, Henry. Just mixed up. # face: neutral
Mom: It's like a puzzle that got dumped on the floor. All the pieces are still here, they're just in the wrong places.
Tristan: So how do we fix them? # face: smiling
Mom: With light. Crystals sing when sunlight runs through them, and I've been trying to get it to them all by myself, but... # face: neutral
Mom: The whole garden froze over, and the prisms that carry the sunlight got knocked every which way. I really need more hands. # face: frustrated
Henry: We've got hands! Four of them! # face: determined
Tristan: And we're really good at puzzles. Henry beats me at Sleeping Queens all the time. # face: smiling
Henry: That's 'cause you flip the cards too fast and don't pay attention. # face: smiling
Tristan: ...Okay, that's probably true. # face: neutral
Mom: Alright, here's what we need to do. # face: presenting
Mom: The sun-mirrors catch the light and send a beam across the garden floor.
Mom: Turn the glass prisms to bounce that beam onto the frozen flowers, and every flower it touches will bloom.
Mom: If you wake up the whole garden, the crystals will get their colors back. # face: neutral
Pipwick: And here's the clever bit! # face: excited
Pipwick: A flower in bloom bends the light too, so one flower can lead you to the next! # face: happy
Tristan: Okay, this one actually sounds really fun. # face: determined
Mom: I'll be right here cheering you on. And please, PLEASE be careful. # face: worried
Henry: We're always careful, Mom! # face: smiling
Henry: Well... we're SOMETIMES careful. # face: skeptical
The brothers stepped up to the first frozen flower bed, ready for their first challenge.
-> conservatory_match

// --- CRYSTAL MATCH ---
= conservatory_match
# sound: game_start
// Light Bounce plays once this line is read: eight gardens, Tristan and Henry taking turns. It sets crystals_matched.
The first sunbeam slanted across the frozen floor. # game: light_bounce crystals_matched
// CUT (recorded; it was in the present tense): The boys turn prism after prism, and flower after flower opens in the light.
{ crystals_matched: -> conservatory_match_victory | -> conservatory_match_retry }

= conservatory_match_retry
# room: conservatory_inside_dark # with: tristan, henry, mom # face: tristan frustrated
The light flickered out, and the frost crept back over the flowers.
Mom: Oh, so close! The frost is stubborn, but don't you give up! # face: frustrated
Mom: Take a deep breath and try again. You can do this! # face: neutral
    + [Try again!]
        -> conservatory_match
    + [Take a break first]
        The brothers took a moment to study the garden more carefully.
        -> conservatory_match

= conservatory_match_victory
# sound: gem_match
# room: conservatory_inside_dark # with: tristan, henry, mom
The last flower opened, its petals catching the light, and suddenly—
# sound: beacon_activate
# sound: victory
# room: conservatory_outside # with: nobody
A wave of color swept through the conservatory!
# sound: beacon_activate
# room: conservatory_inside # with: tristan, henry, mom # face: henry cheering
The crystals blazed to life, each one glowing with its true, bright color.
Tristan: YES! We did it! # face: cheering
Henry: They're sooo pretty now! # face: excited
Mom: Way to go, guys! Look at that! # face: cheering
# face: tristan unsure
In the new light, Tristan noticed something glinting on the floor. It was a little chip of crystal, covered in deep scratches. # item: crystal_chip # sound: item_pickup 0.5
Tristan: Hey, these scratches aren't just scratches. They're letters. # face: unsure # item: crystal_chip tristan
Tristan: T... O... O... "Too." And this one says "bright." # face: confused
Henry: "Too bright"? But light is good! # face: confused
Tristan: Maybe not for him. He always covers his eyes. # face: unsure
Mom: Hm. That's a very good thing to notice, Tristan. # face: neutral
Tristan tucked the crystal chip into his pouch with the other clues. # item: none
# enter: pipwick
Pipwick: Wonderful! The first layer of harmony is back! # face: happy
# face: mom neutral # face: tristan smiling # face: henry smiling
Pipwick: But, ah... the crystals still aren't singing. # face: worried
Henry: Awww. So there's MORE? # face: skeptical
Mom: Just one more thing, I promise. They have their colors back, but they've forgotten their song. # face: presenting
# sound: humming
A few soft notes chimed from the crystals, slow and unsure, like someone trying to remember how a song goes.
# face: mom surprised
Mom: Wait. I know this song. # face: surprised
Mom: That's the song G-Mom used to sing to me when I was a little girl. This is G-Mom's song! # face: surprised
Henry: G-Mom's song? How do the crystals know it? # face: confused
Mom: I have no idea. # face: shrug
Pipwick: Curious! Very curious! No idea either! Shall we move along? # face: nervous
Tristan: ...Pipwick knows something. # face: skeptical
Mom: Well, whatever the reason, I know every note. So here's what we'll do. # face: presenting
Mom: The crystals will play a little bit of the song, and you two play it right back to them.
Mom: Every time, the song gets a little bit longer, until they remember the whole thing.
Mom: And I'll lead. # face: happy
Mom stepped into the middle of the crystals, lifted her arms like a dancer waiting for the music to begin, and nodded to the boys.
Henry: Okay, I'm ready! # face: determined
Tristan: Let's wake these crystals up. # face: determined
-> conservatory_memory

// --- CRYSTAL MEMORY ---
= conservatory_memory
# sound: game_start
# room: conservatory_inside # with: nobody
// Crystal Song plays once this line is read: five verses, Tristan and Henry taking turns. It sets song_remembered.
The crystals began to glow softly, humming G-Mom's old melody... # game: crystal_song song_remembered
// CUT (recorded; it was in the present tense): The crystals play their notes, and the boys sing them back, one longer song at a time.
{ song_remembered: -> conservatory_victory | -> conservatory_memory_retry }

= conservatory_memory_retry
# room: conservatory_inside # with: tristan, henry, mom # face: tristan frustrated # face: henry confused
The tune wobbled, and the crystals flickered and went quiet again.
Mom: So close! They almost had it! # face: frustrated
Mom: Don't worry, the song is still in there. Let's take it from the top! # face: neutral
    + [Try again!]
        -> conservatory_memory
    + [Take a break first]
        Mom hummed the tune through once more, slowly, and the brothers hummed along until they had it.
        -> conservatory_memory

// --- REGION VICTORY ---
= conservatory_victory
# sound: rhythm_perfect
# room: conservatory_inside # with: tristan, henry, mom
The final note rang out, perfect and clear —
# sound: beacon_activate
# sound: victory
And suddenly, the entire conservatory burst into song!
Every crystal sang at once, their voices weaving together into one huge, beautiful chorus.
Mom couldn't help herself. She twirled across the floor, and every crystal she passed rang out brighter than the last.
# face: henry cheering
Tristan: LISTEN TO THAT! # face: cheering
Henry: Mom, you're DANCING! # face: excited
Mom: Of course I'm dancing! How could anybody not dance to this? # face: cheering
# enter: pipwick
Pipwick: Magnificent! The Crystal Beacon is singing again! # face: happy
High above, the Crystal Beacon blazed with brilliant light, and its song echoed across the whole realm.
-> conservatory_conclusion

// --- REGION CONCLUSION ---
= conservatory_conclusion
# with: tristan, henry, mom, pipwick # face: mom neutral # face: tristan smiling # face: henry smiling # face: pipwick proud
Mom pulled both boys into a long, warm hug, and her eyes were shining.
Mom: I am so, so proud of you both. # face: happy
Mom: You've grown up so much. You're real heroes now.
Tristan: It's because we stick together. Then we can do anything. # face: neutral
Henry: Yeah! Nobody can stop us. # face: determined
Mom: You proved that today. # face: neutral
{ valley_complete && not clocktower_complete:
    Mom: But please, when you see your father, don't tell him about the giant spiders. # face: worried
    Tristan: Why not? # face: confused
    Mom: Because he'll want to go find out how giant metal spiders work, and he'll try to take one apart. # face: skeptical
    Henry: Dad would LOVE giant metal spiders. # face: smiling
    Tristan: He'd want to fix one up and keep it in the garage. # face: smiling
    Mom: That's exactly what I'm afraid of. # face: shrug
    ~ mom_warned_about_spiders = true
- else:
    Mom: Just promise me you'll be careful out there. I worry about you both. # face: worried
}
{ beacons_lit() < 3:
    Pipwick: Time to move on, Luminari! More beacons need your help! # face: happy
- else:
    // The fourth lantern: only the Skybridge is left.
    Pipwick: Time to move on, Luminari! # face: happy
}
Mom: Go save the rest of the realm, Sheehan boys. # face: presenting
Mom: And whatever happens out there, look after each other, okay?
Tristan: We will, Mom. We've got this. # face: smiling
Mom: I know you do. # face: happy
After one last hug, the boys turned to Pipwick.
# sound: lantern_glow
Pipwick held out his lantern, burning brighter now with the Crystal Conservatory's light.
Henry: Wait, Mom! Will you sing G-Mom's song one more time? # face: smiling
Mom smiled and began to sing, and all around her, the crystals sang along.
Tristan: Ready? # face: determined
Henry: Ready! # face: determined
# sound: magic_shimmer
Together, the brothers placed their hands on the lantern.
# sound: portal_enter
The song swelled around them as light filled the conservatory.
Mom: I love you both! Be safe! # face: waving
# sound: beacon_activate
# with: nobody # picture: lantern_light # flash: gold # burst: gold middle # sparkles: gold # push: 10
~ conservatory_complete = true
And then they were gone, carried on beams of light toward their next adventure.
Behind them, the Crystal Conservatory went on singing, bright and clear.
# picture: none
-> navigation_hub
