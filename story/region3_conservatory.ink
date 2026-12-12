// REGION 3: THE CRYSTAL CONSERVATORY (Mom, the Guardian of Harmony)

VAR crystals_matched = true
VAR song_remembered = true

=== region_3_conservatory ===
// --- EXTERIOR: Arrival outside the Conservatory ---
// SOUND: portal_exit
# music: conservatory 2 # ambience: crystals 2 # room: conservatory_outside_dark # time: day # with: tristan, henry, pipwick # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves before a magnificent glass dome.
Towering crystalline spires stretched toward the sky, catching and refracting what little light remained.
But something was wrong. The crystals, which should have been gleaming with radiant color, were dull and gray.
Tristan: Whoa...
Tristan: It's like a whole castle made of crystals...
Henry: Yeah... but why do they look so... dead?
Pipwick: Welcome to the Crystal Conservatory, Luminari! # face: happy
Pipwick: Though I must say... it looked much more impressive the last time I was here.
Pipwick: The Guardian of Harmony tends to the crystals within. She'll know what's happened.
Tristan: Let me guess... another beacon problem?
Pipwick: I'm afraid so. The Crystal Beacon has been corrupted. # face: offended
Pipwick: This place was once filled with beautiful music. The crystals would sing in perfect harmony. # face: frustrated
Henry: The crystals can sing? # face: unsure
Pipwick: They used to. Now they're completely silent. The conservatory has lost its voice. # face: sad
// SOUND: lantern_glow
# face: tristan surprised # face: henry surprised
A faint, discordant hum echoed from within the dome, like an instrument badly out of tune.
Tristan: What was THAT?
Pipwick: The last remnants of the crystal's song. It's trying to heal itself, but... # face: worried
Pipwick: Without help, the conservatory will fall completely silent. And when that happens... # face: frustrated
Henry: Something bad, right? It's always something bad. # face: skeptical
Pipwick: Well, yes. The realm's emotional balance is tied to the crystal's harmony. # face: nervous
Pipwick: If the song dies, so does hope itself. # face: offended
Tristan: No pressure or anything. # face: neutral
Pipwick: But fear not! The Guardian of Harmony is inside. Let's find her! # face: happy
// --- INTERIOR: Inside the Crystal Conservatory ---
# room: conservatory_inside_dark # with: tristan, henry, pipwick # face: henry neutral # face: pipwick neutral
As they ventured deeper into the conservatory, they heard a familiar voice.
// SOUND: humming
# music: stop 1 # wait: 1.0
Someone was humming a gentle melody, trying to coax life from a cluster of gray crystals.
Henry: Wait... that sounds like...
# enter: mom # face: mom surprised
Henry: MOM! # face: cheering
// SOUND: portal_exit
# music: lauren 2
A woman appeared before them, her eyes widening in disbelief.
Mom: Henry! Tristan!
Mom: I was hoping you'd be here soon! # face: neutral
Mom: I'm so glad you're safe.
Tristan: Hi Mom! We're on a quest! # face: smiling
Henry: We're the Luminari! We've already restored some! # face: determined
# face: henry smiling
Mom: Oh, I know all about the Luminari. Don't you know I know everything? # face: skeptical
Pipwick: Guardian Lauren! It's wonderful to see you! # face: happy
Pipwick: Your sons are the chosen heroes of the realm. They've been doing magnificently! # face: proud
Mom: Oh, Pipwick! It's been ages since I've seen you. # face: neutral
Mom: You never respond to my invitations for tea anymore. # face: frustrated
Pipwick: Respectfully, Guardian, I am quite a busy gremlin. # face: nervous
Pipwick: Between guiding the Luminari and managing the realm's emotional balance, my schedule is rather full.
Pipwick: But you should be proud of your sons. They've accomplished quite a lot. # face: proud
Mom: I'm always proud of Henry and Tristan. But I would love to hear more about their adventures. # face: neutral
{ valley_complete:
    Pipwick: They've faced giant spiders, dark vines, and puzzles that would stump most adults!
- else:
    Pipwick: They've already proven themselves with puzzles that would stump most adults!
}
Mom: ...
{ valley_complete:
    Mom: You faced giant spiders?
    Tristan: Metal ones. They were pretty gross. # face: neutral
    Henry: I just know I'm gonna have nightmares about the clicking sounds. # face: skeptical
    Mom: ... # face: frustrated
    Mom: I am going to have a word with your uncle about letting you climb into spider territory. # face: neutral
}
Tristan: We met Aunt Kayla! Well, sort of. # face: skeptical
Henry: She was a light memory version. It was weird but cool. # face: smiling
Mom: I'm so proud of you both. And also terrified. But also still proud.
Mom: But we can talk about the complexity of a mother's feelings later. Right now, we have a problem.
Tristan: The crystals, right? Pipwick said they used to sing. # face: unsure
Mom: That's right. The Crystal Conservatory was once the most beautiful place in all the realm. # face: skeptical
Mom: Every crystal held a note, and together they created a perfect harmony.
Mom: But the darkness came and scattered the harmony. Now the crystals are jumbled and confused. # face: frustrated
Tristan: Let me guess. Bedimurk. # face: neutral
Mom: That awful raccoon, yes. He came through here with earplugs stuffed in his ears.
Mom: He said the singing gave him headaches. Can you believe that?
Mom: He scratched the crystals with his claws until they couldn't hold a tune anymore.
Mom: Then he knocked things over everywhere. I'm still finding muddy pawprints in some spots.
Henry: And that broke the music? # face: unsure
Mom: Think of it like... a puzzle that's been dumped on the floor. # face: neutral
Mom: All the pieces are still here, but they're in the wrong places. # face: frustrated
Mom: The crystals need to be re-tuned. Right now they are out of harmony.
Tristan: So how do we tune them? # face: smiling
Mom: With light. Crystals sing when sunlight runs through them. I've been trying to do it myself, but... # face: neutral
Mom: The whole garden froze, and the prisms that carried the sunlight were knocked every which way. I need more hands. # face: frustrated
Henry: We've got hands! Four of them! # face: determined
Tristan: We're great at puzzles. Henry beats me at Sleeping Queens all the time.
Henry: It's because you flip the cards too fast and don't pay attention. # face: smiling
Tristan: ...That's probably true. # face: neutral
Mom: Alright, here's what we need to do. # face: presenting
Mom: The sun-mirrors catch the light and send a beam across the garden floor.
Mom: Turn the glass prisms to bounce that beam onto the frozen flowers. Every flower it touches will bloom.
Mom: Wake the whole garden, and the crystals will have their colors back. # face: neutral
Pipwick: And here's the clever bit!
Pipwick: A flower in bloom bends the light too. One flower can lead you to the next! # face: happy
Tristan: Okay, this one actually sounds pretty fun. # face: determined
Mom: I'll be right here cheering you on. And please, PLEASE be careful.
Henry: We're always careful, Mom!
Henry: ...We're SOMETIMES careful. # face: skeptical
The brothers stepped up to the first frozen flower bed, ready for their first challenge.
-> conservatory_match

