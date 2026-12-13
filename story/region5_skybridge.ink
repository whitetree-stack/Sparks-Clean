// REGION 5: THE ETERNAL SKYBRIDGE (G-Mom, the Keeper of Light), the fight with Bedimurk, and the epilogue
// The Crossroads only opens the way here once all four beacons are lit, so the Ren'Py safety check is not needed.

VAR shards_collected = true
VAR bedimurk_reached = true

=== region_5_skybridge ===
// --- EXTERIOR: Arrival at the approach to the Skybridge ---
// SOUND: portal_exit
// SOUND: magic_shimmer
# music: skybridge 2 # ambience: wind_high 2 # room: skybridge_outside # time: day # with: tristan, henry, pipwick # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves at the edge of the sky itself.
Before them stretched a magnificent bridge of shimmering light and ancient stone.
Beneath, clouds swirled in an endless ocean of white and gold.
Above, stars glittered despite the light—a sky that held both day and night at once.
# face: henry surprised
Tristan: Whoa... # face: surprised
Tristan: Are we... above the clouds? # face: confused
Henry: How high UP are we?! I can't even see the ground! # face: skeptical
Pipwick: Welcome to the Eternal Skybridge, Luminari! # face: happy
Pipwick: This is the heart of the realm—where all the beacons' light converges. # face: proud
Pipwick: The Keeper of Light watches over this sacred place from the platform ahead.
Pipwick: Or at least... she did, before the darkness came. # face: worried
The bridge ahead was dark. Where light should have blazed, only shadows lurked.
A cold wind swept across the bridge, carrying whispers of despair.
Tristan: Let me guess—Bedimurk is here too? # face: neutral
Pipwick: Yes. This is his lair—the darkest place in all the realm. # face: frustrated
Pipwick: He's been siphoning the beacons' energy to make it even darker.
Pipwick: If he succeeds in extinguishing the Skybridge Beacon, all the light in the realm will fade forever. # face: offended
Henry: But we fixed four beacons! Doesn't that help? # face: unsure
Pipwick: It does! The restored beacons are fighting back against the darkness. # face: happy
Pipwick: But they're not strong enough alone. We need to restore the final beacon and stop Bedimurk once and for all. # face: worried
Tristan: Then let's do it. We didn't come this far to give up now. # face: determined
Henry: Yeah! Let's finish this! # face: determined
Pipwick: That's the spirit! But first—there's someone who wants to see you. # face: proud
Tristan: Someone else? Who's left? # face: confused
Pipwick: The Keeper of Light herself. She's been waiting for you. # face: happy
Pipwick: And she brought... company. # face: nervous
// SOUND: lantern_glow
# face: tristan neutral # face: henry neutral
Pipwick hurried ahead as the brothers stepped onto the ancient bridge.
// --- On the Skybridge platform ---
// SOUND: magic_shimmer
# room: skybridge # with: tristan, henry, pipwick # face: pipwick neutral
As they approached the glow, they saw a familiar figure sitting peacefully on a floating platform.
She was humming a gentle lullaby, rocking something small in her arms.
# enter: gmom # face: gmom neutral # face: tristan confused
Henry: Wait... is that...? # face: surprised
Henry: G-MOM! # face: cheering
# face: gmom surprised
The woman looked up with a warm, knowing smile.
G-Mom: There you are! I was wondering when you'd arrive.
G-Mom: Come here, both of you. Let me look at my brave grandchildren. # face: neutral
Tristan: G-Mom! What are you doing here? # face: smiling
Henry: And is that... is that LOGAN?! # face: determined
G-Mom: Shh, shh! He just fell asleep.
G-Mom gently adjusted the bundle in her arms, revealing baby Logan, peacefully snoozing.
G-Mom: The little one insisted on coming. Well, as much as a one-year-old can insist on anything.
Tristan: How did a baby get here?! # face: confused
G-Mom: The same way anyone gets here, dear. The lantern chose him too.
G-Mom: Apparently he has an important role to play. Though right now, his role seems to be napping. # face: shrug
# face: gmom neutral
Logan made a soft cooing sound in his sleep, clutching a tiny stuffed toy.
Pipwick: Guardian Gloria! It's wonderful to see you! # face: happy
Pipwick: Your grandsons have been extraordinary! They've restored four beacons! # face: proud
G-Mom: Of course they have. I never had a doubt.
G-Mom: These are Thompson boys. We don't know the meaning of the word 'quit.'
Henry: That's what Mom always says! # face: smiling
G-Mom: Where do you think she learned it?
G-Mom: I've been watching you both from up here. The Library, the Valley, the Conservatory, the Clocktower... # face: happy
G-Mom: You faced every challenge with courage and kindness. I'm so proud. # face: presenting
Tristan: Thanks, G-Mom. But we're not done yet. # face: neutral
Henry: Bedimurk is still out there. And this beacon is still dark. # face: unsure
G-Mom: Yes. That poor, misguided raccoon. # face: frustrated
G-Mom: He's been gathering power at the far end of the bridge. Drawing in all the darkness of the realm. # face: worried
G-Mom: I've tried talking to him, you know. He won't listen. # face: neutral
G-Mom: He's convinced that making the world dark is the only way he'll ever fit in.
G-Mom: To reach him, you'll need to cross the bridge. But it's been shattered into pieces.
G-Mom: The fragments are scattered across the sky, held together only by threads of light.
Tristan: So we have to... jump across floating pieces of bridge? # face: confused
G-Mom: Not just jump. The bridge fragments are guarded by shadow creatures.
G-Mom: You'll need to fight your way through, collecting shards of light to rebuild the path. # face: frustrated
Henry: That sounds really hard. # face: skeptical
G-Mom: It is. But you've done hard things before. # face: neutral
G-Mom: Remember when Tristan fell off his bike and scraped his knee, but still finished the race? # face: presenting
Tristan: I did come in last place though. # face: smiling
G-Mom: But you finished. That's what matters. # face: neutral
G-Mom: And Henry—remember when you were scared of the dark, but you walked through the whole haunted house anyway? # face: presenting
Henry: I only screamed twice! # face: determined
G-Mom: You faced your fear. That's courage. # face: neutral
G-Mom: This is just another haunted house. Another race to finish.
G-Mom: And this time, you have each other.
Tristan: She's right. We can do this. # face: determined
Henry: Together!
Pipwick: Splendid! Here's the plan—
Pipwick: Navigate through the bridge fragments, defeat the shadows, and collect three beacon shards. # face: happy
Pipwick: Once you have all three, the path to Bedimurk will be revealed. # face: offended
G-Mom: I'll stay here with Logan and keep the light burning as long as I can.
G-Mom: But hurry—I can feel the darkness growing stronger. # face: frustrated
Logan stirred in G-Mom's arms, making a tiny yawn.
G-Mom: He believes in you too. Even if he can't say it yet. # face: neutral
Tristan: We won't let you down, G-Mom. # face: smiling
Henry: Or Logan!
G-Mom: Go on, then. Save the realm. And when you're done... # face: waving
G-Mom: I'll make you both your favorite cookies. # face: neutral
Henry: Chocolate chip?! # face: smiling
G-Mom: With extra chips. Now go!
The brothers stepped forward onto the first bridge fragment, ready for their greatest challenge.
-> skybridge_quest

