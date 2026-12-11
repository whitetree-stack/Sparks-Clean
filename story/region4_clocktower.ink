// REGION 4: THE CELESTIAL CLOCKTOWER (Dad, the Guardian of Time)

VAR gears_aligned = true
VAR steam_flowing = true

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
        Henry: She told us to tell you NOT to go fight the giant spiders. # face: smiling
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
Dad: See those gear slots in the mechanism? We need to fit the right pieces into the right places. # face: presenting
Dad: Like a giant puzzle.
Henry: That doesn't sound too hard. # face: confused
Dad: It wouldn't be, except the pieces fall from a chute in the ceiling. # face: neutral
Dad: You have to rotate them as they drop and fit them together at the bottom.
Dad: Stack them wrong and the whole mechanism jams.
Henry: That's not stressful at all. # face: skeptical
Dad: You'll be fine. I've seen you two play video games. This is right up your alley.
Dad: There is a control panel over there.
Dad: I'll operate the main lever to control the drop speed. You guide the pieces into place.
Dad: Work together, stack smart, and keep the pieces from piling up too high. # face: presenting
Henry: Okay! # face: determined
Tristan: Let's get these gears turning! # face: determined
Dad: That's what I like to hear. # face: neutral
Dad: One more thing — we're working against the clock. Literally.
Dad: The longer the beacon stays broken, the more unstable time gets.
Pipwick: No pressure, Luminari! # face: nervous
The brothers took their positions at the control panel, ready for the challenge.
-> clocktower_gears

// --- FALLING GEARS ---
= clocktower_gears
// SOUND: magic_shimmer
# room: clocktower_inside # with: tristan, henry, dad
The mechanism hummed to life as Dad pulled the main lever.
Above, a chute opened and the first gear piece began to descend.
Tristan: Here it comes! Get ready! # face: smiling
Dad: Clear complete rows to make room for more pieces.
Dad: You've got this.
// SOUND: game_start
// MINIGAME: the falling gears go here. It should set gears_aligned. Until it is rebuilt, this picture stands in.
# with: nobody # picture: minigame_falling_gears
Gear pieces tumble down the chute, and the boys turn and fit them into place, row after row.
# picture: none
{ gears_aligned: -> clocktower_gears_victory | -> clocktower_gears_retry }

= clocktower_gears_retry
# room: clocktower_inside # with: tristan, henry, dad # face: tristan frustrated # face: henry confused
The pieces stacked too high and the mechanism jammed.
Dad: That happens. The timing on this thing is tricky. # face: frustrated
Dad: Take a breath, reset, and try again. You were close.
# enter: pipwick
Pipwick: Remember — don't let the pieces stack too high! Clear rows to make room!
    + [Try again!]
        -> clocktower_gears
    + [Take a break first]
        The brothers studied the mechanism more carefully, planning their strategy.
        -> clocktower_gears

= clocktower_gears_victory
// SOUND: tetris_line
# room: clocktower_inside # with: tristan, henry, dad, pipwick
The final row cleared and the mechanism clicked into place!
// SOUND: beacon_activate
// SOUND: victory
The gears above began to turn in perfect synchronization!
The erratic ticking smoothed into a steady, rhythmic beat.
# face: henry cheering
Tristan: YES! The gears are turning! # face: cheering
Henry: Listen — the ticking is normal now!
Dad: There it is! Nicely done. # face: laughing
Pipwick: Wonderful! The primary mechanism is restored! # face: happy
Pipwick: But... the Beacon itself is still out of sync. # face: worried
# face: henry skeptical
Tristan: There's more? # face: neutral
Henry: Of course there's more.
Dad: The main gears are fixed, but we're not done yet. The timing gears need calibration. # face: neutral
Dad: They're scattered around the tower. Each one needs to be activated in a specific sequence.
Henry: How does that work? # face: unsure
Dad: The gears are numbered. You activate them in order — one, two, three, and so on. # face: presenting
Dad: The catch is they only stay active for a few seconds before they reset. # face: neutral
Dad: So you need to move fast and hit them in sequence before time runs out.
Tristan: So it's a speed challenge? # face: confused
Dad: Pretty much. A race against the clock, in a clocktower.
Dad: Fun times. # face: laughing
Dad: I've tried this myself, but my reaction time isn't what it used to be. # face: neutral
Dad: You two are quicker. And you work well together.
Pipwick: You can do this, Luminari! # face: proud
Pipwick: The timing crystals are numbered. Activate them in order, as quickly as you can! # face: happy
-> clocktower_pipes

// --- STEAM PIPES ---
// The Ren'Py text above describes a numbered-gear speed challenge, but the minigame it ran is this pipe puzzle.
// Kept as written; the new minigame design decides which one this becomes.
= clocktower_pipes
// SOUND: magic_shimmer
# room: clocktower_inside # with: tristan, henry, dad # face: henry determined
The tower shifted around them, revealing a massive steam distribution system.
Pipes were missing from the network. A rack of spare parts sat nearby.
Tristan: It's like a puzzle! The pipes need to connect. # face: determined
Henry: If we place the right pipes in the right spots, the steam should flow through! # face: smiling
Dad: Build a path from the steam source to the target. Use the parts wisely!
Dad: Think it through. The pipes will glow when steam flows through them.
// SOUND: game_start
// MINIGAME: the steam pipes go here. It should set steam_flowing. Until it is rebuilt, this picture stands in.
# with: nobody # picture: minigame_steam_pipes
The boys fit pipe after pipe, building a path from the steam source to the clockwork.
# picture: none
{ steam_flowing: -> clocktower_victory | -> clocktower_pipes_retry }

= clocktower_pipes_retry
# room: clocktower_inside # with: tristan, henry, dad # face: tristan frustrated # face: henry frustrated
The puzzle remained unsolved. The pipes were cleared from the grid.
Dad: These puzzles take patience. Don't rush. # face: frustrated
Dad: Think about where each pipe needs to go. You'll figure it out.
# enter: pipwick
Pipwick: The grid is cleared. Take your time planning the path! # face: worried
    + [Try again!]
        -> clocktower_pipes
    + [Take a break first]
        The brothers studied the mechanism, visualizing the path from start to end.
        -> clocktower_pipes

// --- REGION VICTORY ---
= clocktower_victory
// SOUND: lantern_glow
# room: clocktower_inside # with: tristan, henry, dad, pipwick
Steam rushed through the connected pipes, powering the clockwork!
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
Henry: The speed challenge was pretty fun, actually. # face: determined
Dad: Right? The pressure makes it interesting. # face: laughing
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