// --- CRYSTAL MATCH ---
= conservatory_match
// SOUND: game_start
// Light Bounce plays once this line is read: eight gardens, Tristan and Henry taking turns. It sets crystals_matched.
The first sunbeam slanted across the frozen floor. # game: light_bounce crystals_matched
The boys turn prism after prism, and flower after flower opens in the light.
{ crystals_matched: -> conservatory_match_victory | -> conservatory_match_retry }

= conservatory_match_retry
# room: conservatory_inside_dark # with: tristan, henry, mom # face: tristan frustrated
The light flickered out, and the frost crept back over the flowers.
Mom: So close! The frost is stubborn, but don't give up! # face: frustrated
Mom: Take a breath and try again. You can do this! # face: neutral
    + [Try again!]
        -> conservatory_match
    + [Take a break first]
        The brothers took a moment to study the garden more carefully.
        -> conservatory_match

= conservatory_match_victory
// SOUND: gem_match
# room: conservatory_inside_dark # with: tristan, henry, mom
The last flower opened, its petals catching the light, and suddenly—
// SOUND: beacon_activate
// SOUND: victory
# room: conservatory_outside # with: nobody
A wave of color swept through the conservatory!
// SOUND: beacon_activate
# room: conservatory_inside # with: tristan, henry, mom # face: henry cheering
The crystals blazed to life, each one glowing with its true vibrant hue.
Tristan: YES! # face: cheering
Henry: They're so awesome!
Mom: Way to go, guys! You did it! # face: cheering
# enter: pipwick
Pipwick: Wonderful! The first layer of harmony is restored!
# face: mom neutral # face: tristan smiling # face: henry smiling
Pipwick: But... I'm afraid that's only half the battle. # face: worried
# face: henry skeptical
Tristan: Of course there's more. # face: neutral
Henry: There's always more.
Mom: The crystals have their colors back, but they still can't sing.
Mom: The harmony needs to be... awakened. Reminded of its rhythm.
Henry: How do we do that? # face: unsure
Mom: We need to help them remember their song. Listen to the melody they play, then repeat it back to them. # face: presenting
Tristan: Repeat it back? Like a memory game? # face: confused
Mom: Exactly! The crystals will play a sequence of notes. Watch and listen carefully, then press the matching keys. # face: neutral
Mom: Each round, the sequence grows longer. Help them remember their full song!
Pipwick: It's quite fun, actually! # face: proud
Henry: Okay, I'm ready. # face: determined
Tristan: Let's wake these crystals up. # face: determined
-> conservatory_memory

