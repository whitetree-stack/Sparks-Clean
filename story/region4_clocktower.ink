// REGION 4: THE CELESTIAL CLOCKTOWER (Dad, the Guardian of Time)
// Dad is the realm's version of the real Jeff: calm, kind and loving, a fix-it guy who insists on doing it himself. He doesn't care for the spooky side of the tower, but he loves its machinery: the design, the craftsmanship, and how the whole thing runs.
// The boys catch Bedimurk napping in a nest of blankets behind the gears, where he hides from the daylight. He leaves behind eye covers made from acorn caps (his fourth clue).

VAR gears_aligned = true
VAR clock_cleared = true

=== region_4_clocktower ===
// --- EXTERIOR: Arrival at the base of the Clocktower ---
# sound: portal_exit
# sound: magic_shimmer
# music: clocktower 2 # ambience: clockwork 2 # room: clocktower_outside # time: day # with: tristan, henry, pipwick # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves at the foot of a dark, looming tower.
An enormous clock face glowed at the very top, but its hands twitched back and forth, so nobody could tell what time it was.
# face: henry surprised
Tristan: Whoa... this place is kind of creepy. # face: unsure
Henry: I like it! It looks like a haunted castle! # face: excited
Tristan: That's what I mean, Henry. # face: skeptical
Pipwick: Welcome to the Celestial Clocktower, Luminari! # face: happy
Pipwick: Though I must warn you, time here has gotten rather... wobbly. # face: worried
Henry: Wobbly how? # face: unsure
Pipwick: The Clockwork Beacon has fallen out of time, so things are happening in the wrong order. # face: nervous
Pipwick: A second can stretch out for an hour, and an hour can be over in a blink.
Pipwick: And if the Beacon isn't fixed soon, the whole realm could get stuck, doing the same broken moment over and over, forever. # face: worried
Tristan: Like a song that keeps skipping? # face: unsure
Pipwick: Exactly like that! # face: proud
Henry: Time stuff makes my brain hurt. # face: skeptical
Pipwick: Well, luckily the Guardian of Time is inside, and he's very good with broken things. # face: happy
# sound: lantern_glow
# face: henry neutral
Pipwick stepped back as the boys pushed open the heavy brass doors.
// --- INTERIOR: Inside the Clocktower ---
# room: clocktower_inside # with: tristan, henry, pipwick # face: pipwick neutral
Inside, the ticking was so loud they could feel it in their chests. Clocks of every size covered the walls.
Pendulums swung, gears creaked, and every now and then a cuckoo popped out at completely the wrong time.
Tristan: So where's the Guardian of Time? # face: unsure
Henry: Hello? Anybody here? # face: smiling
Pipwick: He's here somewhere, I'm sure of it. Probably elbow-deep in something. # face: nervous
// --- MEETING DAD ---
# room: clocktower_hall # with: tristan, henry, pipwick # face: henry neutral # face: pipwick neutral
The group came around a corner and found a man bent over a workbench, with a wrench in one hand and a tiny screwdriver in his teeth. # picture: dad_workbench, none # push: 14
He was so busy with a little brass mechanism that he didn't even look up.
# enter: dad
Dad: Almost got it... almost... come on, you little guy... # face: neutral
# face: tristan confused
Henry: Wait... is that...? # face: surprised # picture: none
Henry: DAD! # face: cheering
# sound: tetris_drop
# face: dad surprised
The man set down his wrench with a careful CLINK, then turned around.
Dad: No way. # face: surprised
Dad: Henry? Tristan? What are you two doing in a place like this? # face: happy
Dad: Actually, wait, let me guess. Pipwick finally found the Luminari? # face: laughing
Pipwick: Indeed I did, Guardian Jeff! Your sons are the heroes we've been waiting for! # face: happy
Pipwick: And they've already made splendid progress! # face: proud
Dad: Of course they have. Come here, you two. # face: happy
Dad pulled them both into a big hug, and got grease on both of their shirts.
Dad: Okay, I want to hear everything. What did you guys see out there? # face: neutral
# face: tristan smiling
{
- valley_complete && conservatory_complete:
    Tristan: We fixed a library full of mixed-up books with Aunt Kayla, and we climbed a giant tree with Uncle Ryan! # face: smiling
    Henry: And we made the crystals sing with Mom! # face: excited
- valley_complete:
    Tristan: We fixed a library full of mixed-up books with Aunt Kayla, and we climbed a giant tree with Uncle Ryan! # face: smiling
- conservatory_complete:
    Tristan: We fixed a library full of mixed-up books with Aunt Kayla, # face: smiling
    Henry: And we made the crystals sing with Mom! # face: excited
- else:
    Tristan: We fixed a library full of mixed-up books! Aunt Kayla was there! # face: smiling
}
Dad: Not bad for your first day saving a magical realm. # face: proud
{ valley_complete:
    Henry: And there were giant spiders inside the tree! Metal ones! # face: excited
    Dad: Wait. Giant METAL spiders? # face: surprised
    Dad: How do they even move? Are the legs on hinges, or some kind of spring, or... # face: neutral
    Tristan: Dad! They were trying to GET us! # face: laughing
    Dad: Right. Sorry. Very scary. I'm just curious how they work. # face: laughing
}
{
- mom_warned_about_spiders:
    Henry: Mom said to tell you NOT to go looking for the giant spiders. # face: smiling
    Dad: ... # face: neutral
    Dad: Your mom is very smart, and she's probably right. # face: neutral
    Dad: But I'm still thinking about it. # face: laughing
- conservatory_complete:
    Dad: So your mom's here too? Then this realm is in really good hands. # face: happy
}
Tristan: So what are you doing up here, Dad? You're covered in grease. # face: confused
Dad: Are you kidding? Look at this place! # face: laughing
Dad: Every gear in here was cut by hand. Thousands of them, and every single one fits just right. # face: happy
Dad: And the whole tower runs off ONE big weight, way down at the bottom. Somebody figured all of that out without a single computer.
Dad: I've fixed a lot of machines, but I've never seen one like this. It's beautiful.
Henry: See, Tristan? Dad thinks it's cool too! # face: excited
Tristan: You think it's cool because of the gears, though, right? Not because it's spooky? # face: skeptical
Dad: Spooky? Nah. The cobwebs could go. # face: laughing
Dad: But we've got a real problem. See those gears up there? # face: worried
Dad pointed up at the enormous machine that filled the whole tower.
Gears of every size spun and clicked, but they jerked and stopped and started again, all out of step.
Dad: The Clockwork Beacon keeps time for the whole realm, and something knocked all those gears out of line.
Henry: Was it Bedimurk? # face: skeptical
Dad: Yep. He jammed acorns into the main gearbox. Took me two whole days to pick all the shells out. # face: frustrated
Dad: I had it handled, though. Pretty much. # face: neutral
Pipwick: Did you, Guardian? # face: neutral
Dad: ...Mostly handled. # face: laughing
A strange, rumbly sound drifted down from somewhere behind the big gears.
Henry: What's that noise? # face: surprised
Dad: Oh, that? I've been hearing it for two days. I figured it was a bad blower motor in the walls. # face: neutral
Tristan: Dad... I think that's snoring. # face: unsure
Henry held his lantern up and squeezed in behind the gears, with everybody else right behind him.
# wear: bedimurk robe # enter: bedimurk # face: bedimurk surprised # face: henry surprised # face: pipwick nervous
There, curled up in a nest of old blankets in the darkest corner, was a raccoon in a long robe, fast asleep. # picture: bedimurk_asleep, none # push: 14
The lantern light fell across his face. His eyes popped open, and he threw both paws over them. # picture: bedimurk_awake, none
Bedimurk: Ugh! Too bright! It's the middle of the DAY! # face: angry
Henry: It's YOU! # face: determined # picture: none
# exit: bedimurk
Bedimurk scrambled up the gears, quick as anything, and squeezed out through a crack in the wall.
Dad: Huh. So that's my blower motor. # face: surprised
Pipwick: He was sleeping here the WHOLE time? Right under our noses? # face: offended
{ valley_complete:
    Tristan: Raccoons sleep in the daytime. Uncle Ryan told us. # face: unsure
- else:
    Tristan: Raccoons sleep in the daytime. I read it in a book. # face: unsure
}
Tristan knelt down by the nest of blankets. Something small was tucked in the folds.
Tristan: Look. It's two acorn caps, tied together with string. # face: confused # item: acorn_caps tristan # sound: item_pickup 0.5
Henry: What are they for? # face: confused
Tristan: I think he made them to cover his eyes. Like sunglasses, but out of acorns. # face: unsure
Dad: Poor guy. Can you imagine never getting a good day's sleep? # face: worried
Dad: Doesn't make it okay to jam my gears, though. # face: neutral
Next to the blankets, somebody had drawn a checkers board on the floor in chalk, with little pebbles for pieces, all set up and ready to play. # item: checkers_board
Henry: He's got a whole game set up! Who's he playing with? # face: confused
Dad: Beats me. I've been up here two days, and I never saw anybody else. # face: neutral
Henry picked up one of the pebbles and slipped it into his pocket, just because it was a nice one. # item: pebble henry # sound: item_pickup 0.5
Tristan put the acorn caps into his pouch with the other clues, and looked at them for a long moment. # item: acorn_caps tristan
Tristan: How do we fix the clock? # face: unsure # item: none
Dad: Okay. This is the fun part. # face: presenting
Dad: See that wall of pegs next to the machine? The drive wheel turns on the left, and the clock hands are way over on the right.
Dad: You hang gears on the pegs so the turning goes all the way across, from one side to the other.
Henry: That doesn't sound too hard. # face: confused
Dad: It wouldn't be, except gears only work when they're the right distance apart. # face: neutral
Dad: If they're too big, they bump into each other. If they're too small, they spin right past without touching.
Dad: And watch out for acorns. Bedimurk stuck some on the pegs, and even inside some of the gears.
Dad: A gear with an acorn stuck in it won't budge, and it stops every gear that's touching it, too.
Henry: Uh oh. # face: unsure
Dad: You'll be fine. I've seen you two play video games. This is right up your alley. # face: happy
Dad: And try to use as few gears as you can. The fewer gears, the smoother it runs. # face: presenting
Henry: Okay! # face: determined
Tristan: Let's get these gears turning! # face: determined
Dad: That's what I like to hear. # face: proud
Pipwick: And remember, we're working against the clock! Quite literally! # face: nervous
The brothers stepped up to the wall of pegs, with a tray of brass gears between them.
-> clocktower_gears

