// REGION 4: THE CELESTIAL CLOCKTOWER (Dad, the Guardian of Time)

VAR gears_aligned = true
VAR clock_cleared = true

=== region_4_clocktower ===
// --- EXTERIOR: Arrival at the base of the Clocktower ---
// SOUND: portal_exit
// SOUND: magic_shimmer
# music: clocktower 2 # ambience: clockwork 2 # room: clocktower_outside # time: day # with: tristan, henry, pipwick # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves standing at a dark, looming structure.
An enormous clock face glowed at the top of the building, though they couldn't tell what time it showed.
# face: henry surprised
Tristan: Well this isn't creepy at all. # face: surprised
Tristan: It's like somebody made a clock into a haunted house. # face: confused
Henry: A broken clock. It doesn't sound right. # face: skeptical
Pipwick: Welcome to the Celestial Clocktower, Luminari! # face: happy
Pipwick: Though I must warn you... time here has become quite unstable. # face: worried
Pipwick: The Guardian of Time maintains the clocks from within. We should find him.
Tristan: Unstable how? Like, time-travel unstable? # face: neutral
Pipwick: Not quite that dramatic, but... # face: nervous
Pipwick: The Clockwork Beacon has fallen out of sync. Without it, our time here is becoming jumbled. # face: offended
Henry: Jumbled? What does that mean? # face: unsure
Pipwick: It means moments are happening out of order. Seconds stretch into minutes, hours collapse into heartbeats. # face: frustrated
Pipwick: If the Beacon isn't restored soon, the entire realm could become trapped in a loop... reliving the same broken moment forever. # face: worried
Tristan: That sounds like a bad dream I had once.
Henry: I hate time stuff. It always gives me a headache to think about. # face: skeptical
Pipwick: Luckily for us, The Guardian of Time is inside. He is a true expert in temporal mechanics! # face: happy
// SOUND: lantern_glow
# face: henry neutral
Pipwick stepped ahead as the boys pushed open the heavy brass doors.
// --- INTERIOR: Inside the Clocktower ---
# room: clocktower_inside # with: tristan, henry, pipwick # face: pipwick neutral
Inside, the rhythmic ticking was deafening. Countless clocks of all sizes lined the walls.
Pendulums swung, gears turned, and cuckoos popped out at random intervals.
Tristan: So where is the Guardian of Time?
Henry: Yeah, I don't like being alone in a place like this. # face: unsure
Pipwick: Let us continue on. I'm sure they are here somewhere. # face: nervous
// --- MEETING DAD ---
# room: clocktower_hall # with: tristan, henry, pipwick # face: henry neutral # face: pipwick neutral
The group came around a corner and found a man bent over a workbench.
He was carefully adjusting a smaller mechanism, focused entirely on his work.
# enter: dad
Dad: Almost there... just need to get this calibrated... # face: neutral
# face: tristan confused
Henry: Wait... is that...? # face: surprised
Henry: DAD! # face: cheering
// SOUND: tetris_drop
# face: dad surprised
The man set down his wrench with a careful CLINK, then turned around.
Dad: No way...
Dad: Henry? Tristan? # face: neutral
Dad: What are you two doing in a place like this?
Dad: Actually, wait. Let me guess.
Dad: Pipwick finally tracked down the Luminari?
Pipwick: Indeed I did, Guardian Jeff! Your sons are the heroes we've been waiting for! # face: happy
Pipwick: They've already made great progress! # face: proud
Dad: Of course they have. # face: laughing
Dad: Alright, I want to know everything. What did you face out there? # face: neutral
# face: tristan smiling
{
- valley_complete && conservatory_complete:
    Tristan: Giant metal spiders, dark vines, a whole library full of scrambled books...
    Henry: Plus we did a rhythm game with singing crystals! # face: determined
- valley_complete:
    Henry: Giant metal spiders, dark vines, a whole library full of scrambled books...
- conservatory_complete:
    Henry: A whole library full of scrambled books, plus a rhythm game with singing crystals!
- else:
    Tristan: A whole library full of scrambled books and word puzzles!
}
Dad: Not bad for your first day saving a magical realm.
Dad: I've been up here realigning gears while you two got all the action.
Tristan: This doesn't seem like fun, Dad. You're covered in grease. # face: confused
Dad: Are you kidding? Look at this place. # face: laughing
Dad: Giant precision machinery. Impossible engineering puzzles. A clock the size of a building. # face: neutral
Dad: This is the coolest project I've ever worked on.
{ conservatory_complete:
    Henry: Mom said you'd say something like that. # face: skeptical
    Dad: Hold on—your mom is here too? # face: surprised
    Tristan: Yeah! She was the Guardian of the Crystal Conservatory. # face: smiling
    { valley_complete:
        Henry: She told us to tell you NOT to go looking for the giant spiders. # face: smiling
        Dad: ... # face: neutral
        Dad: She's probably right. But I'm still thinking about it. # face: laughing
        Dad: Anyway. Business first. # face: neutral
    - else:
        Dad: I should bring her some flowers. Or maybe some food. Or both.
        Dad: But first, business.
    }
}
Dad: We've got a real problem here. See those gears up there? # face: frustrated
Dad pointed upward at the enormous mechanism that filled the tower.
Gears of all sizes spun and clicked, but their movements were chaotic and disjointed.
Dad: The Clockwork Beacon keeps time for the whole realm. But something knocked the gears out of alignment.
Henry: Bedimurk? # face: skeptical
Dad: That's the only explanation I can think of. He jammed acorns into the main gearbox.
Dad: I don't know why someone would want to disrupt time itself. Maybe he really is just that grumpy. # face: neutral
Dad: I spent two days picking acorn shells out of precision machinery. Two days.
Tristan: He really doesn't like anything, does he? # face: neutral
Dad: Not much. But breaking time because you're in a bad mood is a bit extreme, even for him.
Dad: When these gears don't mesh right, time gets unstable. Moments loop. Hours skip.
Tristan: How do we fix it? # face: unsure
Dad: That's the interesting part.
Dad: See that wall of pegs by the mechanism? # face: presenting
Dad: The drive wheel turns on the left. The clock hands sit across the wall from it.
Dad: Hang gears on the pegs so the turn carries all the way across. Like a giant puzzle.
Henry: That doesn't sound too hard. # face: confused
Dad: It wouldn't be, except gears only mesh at the right spacing. # face: neutral
Dad: Too big and they bump. Too small and they spin past each other without touching.
Dad: And watch for acorns. Bedimurk wedged them on pegs, and into some of the gears.
Dad: A gear with an acorn stuck in it won't budge, and it stops any gear that touches it.
Henry: That's not stressful at all. # face: skeptical
Dad: You'll be fine. I've seen you two play video games. This is right up your alley.
Dad: The fewer gears you use, the smoother it runs. That's real engineering. # face: presenting
Henry: Okay! # face: determined
Tristan: Let's get these gears turning! # face: determined
Dad: That's what I like to hear. # face: neutral
Dad: One more thing: we're working against the clock. Literally.
Dad: The longer the beacon stays broken, the more unstable time gets.
Pipwick: No pressure, Luminari! # face: nervous
The brothers stepped up to the wall of pegs, a tray of brass gears between them.
-> clocktower_gears