// --- BEACON SHARD QUEST ---
= skybridge_quest
// SOUND: magic_shimmer
# room: skybridge # with: tristan, henry, pipwick # face: henry determined
The bridge fragment floated in an ocean of clouds and stars.
// SOUND: enemy_hit
Shadow creatures lurked at the edges, their eyes glowing with malevolent light.
Tristan: I see shadow creatures everywhere... # face: determined
Henry: And those glowing things must be the beacon shards! # face: smiling
Pipwick: Collect all three beacon shards! # face: happy
Pipwick: Be careful—the shadow creatures will try to stop you! # face: worried
// SOUND: game_start
// Skybridge Crossing plays once this line is read, Tristan and Henry taking turns. It sets shards_collected.
The brothers took a running start and leapt for the next fragment. # game: skybridge shards_collected
The boys leap from fragment to fragment, chasing off the shadows and gathering the shards of light.
{ shards_collected: -> skybridge_quest_victory | -> skybridge_quest_retry }

= skybridge_quest_retry
# room: skybridge # with: tristan, henry, gmom # face: tristan frustrated # face: henry confused
The shadows overwhelmed them. They had to retreat.
G-Mom: It's alright, boys. Catch your breath and try again. # face: worried
G-Mom: The shadows are strong, but you're stronger together!
# enter: pipwick
Pipwick: Remember—wait for the light planks to come back, and a hop on a crawler's head sends it packing! # face: nervous
    + [Try again!]
        -> skybridge_quest
    + [Take a break first]
        The brothers rested for a moment, planning their approach.
        -> skybridge_quest