// --- GEAR FIT ---
= clocktower_gears
# sound: magic_shimmer
# room: clocktower_inside # with: tristan, henry, dad
Dad gave the drive wheel a turn, and it spun all alone on its peg, waiting.
Tristan: Okay, medium gears side by side. Here goes! # face: smiling
Dad: Watch which ones start turning. If a gear's turning, you're on the right track.
# sound: game_start
// Gear Fit plays once this line is read: eight walls, Tristan and Henry taking turns. It sets gears_aligned.
Dad: You've got this. # game: gear_fit gears_aligned
// CUT (recorded; it was in the present tense): The boys hang gear after gear, until the turn runs all the way to the clock hands.
{ gears_aligned: -> clocktower_gears_victory | -> clocktower_gears_retry }

= clocktower_gears_retry
# room: clocktower_inside # with: tristan, henry, dad # face: tristan frustrated # face: henry confused
The gears ground to a halt, and the clock hands stood still.
Dad: Hey, that happens. Gears are tricky. # face: neutral
Dad: Take a deep breath, take the gears down, and we'll try it again. You were really close.
# enter: pipwick
Pipwick: Remember, big gears bump, and little ones miss. Find the spacing that fits! # face: happy
    + [Try again!]
        -> clocktower_gears
    + [Take a break first]
        The brothers studied the pegs more carefully, making a plan.
        -> clocktower_gears