// --- CRYSTAL MEMORY ---
= conservatory_memory
// SOUND: game_start
// The Ren'Py version asked for a difficulty here; the new minigame will handle that itself.
# room: conservatory_inside # with: nobody
// Crystal Song plays once this line is read: five verses, Tristan and Henry taking turns. It sets song_remembered.
The crystals began to glow softly, humming a forgotten melody... # game: crystal_song song_remembered
The crystals play their notes, and the boys sing them back, one longer song at a time.
{ song_remembered: -> conservatory_victory | -> conservatory_memory_retry }

= conservatory_memory_retry
# room: conservatory_inside # with: tristan, henry, mom # face: tristan frustrated # face: henry confused
The rhythm faltered. The crystals flickered and fell silent again.
Mom: So close! The crystals almost remembered! # face: frustrated
Mom: Don't worry — the song is still there, waiting. Try again!
    + [Try again!]
        -> conservatory_memory
    + [Take a break first]
        The brothers listened to the faint echoes of the crystal song, preparing for another attempt.
        -> conservatory_memory

// --- REGION VICTORY ---
= conservatory_victory
// SOUND: rhythm_perfect
# room: conservatory_inside # with: tristan, henry, mom
The final note rang out, perfect and clear —
// SOUND: beacon_activate
// SOUND: victory
And suddenly, the entire conservatory EXPLODED with sound!
Every crystal sang in perfect harmony, their voices weaving together into a magnificent chorus.
Colors danced through the air as the music swelled and filled every corner of the chamber.
# face: henry cheering
Tristan: LISTEN TO THAT! # face: cheering
Henry: IT'S AWESOME!
Mom: You did it! The harmony is restored! # face: cheering
# enter: pipwick
Pipwick: Magnificent! The Crystal Beacon is singing again! # face: happy
High above, the Crystal Beacon blazed with brilliant light, its song echoing through the entire realm.
-> conservatory_conclusion

// --- REGION CONCLUSION ---
= conservatory_conclusion
# with: tristan, henry, mom, pipwick # face: mom neutral # face: tristan smiling # face: henry smiling # face: pipwick proud
Mom gathered both boys into a long, warm hug, her eyes glistening.
Mom: I am so, so proud of you both.
Mom: You've grown so much. You're real heroes now.
Tristan: As long as we stick together, we can do anything. # face: neutral
Henry: Yeah! We don't fight alone, remember? # face: determined
Mom: I remember. And you've proven it today.
{ valley_complete:
    Mom: But please, when you see your father, don't tell him about the giant spiders. # face: frustrated
    Tristan: Why not? # face: confused
    Mom: Because he'll want to go to the Ironwood Valley and FIGHT them, and I cannot deal with that right now. # face: skeptical
    Henry: Dad would totally try to fight the spiders. # face: smiling
    Tristan: That would be so cool. # face: neutral
- else:
    Mom: But please, be careful out there. I worry about you both. # face: frustrated
}
Pipwick: Time to move on, Luminari! More beacons need your help! # face: happy
Mom: Go save the rest of the realm, my Sheehans. # face: neutral
Mom: And whatever challenges you face... try to be careful, okay?
Tristan: We can handle anything. We've got this, Mom. # face: smiling
Mom: I know you do.
After one last hug, the boys turned their attention to Pipwick.
Pipwick: Time to move on, Luminari! Touch the lantern when you're ready.
// SOUND: lantern_glow
Pipwick held out his lantern, its light burning brighter with the Crystal Conservatory's light restored.
Tristan: Ready? # face: determined
Henry: Ready! # face: determined
// SOUND: magic_shimmer
Together, the brothers placed their hands on the lantern.
// SOUND: portal_enter
The beautiful crystal song swelled around them as light filled the conservatory.
Mom: I love you both! Be safe!
// SOUND: beacon_activate
# with: nobody # picture: lantern_light
~ conservatory_complete = true
// EFFECT: beacon celebration.
And then they were gone, carried on beams of light toward their next adventure.
Behind them, the Crystal Conservatory sparkled with restored harmony.
A testament to the power of the Luminari.
# picture: none
-> navigation_hub