= skybridge_quest_victory
// SOUND: shard_collect
# room: skybridge # with: tristan, henry, pipwick, gmom
The final beacon shard clicked into place!
// SOUND: beacon_activate
// SOUND: magic_shimmer
A bridge of pure light materialized before them, stretching toward a dark platform in the distance.
# wear: bedimurk robe # enter: bedimurk # face: bedimurk arms-crossed
Upon it stood a hunched figure in an oversized robe—a raccoon with a dark mask across his face, shielding his eyes.
# face: henry surprised
Tristan: There he is... # face: surprised
Henry: He's... smaller than I expected.
// SOUND: boss_roar
Bedimurk winced in their direction, pulling his robe over his eyes.
Bedimurk: Who's there?! I can hear footsteps! Is that the Luminari? # face: angry
Bedimurk: Ugh, this light is BLINDING! You've restored the beacons, haven't you?!
Bedimurk: Why can't you just leave things DARK like they're supposed to be?! # face: pointing
Tristan: We've come this far! We're not backing down now! # face: determined
Henry: Everyone's counting on us! We're going to stop you! # face: determined
// SOUND: boss_attack
Bedimurk: Stop ME?! I'm trying to make things FAIR! # face: angry
Bedimurk: You don't know what it's like! Everyone else loves the daylight!
Bedimurk: Picnics in the sun! Playing outside! Staying awake when everyone else is!
Bedimurk: Well if *I* can't enjoy the light, then NOBODY gets any! That's FAIR! # face: pointing
Tristan: That's not fair at all! That's just making everyone miserable! # face: neutral
Bedimurk: MISERABLE?! I've been miserable my whole life! It's YOUR turn! # face: powerful
Bedimurk: Now stop talking and let me snuff out your light like all the others!
Pipwick: This is it, Luminari! The final challenge! # face: offended
Pipwick: You must work TOGETHER! # face: happy
Pipwick: Combine your light! Only by working as one can you reach Bedimurk! # face: proud
G-Mom: Remember everything you've learned! Trust each other! # face: presenting
G-Mom: You're not alone—everyone who loves you is cheering you on! # face: neutral
Logan giggled in G-Mom's arms, as if he understood.
-> skybridge_boss

// --- REACHING BEDIMURK ---
= skybridge_boss
# room: skybridge # with: tristan, henry, bedimurk # face: bedimurk powerful
The brothers stepped onto the bridge of light, facing Bedimurk together.
Behind them, the restored beacons blazed with power, lending them strength.
Tristan: Ready, Henry? # face: determined
Henry: Ready, Tristan! # face: determined
Tristan: Let's do this—TOGETHER!
// SOUND: game_start
// MINIGAME: the push through Bedimurk's darkness goes here. It should set bedimurk_reached. Until it is rebuilt, this picture stands in.
# with: nobody # picture: minigame_bedimurk_showdown
Side by side, the brothers push their light through Bedimurk's darkness, step by step.
# picture: none
{ bedimurk_reached: -> skybridge_victory | -> skybridge_boss_retry }