// --- GEAR FIT ---
= clocktower_gears
// SOUND: magic_shimmer
# room: clocktower_inside # with: tristan, henry, dad
Dad gave the drive wheel a turn, and it spun alone on its peg, waiting.
Tristan: Medium gears side by side. Here goes! # face: smiling
Dad: Watch which ones turn. A turning gear tells you you're on the right track.
// SOUND: game_start
// Gear Fit plays once this line is read: eight walls, Tristan and Henry taking turns. It sets gears_aligned.
Dad: You've got this. # game: gear_fit gears_aligned
The boys hang gear after gear, until the turn runs all the way to the clock hands.
{ gears_aligned: -> clocktower_gears_victory | -> clocktower_gears_retry }

= clocktower_gears_retry
# room: clocktower_inside # with: tristan, henry, dad # face: tristan frustrated # face: henry confused
The gears ground to a halt, and the clock hands stood still.
Dad: That happens. Gearing is tricky. # face: frustrated
Dad: Take a breath, take the gears down, and try again. You were close.
# enter: pipwick
Pipwick: Remember: big gears bump, little ones miss. Find the spacing that meshes!
    + [Try again!]
        -> clocktower_gears
    + [Take a break first]
        The brothers studied the pegs more carefully, planning their strategy.
        -> clocktower_gears

= clocktower_gears_victory
# room: clocktower_inside # with: tristan, henry, dad, pipwick
The last gear dropped onto its peg and the whole wall began to turn!
// SOUND: beacon_activate
// SOUND: victory
The gears above began to turn in perfect synchronization!
The erratic ticking smoothed into a steady, rhythmic beat.
# face: henry cheering
Tristan: YES! The gears are turning! # face: cheering
Henry: Listen, the ticking is normal now!
Dad: There it is! Nicely done. # face: laughing
Pipwick: Wonderful! The primary mechanism is restored! # face: happy
Pipwick: But... the Beacon itself is still out of sync. # face: worried
# face: henry skeptical
Tristan: There's more? # face: neutral
Henry: Of course there's more.
Dad: The gears are fixed, but listen. Hear that scrabbling in the walls? # face: neutral
A row of little cuckoo-clock doors along the wall rattled. One flew open, and a bushy tail flicked inside.
Dad: Squirrels. Bedimurk filled the clocks with acorns, and the squirrels moved in after them.
Dad: Every time a door opens, one of them shoves another acorn into the works.
Henry: So that's where the acorns keep coming from. # face: skeptical
Dad: A quick flash of light startles them, and they tumble right back out the other side. No harm done. # face: presenting
Dad: Each door has a button. Flash the door the squirrel pops out of, before he pushes his acorn in.
Tristan: Easy. Flash every door, all the time. # face: confident
Dad: Ah, but the clocks still have their own cuckoo birds. # face: laughing
Dad: Those are just singing the hour. Flash one of those and you'll scare the poor thing silly.
Henry: Squirrels, yes. Birds, no. Got it. # face: determined
Pipwick: You can do this, Luminari! # face: proud
Pipwick: Quick eyes, and leave the cuckoos be! # face: happy
-> clocktower_cuckoos