= clocktower_gears_victory
# room: clocktower_inside # with: tristan, henry, dad, pipwick
The last gear dropped onto its peg, and the whole wall began to turn!
# sound: beacon_activate
# sound: victory
Up above, the big gears started turning together, all in step.
The jerky ticking smoothed out into a slow, steady beat.
# face: henry cheering
Tristan: YES! The gears are turning! # face: cheering
Henry: Listen! The ticking sounds normal now! # face: excited
Dad: There it is! Nicely done, guys. # face: laughing
Pipwick: Wonderful! The main mechanism is fixed! # face: happy
Pipwick: But... the Beacon itself still isn't keeping time. # face: worried
Henry: Awww, why? # face: frustrated
Dad: Hear that scrabbling in the walls? # face: neutral
A row of little cuckoo-clock doors along the wall rattled. One flew open, and a bushy tail flicked inside.
Dad: Squirrels. Bedimurk left acorns all over the clocks, and the squirrels moved in to get them.
Dad: Every time a door opens, one of them shoves another acorn into the works.
Henry: So THAT's where all the acorns keep coming from! # face: surprised
Dad: A quick flash of light startles them, and they tumble right out the other side. They don't get hurt. # face: presenting
Dad: Every door has a button. When a squirrel pops out, flash his door before he can push his acorn in.
Tristan: Easy! We'll just flash every door, all the time. # face: smiling
Dad: Ah, but the clocks still have their own cuckoo birds, too. # face: laughing
Dad: They're just singing the hour. Flash one of those, and you'll scare the poor little guy silly.
Henry: Squirrels, yes. Birds, no. Got it! # face: determined
Pipwick: Quick eyes, Luminari, and leave the cuckoos be! # face: proud
-> clocktower_cuckoos