= skybridge_boss_retry
# room: skybridge # with: tristan, henry, bedimurk, gmom # face: tristan frustrated # face: henry frustrated # face: bedimurk happy
Bedimurk's darkness pushed them back. They couldn't get close enough.
Bedimurk: Ha! Can't even see where you're going, can you? NOW you know how I feel!
G-Mom: Don't give up! You're so close! # face: frustrated
G-Mom: Remember—work TOGETHER! Time your attacks!
# enter: pipwick
Pipwick: Bedimurk's darkness has weak points! Push through when there's an opening! # face: worried
    + [Try again!]
        -> skybridge_boss
    + [Take a break first]
        The brothers caught their breath, strengthening their resolve.
        -> skybridge_boss

// --- FINAL VICTORY ---
= skybridge_victory
// SOUND: magic_whoosh
# room: skybridge # with: tristan, henry, bedimurk
With one final combined effort, light EXPLODED from the brothers!
// SOUND: beacon_activate
// SOUND: boss_hit
# face: bedimurk surprised
The brilliant light swept across the platform, and Bedimurk stumbled backward with a shriek.
Bedimurk: AAAAGH! Too bright! TOO BRIGHT!
# face: bedimurk defeated
He tripped over his own robe and tumbled to the ground, curling up in a ball.
Without his bravado, he looked smaller. Vulnerable. Just a frightened raccoon hiding from the light.
# face: henry surprised
Tristan: Wait... he's not fighting back? # face: surprised
Bedimurk: Make it stop! Please, the light HURTS! # face: sad
Bedimurk covered his eyes with his paws, tears streaming down his masked face.
Bedimurk: Please... it's too bright... it's always too bright...
Henry: Tristan... he looks really scared. # face: unsure
Tristan: Yeah... # face: neutral
Henry walked over slowly and knelt beside the trembling raccoon.
Henry: Hey. We're not going to hurt you. You can open your eyes. # face: determined
Bedimurk: You... you're not attacking? But I tried to destroy everything you love! # face: surprised
Tristan: You're not a bad raccoon, Bedimurk. You're just... really lonely. # face: smiling
Bedimurk: I just... I just wanted to fit in. Everyone else is awake during the day. Everyone else loves the sunshine. # face: sad
Bedimurk: But for me, it just HURTS.
Henry: But making everyone live in darkness doesn't help anyone. It just makes everyone sad. # face: smiling
Tristan: What if instead of blocking the light... we found a way to make it not hurt?
Bedimurk: Not... hurt? But light has always hurt my eyes. That's just how it is for nocturnal creatures. # face: thinking
# enter: pipwick # enter: gmom
Pipwick: Luminari! The restored beacons have created something new! # face: happy
Pipwick: Light infused with the power of knowledge, harmony, nature, and time!
Pipwick: Perhaps... we could use that gentle light to soothe Bedimurk's eyes? # face: proud
G-Mom: What a wonderful idea. Sometimes the best way to defeat darkness... # face: presenting
G-Mom: ...is with kindness.
// SOUND: magic_shimmer
The light from all five beacons swirled together, forming a gentle golden glow.
It gathered into a pair of softly glowing glasses, warm as a sunrise.
Bedimurk: What's happening? Everything's getting... clearer? # face: surprised
Bedimurk put on the glasses and gasped.
Bedimurk: I can... I can SEE! Really see! # face: happy
Bedimurk: The colors! The details! Is that what the sky looks like?!
For the first time, Bedimurk looked up at the realm he had tried so hard to destroy.
And he saw how beautiful it was.
Bedimurk: Oh... oh my. I had no idea. It's... it's gorgeous.
Bedimurk: All this time, I was trying to take THIS away from everyone? # face: sad
Henry: You didn't know what you were missing! # face: determined
Bedimurk: I'm so sorry. I'm so, so sorry.
Bedimurk: I was so focused on what I couldn't have that I wanted to ruin it for everyone else.
Tristan: It's okay, Bedimurk. Everyone makes mistakes.
Bedimurk: But mine were really BIG mistakes. I drained the beacons! I made everyone miserable!
Pipwick: Yes, well... you could always help FIX things now? # face: nervous
Bedimurk: You'd... you'd let me help? After everything I did? # face: surprised
G-Mom: That's what redemption is, dear. It's not about being perfect. # face: neutral
G-Mom: It's about trying to do better.
Bedimurk: Then I'll try. I'll try really hard. # face: thinking
Bedimurk: I'll help maintain the beacons! I'll watch over them at night when everyone else is asleep! # face: happy
Bedimurk: And I'll never, EVER try to dim the lights again!
Bedimurk stood up straight, his masked face beaming with new determination.
Bedimurk: Thank you, Luminari. You've given me something I never had before.
Bedimurk: Hope. And friends who are awake when I am.
// SOUND: beacon_activate
The Skybridge Beacon blazed to life—brighter than ever before.
// SOUND: victory
All five beacons connected, their light streaming together across the sky.
The realm ERUPTED with color and warmth as darkness fled from every corner.
-> skybridge_finale