// --- CUCKOO CHAOS ---
= clocktower_cuckoos
// SOUND: magic_shimmer
# room: clocktower_inside # with: tristan, henry, dad # face: henry determined
The cuckoo doors went still. Somewhere inside, something went chitter-chitter.
Tristan: Lantern ready. # face: determined
Henry: Watch for the tails! # face: smiling
Dad: Squirrels out, birds in. Here they come!
// SOUND: game_start
// Cuckoo Chaos plays once this line is read, Tristan and Henry taking turns. It sets clock_cleared.
The first little door flew open with a clack. # game: cuckoo_chaos clock_cleared
The boys flash door after door until the last squirrel scampers off with his acorns.
{ clock_cleared: -> clocktower_victory | -> clocktower_cuckoos_retry }

= clocktower_cuckoos_retry
# room: clocktower_inside # with: tristan, henry, dad # face: tristan frustrated # face: henry frustrated
Too many acorns rattled into the works, and the clock hands stuck fast.
Dad: They're quick little things. Don't chase them, just watch the doors. # face: frustrated
Dad: When a tail pops out, press the button under that door. You'll get it.
# enter: pipwick
Pipwick: The squirrels are getting cheeky. Give it another go when you're ready! # face: worried
    + [Try again!]
        -> clocktower_cuckoos
    + [Take a break first]
        The brothers watched the doors for a while, learning which ones the squirrels liked best.
        -> clocktower_cuckoos

// --- REGION VICTORY ---
= clocktower_victory
// SOUND: lantern_glow
# room: clocktower_inside # with: tristan, henry, dad, pipwick
The last squirrel scampered off, the acorns rattled free, and the clockwork took up its beat!
// SOUND: beacon_activate
// SOUND: victory
The entire clocktower chimed as the Clockwork Beacon roared back to life!
Gears spun in perfect harmony, their ticking forming a beautiful, steady rhythm.
Time itself seemed to sigh with relief as the chaos settled into order.
# face: henry cheering
Tristan: We did it! # face: cheering
Henry: The beacon is fixed!
Dad: That's it! That's how it's done. # face: laughing
Dad: I never doubted you for a second.
Pipwick: Splendid! The Clockwork Beacon ticks true once more! # face: happy
High above, the great clock face blazed with golden light, its hands finally moving in perfect sync.
-> clocktower_conclusion

// --- REGION CONCLUSION ---
= clocktower_conclusion
# face: tristan smiling # face: henry smiling # face: pipwick proud
Dad: You know, I've worked on a lot of really difficult projects. # face: neutral
Dad: Engines that wouldn't run. Buildings that shouldn't stand. Problems everyone said were unsolvable.
Dad: But watching you two figure this out together? That was impressive.
Tristan: We just played some puzzle games, Dad. # face: neutral
Dad: You fixed a broken timeline. That's not nothing.
Henry: The squirrel part was pretty fun, actually. # face: determined
Dad: Right? Nobody expects squirrels in a clocktower. # face: laughing
Dad: When this is all over, I want to take a closer look at how this mechanism works. # face: neutral
Tristan: You want to study a magical clocktower? # face: confused
Dad: The engineering principles still apply. Gears are gears, even in a fantasy realm.
Dad: Now. Whatever comes next, remember something for me.
Tristan: What? # face: smiling
Dad: Every problem has a solution. If you can't find it, you just haven't looked at it the right way yet.
Dad: Keep trying different angles until something clicks.
Henry: We won't let you down, Dad.
Tristan: We're going to finish this. # face: determined
Dad: I know you will. # face: laughing
Dad: Go on. You've got a realm to save. # face: neutral
Pipwick: Time to move on, Luminari! # face: happy
// SOUND: lantern_glow
Pipwick held out his lantern, burning brighter with the Clocktower's Beacon restored.
Tristan: Ready?
Henry: Ready.
// SOUND: magic_shimmer
Together, the brothers placed their hands on the lantern.
// SOUND: portal_enter
The steady ticking of the restored clocktower accompanied them as light filled the chamber.
Dad: Good luck, boys.
// SOUND: beacon_activate
# with: nobody # picture: lantern_light
~ clocktower_complete = true
// EFFECT: beacon celebration.
And then they were gone, carried on beams of light toward their next adventure.
# picture: none
-> navigation_hub