// --- CUCKOO CHAOS ---
= clocktower_cuckoos
# sound: magic_shimmer
# room: clocktower_inside # with: tristan, henry, dad # face: henry determined
The cuckoo doors went still. Somewhere inside, something went chitter-chitter.
Henry: My lantern's ready! # face: determined
Tristan: Watch for the tails! # face: smiling
Dad: Squirrels out, birds in. Here they come!
# sound: game_start
// Cuckoo Chaos plays once this line is read, Tristan and Henry taking turns. It sets clock_cleared.
The first little door flew open with a clack. # game: cuckoo_chaos clock_cleared
// CUT (recorded; it was in the present tense): The boys flash door after door until the last squirrel scampers off with his acorns.
{ clock_cleared: -> clocktower_victory | -> clocktower_cuckoos_retry }

= clocktower_cuckoos_retry
# room: clocktower_inside # with: tristan, henry, dad # face: tristan frustrated # face: henry frustrated
Too many acorns rattled into the works, and the clock hands got stuck.
Dad: They're quick little things, huh? Don't chase them. Just watch the doors. # face: neutral
Dad: When you see a tail pop out, press the button for that door. You'll get it.
# enter: pipwick
Pipwick: The squirrels are getting cheeky! Give it another go whenever you're ready! # face: worried
    + [Try again!]
        -> clocktower_cuckoos
    + [Take a break first]
        The brothers watched the doors for a while, learning which ones the squirrels liked best.
        -> clocktower_cuckoos

// --- REGION VICTORY ---
= clocktower_victory
# sound: lantern_glow
# room: clocktower_inside # with: tristan, henry, dad, pipwick
The last squirrel scampered off, the acorns rattled free, and the clockwork picked up its beat!
# sound: beacon_activate
# sound: victory
The whole tower chimed as the Clockwork Beacon roared back to life!
Every gear spun together, and the ticking settled into a steady, happy rhythm.
It felt like time itself had let out a big sigh of relief.
# face: henry cheering
Tristan: We did it! # face: cheering
Henry: The Beacon's fixed! # face: excited
Dad: That's it! That's how it's done! # face: laughing
Pipwick: Splendid! The Clockwork Beacon ticks true once more! # face: happy
High above, the great clock face blazed with golden light, and its hands finally moved in perfect time.
-> clocktower_conclusion

// --- REGION CONCLUSION ---
= clocktower_conclusion
# face: tristan smiling # face: henry smiling # face: pipwick proud
Dad: You know what? I've been up here for two days trying to fix this all by myself. # face: neutral
Dad: And you two show up, and it's done in no time.
Tristan: We just played some puzzle games, Dad. # face: neutral
Dad: You fixed time, buddy. That's a pretty big deal. # face: proud
Henry: The squirrel part was really fun! # face: excited
Dad: Right? Who expects squirrels in a clocktower? # face: laughing
Dad: Okay, before you go, I want you to remember something for me. # face: neutral
Tristan: What is it? # face: smiling
Dad: Almost anything that breaks can be fixed. You just have to stay calm, be patient, and not be afraid to get your hands dirty.
Dad: And asking for help doesn't mean you gave up. It just means you're smart. # face: happy
Dad: Took me two whole days to figure that one out. # face: laughing
Henry: We'll remember, Dad. # face: smiling
Tristan: And we're gonna finish this. # face: determined
Dad: I know you will. I'm really proud of you guys. # face: proud
Pipwick: Time to move on, Luminari! # face: happy
# sound: lantern_glow
Pipwick held out his lantern, burning brighter now with the Clocktower's light.
Dad looked up at the great clock one more time, all its gears ticking along together, and shook his head with a grin.
Dad: They really don't make 'em like this anymore. # face: happy
Dad squeezed them both in one more big, greasy hug.
# sound: magic_shimmer
Then the brothers placed their hands on the lantern together.
# sound: portal_enter
The steady ticking of the clocktower carried them along as light filled the room.
Dad: Love you guys. Go get 'em. # face: happy
# sound: beacon_activate
# with: nobody # picture: lantern_light # flash: gold # burst: gold middle # sparkles: gold # push: 10
~ clocktower_complete = true
And then they were gone, carried on beams of light toward their next adventure.
# picture: none
-> navigation_hub