// --- FINALE ---
= skybridge_finale
// SOUND: magic_shimmer
# with: tristan, henry, gmom, pipwick
The bridge solidified beneath their feet as light returned to the realm.
G-Mom hurried over, Logan giggling and clapping in her arms.
# face: tristan cheering # face: henry cheering # face: pipwick happy
G-Mom: YOU DID IT! My wonderful, brave grandsons! # face: cheering
Pipwick: INCREDIBLE! ABSOLUTELY INCREDIBLE!
G-Mom pulled both boys into a tight embrace, tears of joy in her eyes.
G-Mom: I knew you could do it. I always knew. # face: neutral
Tristan: We couldn't have done it without everyone. Aunt Kayla, Uncle Ryan, Mom, Dad... # face: smiling
Henry: And you, G-Mom! And even baby Logan! # face: smiling
Logan babbled happily and reached toward the glowing sky.
G-Mom: He's proud of you too. Even if all he can say is 'ba ba.'
Pipwick: Luminari... there are no words to express my gratitude. # face: proud
Pipwick: You've saved the realm! All five beacons burn bright once more! # face: happy
Pipwick: The light will spread across the land, bringing hope and harmony back to everyone. # face: offended
Henry: What happens now? Do we... go home? # face: unsure
Pipwick: I'm afraid so. Now that the darkness is defeated, the lantern will guide you back. # face: sad
Pipwick: You'll wake up as if from a dream... though you'll remember everything. # face: nervous
Tristan: Will we ever come back? Will we see everyone again? # face: neutral
G-Mom: That depends on whether the realm needs you again. # face: presenting
G-Mom: But even if you don't return here... you'll see all of us at home. # face: neutral
G-Mom: Aunt Kayla, Uncle Ryan, your mom, your dad... they're all there, waiting.
G-Mom: They may not remember being guardians, but they'll always love you just the same.
Pipwick: It's time, Luminari. Place your hands on the lantern one last time. # face: happy
// SOUND: lantern_glow
Pipwick held out his lantern, now blazing with the combined light of all five beacons.
Henry: Bye, Pipwick. Thanks for choosing us. # face: smiling
Pipwick: Thank you for answering the call. I couldn't have asked for better heroes. # face: sad
Tristan: Bye, G-Mom. See you at the next family dinner. # face: smiling
G-Mom: I'll be there. With cookies. Now go on—your adventure is complete. # face: waving
Logan waved a tiny hand, babbling a cheerful goodbye.
// SOUND: magic_shimmer
The brothers looked at each other one last time, then placed their hands on the lantern together.
// SOUND: portal_enter
# with: nobody # picture: lantern_light
Light surrounded them, warm and welcoming.
They felt themselves lifting, floating, rising through clouds and stars.
The voices of everyone they'd met echoed around them...
Aunt Kayla: Well done, boys!
Uncle Ryan: That's my nephews!
Mom: I'm so proud of you!
Dad: Make the family proud!
G-Mom: We love you!
And then... peace.
# wait: 1.0
# picture: none
-> game_epilogue

// --- EPILOGUE ---
= game_epilogue
# room: living_room # with: nobody # music: epilogue 2 # wear: tristan pajamas # wear: henry pajamas
...
Tristan opened his eyes slowly.
He was lying on the couch in Grandma's living room, warm sunlight streaming through the windows.
# enter: tristan # face: tristan surprised
Beside him, Henry was just waking up too.
# enter: henry # face: henry surprised
Tristan: Henry...? Was that... real?
Henry: I... I think so? I remember everything. The library, the valley, the crystals...
Tristan: The giant metal spiders.
Henry: Bedimurk.
They looked at each other, the same question in their eyes.
# face: henry happy
Tristan: We actually did it. # face: happy
Henry: We saved the realm!
Before they could say more, the sound of footsteps approached.
Mom: Oh good, you're awake! Dinner's almost ready.
# enter: mom # face: mom neutral
Mom smiled at them from the doorway, looking completely normal.
Mom: You two must have been exhausted—you've been napping for hours!
Tristan: Mom... do you remember anything? About the Crystal Conservatory? # face: confused
Mom: The what now? # face: surprised
Mom: Did you have weird dreams? You shouldn't eat so much candy before naps. # face: neutral
Henry: It wasn't a dream! We— # face: worried
Henry stopped as G-Mom appeared behind Mom, holding baby Logan.
# enter: gmom
She caught the boys' eyes and gave them a tiny, knowing wink.
G-Mom: Let them rest, Lauren. They've had quite the adventure. # face: neutral
Mom: Adventure? They've been asleep on the couch. # face: skeptical
G-Mom: The best adventures happen in our dreams, dear. # face: shrug
// SOUND: lantern_glow
G-Mom smiled at the boys, and for just a moment, they saw a flicker of light in her eyes.
G-Mom: Now come on, both of you. Your father made his famous tacos. # face: neutral
G-Mom: And I believe I owe you some chocolate chip cookies.
# exit: mom
Mom headed back to the kitchen, and G-Mom sat down beside the boys.
She glanced around to make sure they were alone, then leaned in conspiratorially.
G-Mom: You want to know how I knew about the cookies, don't you? # face: presenting
Tristan: G-Mom... were you really there? Or was that just... # face: surprised
G-Mom: Just a dream? Just your imagination? # face: neutral
G-Mom reached into her cardigan pocket and pulled out something small and glowing.
A tiny crystal—the same kind they'd seen in the Conservatory.
Henry: That's—! # face: surprised
G-Mom: I was about your age when Pipwick first visited me.
G-Mom: The Crystal Conservatory was always my favorite. I spent hours there, learning the songs of light. # face: presenting
Tristan: You were a Luminari too?! # face: confused
G-Mom: Where do you think you got it from? It runs in the family. # face: happy
G-Mom: Your mother doesn't remember—most people forget when they grow up. # face: neutral
G-Mom: But some of us... we hold onto the light.
She tucked the crystal back into her pocket.
G-Mom: Now, this stays between us. Some adventures are meant to be secrets.
Henry: We won't tell anyone! # face: happy
Tristan: But... will we ever go back? # face: happy
G-Mom: When the realm needs you, Pipwick will find you. He always does. # face: presenting
G-Mom: But for now... you've earned a rest. And cookies. # face: neutral
The boys exchanged a glance, then grinned.
Tristan: With extra chips?
G-Mom: With extra chips. # face: happy
# with: nobody
The family gathered in the dining room as the sun set outside.
Uncle Ryan told jokes that made everyone groan.
Aunt Kayla corrected his pronunciation of 'quinoa.'
Dad challenged everyone to an arm-wrestling contest.
Mom reminded him that the table wasn't sturdy enough for that.
G-Mom smiled at everything, bouncing Logan on her knee.
And Tristan and Henry sat side by side, sharing secret smiles.
They had saved a realm.
They had faced darkness and won.
They had discovered that family—whether in magical kingdoms or around dinner tables—
—is the brightest light of all.
// The Ren'Py version unlocks the arcade (minigame replays) here; it comes back with the new minigames.
# wait: 1.0
THE END
# wait: 2.0
Thank you for playing
SPARKS OF THE BEACON
# wait: 2.0
Created with love for
Tristan and Henry
# wait: 2.0
May your light always shine bright.
# wait: 3.0
-> END
