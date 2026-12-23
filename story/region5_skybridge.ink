// REGION 5: THE ETERNAL SKYBRIDGE (G-Mom, the Keeper of Light), the meeting with Bedimurk, and the epilogue
// The Crossroads only opens the way here once all four lanterns are lit, so the Ren'Py safety check is not needed.
// G-Mom is the realm's version of the real Jo-Ann: devoted to her family above all, a singer, with a touch of good British manners.
// Logan (2 and a half) is here too, with his toy truck. In the finale his laugh is the spark that turns the light into Bedimurk's glasses, and in the epilogue his truck glows: the next Luminari.
// Tristan puts his four clues together (the light hurts his eyes); then Henry finds the hidden half with the clocktower pebble (he's lonely, awake all night while everyone sleeps). Pipwick keeps his promise to stand beside the boys, and G-Mom shares her secret at home.

VAR shards_collected = true
VAR bedimurk_reached = true

=== region_5_skybridge ===
// --- EXTERIOR: Arrival at the approach to the Skybridge ---
# sound: portal_exit
# sound: magic_shimmer
# music: skybridge 2 # ambience: wind_high 2 # room: skybridge_outside # time: day # with: tristan, henry, pipwick # face: tristan neutral # face: henry neutral # face: pipwick neutral
The light faded, and the brothers found themselves at the very edge of the sky.
In front of them stretched an enormous bridge of shimmering light and ancient stone.
Far below, clouds swirled like an ocean of white and gold.
And up above, stars twinkled right in the middle of the day, as if the sky couldn't decide whether it was morning or night.
# face: henry surprised
Tristan: Whoa... are we above the clouds? # face: surprised
Henry: How high UP are we? I can't even see the ground! # face: excited
Pipwick: Welcome to the Eternal Skybridge, Luminari! # face: happy
Pipwick: This is the heart of the whole realm, where the light from every lantern comes together. # face: proud
Pipwick: The Keeper of Light watches over it from the platform up ahead.
But the far end of the bridge was dark, and a cold wind blew across the stones.
Tristan: Is Bedimurk out there? # face: unsure
Pipwick: He is. He's at the very end of the bridge, trying to put out the Great Beacon itself. # face: worried
Pipwick: If he does, every light in the realm will go out. All of them. Forever.
Henry: But we fixed four lanterns! Doesn't that help? # face: unsure
Pipwick: Oh, it helps enormously! Your lanterns are pushing back against the dark right now. # face: happy
Pipwick: But they can't do it alone. We need to light the Great Beacon, too. # face: worried
Tristan: Then let's go. We didn't come all this way to give up now. # face: determined
Henry: Yeah! Let's finish this! # face: determined
Pipwick: That's the spirit! But first, there's somebody waiting to see you. # face: proud
Pipwick: Two somebodies, actually. One of them is rather... fast. # face: nervous
# sound: lantern_glow
# face: tristan neutral # face: henry neutral
Pipwick led the way as the brothers stepped onto the ancient bridge.

// --- On the Skybridge platform ---
# sound: humming
# room: skybridge # with: tristan, henry, pipwick # face: pipwick neutral
As they got closer, they heard someone singing. It was a sweet, clear voice, floating out over the clouds.
Tristan: Henry, listen. It's the song from the crystals! # face: surprised
Henry: G-Mom's song! # face: excited
# sound: truck_vroom
Before they could say another word, something small came zooming across the platform, going "VROOOOM!"
It was a little boy with a toy truck held high over his head, running as fast as his legs could go.
# enter: logan # face: logan cheering
Logan: Tristan! Henry! TRISTAN! HENRY!
Henry: LOGAN! # face: cheering
Logan crashed into Henry's legs and held up his truck so they could both see it.
Logan: Look! My truck! It goes SO fast! # face: happy
Tristan: Whoa, it's a really cool truck, Logan. # face: smiling
# enter: gmom # face: gmom happy
G-Mom: Logan, what did we say about running on the bridge?
Logan: ...just walk. # face: nervous
G-Mom: Walking feet, that's right. Thank you, Logan. # face: happy
Henry: G-MOM! # face: cheering
G-Mom: There they are! My Sheehan boys! # face: cheering
G-Mom: Come here, both of you, and let me get a good look at you. # face: happy
She pulled them into a hug and held on tight.
Tristan: G-Mom, what are you doing here? And how did Logan get here? # face: confused
G-Mom: The same way you did, dear. The lantern brought him. # face: presenting
G-Mom: And he hasn't stopped running since. # face: shrug
Logan: Big road! Big, BIG road! # face: cheering
Logan pointed out at the glowing Skybridge, bouncing up and down.
Henry: He thinks the bridge is a road! # face: laughing
# face: logan laughing
G-Mom: Well, everything is a road to Logan, at the moment. # face: happy
# face: logan neutral
Pipwick: Guardian Jo-Ann! It's an honor, as always. # face: happy
G-Mom: Hello, Pipwick. You look tired. Are you eating properly? # face: worried
Pipwick: I... well... mostly crackers, Guardian. # face: nervous
G-Mom: That won't do at all. # face: frustrated
Pipwick: Your grandsons have been extraordinary! Four lanterns, all shining! # face: proud
G-Mom: Of course they have. I never had a single doubt. # face: happy
G-Mom: I've been watching you both from up here. The library, the valley, the conservatory, the clocktower... # face: presenting
G-Mom: You faced every one of them with courage and kindness, and I couldn't be more proud.
Tristan: Thanks, G-Mom. But we're not done yet. # face: neutral
Henry: Bedimurk's still out there, and the Great Beacon is still dark. # face: unsure
G-Mom: Yes. That poor, unhappy raccoon. # face: worried
G-Mom: He's gone all the way to the far end of the bridge, and he's pulling every bit of darkness in the realm along with him.
G-Mom: I've tried talking to him, you know. He won't listen to a word. # face: frustrated
G-Mom: He thinks the only way he'll ever be happy is if the whole world is dark.
Tristan: I don't think he's happy at all. # face: unsure
G-Mom: No, T. I don't think so either. # face: neutral
G-Mom: To get to him, you'll have to cross the bridge. But he's broken it into pieces.
G-Mom: The pieces are floating out there in the sky, held together by little threads of light.
Tristan: So we have to jump across floating pieces of bridge? # face: confused
G-Mom: Jump, and dodge the shadow creatures, and pick up three shards of light to build the path back up. # face: presenting
Henry: That sounds really hard. # face: unsure
G-Mom: It is hard. But you two have done hard things before. # face: neutral
G-Mom: We've overcome so much in this realm, and even more in the real world. What could possibly stop us now? # face: presenting
Tristan stood up a little straighter.
G-Mom: You two are brave and never back down, no matter what you're up against. # face: presenting
Henry: Even if it's a dragon! # face: determined
Tristan: Yeah, maybe we could even beat a dragon. # face: smiling
Henry: Oh yeah, now you get it! # face: laughing
G-Mom: And you've got each other. You always will. # face: happy
Tristan: She's right. We can do this. # face: determined
Henry: Together! # face: determined
Logan: Together! # face: cheering
Pipwick: Splendid! So here's the plan. # face: excited
Pipwick: Cross the broken bridge, look out for the creatures, and gather all three beacon shards. # face: happy
Pipwick: Once you've got all three, the path to Bedimurk will open right up. # face: proud
G-Mom: Logan and I will stay right here and keep the light burning for as long as we can. # face: neutral
# face: logan happy
G-Mom: But do hurry, boys. I can feel the dark getting stronger. # face: worried
Logan: Go, go, GO! # face: cheering
Tristan: We won't let you down, G-Mom. # face: smiling
Henry: Or you, Logan! # face: smiling
G-Mom: Off you go, then. And when you get home, I'll make you both a carrot cake. # face: waving
# face: logan waving
Henry: With the cream cheese frosting? # face: excited
G-Mom: Would I make it any other way? Now go! # face: happy
The brothers stepped out onto the first piece of floating bridge, ready for the biggest challenge of all.
-> skybridge_quest

// --- BEACON SHARD QUEST ---
= skybridge_quest
# sound: magic_shimmer
# room: skybridge # with: tristan, henry, pipwick # face: henry determined
The piece of bridge bobbed gently in a sea of clouds and stars.
# sound: boss_hit
Shadowy shapes crept along the edges, their eyes glowing in the gloom.
Tristan: There are shadow creatures everywhere... # face: determined
Henry: And those shiny things must be the beacon shards! # face: excited
Pipwick: Grab all three shards! And watch out for those shadows! # face: worried
# sound: game_start
// Skybridge Crossing plays once this line is read, Tristan and Henry taking turns. It sets shards_collected.
The brothers took a running start and leapt for the next piece of bridge. # game: skybridge shards_collected
// CUT (recorded; it was in the present tense): The boys leap from piece to piece, chasing off the shadows and gathering the shards of light.
{ shards_collected: -> skybridge_quest_victory | -> skybridge_quest_retry }

= skybridge_quest_retry
# room: skybridge # with: tristan, henry, gmom, logan # face: tristan frustrated # face: henry confused # face: logan nervous
The shadows pushed them back, and they had to retreat to the platform.
G-Mom: That's alright, boys. Catch your breath and try again. # face: worried
G-Mom: The shadows are strong, but you two are stronger together. # face: neutral
# enter: pipwick
Pipwick: Remember, wait for the light planks to come back, and a hop on a crawler's head sends it packing! # face: nervous
    + [Try again!]
        -> skybridge_quest
    + [Take a break first]
        The brothers rested for a moment, and Logan zoomed his truck around their feet until they were laughing again.
        -> skybridge_quest

= skybridge_quest_victory
# sound: shard_collect
# room: skybridge # with: tristan, henry, pipwick, gmom, logan # face: logan happy
The last beacon shard clicked into place!
# sound: beacon_activate
# sound: magic_shimmer
A bridge of pure light stretched out in front of them, all the way to a dark platform far away.
Logan: Big road! # face: cheering
# wear: bedimurk robe # enter: bedimurk # face: bedimurk arms-crossed # music: tension 2
On it stood a hunched figure in a long, midnight-blue robe, both paws pressed over his eyes. # picture: bedimurk_bridge, none
# face: henry determined
Tristan: There he is. # face: unsure
# sound: boss_roar # music: bedimurk 1 # shake: 0.5 # push: 12
Bedimurk turned toward them, squinting through his fingers.
Bedimurk: YOU again! Ugh, it's so BRIGHT! You lit all the lanterns, didn't you?! # face: angry
Bedimurk: Why can't you just leave things DARK, like they're supposed to be?! # face: pointing
Henry: Because everybody needs the light! We're gonna stop you! # face: determined # picture: none
# sound: boss_attack
Bedimurk: Stop ME? I'm trying to make things FAIR! # face: angry
Bedimurk: Everybody else gets to love the daytime! Picnics in the sunshine! Playing outside!
Bedimurk: Well, if *I* can't enjoy the light, then NOBODY gets to! # face: pointing
Tristan: But that's not fair either. That just makes everybody sad. # face: unsure
Bedimurk: I've been sad my WHOLE life! Now it's everybody else's turn! # face: powerful
Bedimurk: Now go away, and let me put out your light like all the others!
# face: pipwick nervous
Pipwick's knees were shaking. But he didn't step behind the boys. He stepped right up next to them.
Pipwick: Beside you, Luminari. Just like I promised. # face: proud
Henry: Pinky promise! # face: smiling
Pipwick: Now, this is it! Put your light together! You can only reach him if you go as one! # face: excited
G-Mom: Hold on to each other, boys! And remember, everybody who loves you is cheering you on! # face: presenting
Logan: GO, GO, GO! # face: cheering
-> skybridge_boss

// --- REACHING BEDIMURK ---
= skybridge_boss
# room: skybridge # with: tristan, henry, bedimurk # face: bedimurk powerful
The brothers stepped onto the bridge of light, side by side.
Behind them, the four lanterns blazed, lending them all their light.
Tristan: Ready, Henry? # face: determined
Henry: Ready! I'll go first! # face: determined
Tristan: And I'm right behind you. Together! # face: determined
# sound: game_start
Side by side, the brothers pushed their light into Bedimurk's darkness, one step at a time. # game: hold_light bedimurk_reached
{ bedimurk_reached: -> skybridge_victory | -> skybridge_boss_retry }

= skybridge_boss_retry
# room: skybridge # with: tristan, henry, pipwick, gmom, logan, bedimurk # face: logan nervous # face: pipwick nervous # face: tristan frustrated # face: henry frustrated # face: bedimurk powerful
Bedimurk's darkness pushed them back, and they couldn't get close enough.
Bedimurk: Ha! Can't see where you're going, can you? NOW you know how I feel!
G-Mom: Don't give up! You're so close! # face: worried
G-Mom: Stay together, and keep your light steady! # face: presenting
Pipwick: There are gaps in his darkness! Push through when you see one! # face: worried
    + [Try again!]
        -> skybridge_boss
    + [Take a break first]
        The brothers caught their breath, held hands, and got ready to try again.
        -> skybridge_boss

// --- REACHING HIM ---
= skybridge_victory
# sound: magic_whoosh
# room: skybridge # with: tristan, henry, bedimurk # flash: white 0.8 # burst: gold bedimurk 0.9
With one last push, the brothers' light burst out across the platform!
# sound: beacon_activate
# face: bedimurk surprised
The light swept over Bedimurk, and he stumbled backward with a yelp.
Bedimurk: AAAH! Too bright! TOO BRIGHT!
# face: bedimurk defeated # picture: bedimurk_curled, none # push: 14
He tripped over his own robe, landed in a heap, and curled up into a little ball.
All of a sudden, he didn't look scary at all. He just looked like a small, frightened raccoon, hiding from the light.
# face: henry surprised
Henry: Tristan... he's not fighting anymore. # face: unsure
Bedimurk: Please make it stop. The light HURTS. It always, always hurts. # face: sad
Bedimurk pressed his paws over his eyes, and his shoulders shook.
Henry walked right up to him, slowly, and knelt down beside him. # music: heartfelt 3
Henry: Hey. It's okay. We're not gonna hurt you. # face: unsure
Bedimurk: You're not? But I tried to wreck everything you love! # face: surprised
Tristan knelt down on his other side, and opened his little red pouch. # picture: bedimurk_kneel, bedimurk_curled, none # push: 14
Tristan: Bedimurk, I think I figured it out. # face: unsure
// The close view keeps the clues clear of the words; in the whole picture the box covers them.
He laid the clues out on the bridge, one at a time. # picture: bedimurk_clues_close, bedimurk_clues, none
Tristan: Your goggles were all dark and smoky, but one of them was cracked. # face: unsure
Tristan: You wear that big robe with the hood so you can hide from the sun.
Tristan: You scratched TOO BRIGHT into a crystal. And you made these out of acorn caps, to cover your eyes so you could sleep in the daytime.
Tristan: You're not trying to be mean. The light just really hurts your eyes. # face: sad # picture: bedimurk_kneel, bedimurk_curled, none
Bedimurk lowered his paws, just a little. # picture: none # face: bedimurk defeated
Bedimurk: ...Nobody ever figured that out before. # face: sad
Bedimurk: Everybody else loves the sunshine. But for me, it's like having somebody shine a flashlight right in my face, all day long.
Bedimurk: So I thought, if it was dark everywhere, then maybe I'd finally fit in.
Henry: But making it dark for everybody just makes everybody sad. Even you. # face: unsure
Tristan pushed his own glasses up his nose, and thought hard.
Tristan: My glasses help me see better. What if you had glasses, too? Special ones, that make the light soft, so it doesn't hurt? # face: unsure
Bedimurk: Glasses? For a raccoon? # face: thinking
# enter: pipwick # enter: gmom
Pipwick: Luminari, look! The four lanterns! # face: excited
# sparkles: gold 0.6
The light from the four lanterns came swirling across the bridge, glowing gold and blue and green and silver.
It spun around Bedimurk in a gentle circle, trying to take a shape. But it kept slipping apart, like sand through fingers.
Pipwick: It's trying to make something, but it can't quite hold together! # face: worried
Henry: Come on, come on... # face: determined
# sound: truck_vroom
# enter: logan # face: logan happy
Then Logan came toddling across the bridge on his walking feet, holding his truck out in front of him.
# picture: bedimurk_truck, none # push: 14
He walked right up to Bedimurk and held out his truck.
Logan: Don't be sad. You can hold my truck. It makes you happy. # face: happy
Bedimurk blinked at him. Then, slowly, he took the little truck in his paws.
// The picture stays through the laugh: Bedimurk has the truck now, and only a worried Logan is drawn without it.
# face: logan laughing
And Logan laughed, the biggest, happiest laugh in the whole realm.
# sound: magic_shimmer # burst: gold left 0.4
A tiny spark leapt from Logan's laugh, bright as a firefly, and landed right in the middle of the swirling light.
# picture: bedimurk_glasses, none # wear: bedimurk glasses # burst: gold middle 0.7 # sparkles: gold 0.5 # push: 20
All at once, the light pulled together, and settled onto Bedimurk's nose as a pair of glasses, glowing as soft and warm as a sunrise.
Bedimurk: Oh! What's... what's happening? # face: surprised
Bedimurk opened his eyes. All the way, for the very first time.
Bedimurk: I can see! It doesn't hurt! I can really, really SEE! # face: happy
Bedimurk: The colors! And the clouds! Is that what the sky looks like?!
For the first time, Bedimurk looked out at the realm he had tried so hard to darken, and saw how beautiful it was.
Bedimurk: Oh... I had no idea. It's wonderful. # face: happy
// He keeps the glasses on from here. Logan steps out until he has his truck back.
# picture: none # exit: logan
Bedimurk: And I was trying to take this away from everybody. # face: sad
Henry: You didn't know what you were missing! # face: smiling
Bedimurk: I'm so sorry. I'm really, really sorry.
Bedimurk: I was so busy being angry about what I couldn't have, I wanted to ruin it for everyone else.
Tristan: It's okay, Bedimurk. Everybody makes mistakes. # face: smiling
Bedimurk: But mine were really BIG ones. I made a huge mess everywhere. # face: sad
Pipwick: Well... you could always help us clean it up? # face: nervous
Bedimurk: You'd let me help? After everything I did? # face: surprised
G-Mom: That's how saying sorry works, dear. It isn't about being perfect. # face: neutral
G-Mom: It's about trying to do better from now on.
Bedimurk: Then I'll try. I'll try really, really hard. # face: thinking
Then Bedimurk looked up at the sky, and his ears drooped. # face: bedimurk sad
Bedimurk: But I'm still a raccoon. I sleep all day, and I'm awake all night. # face: sad
Bedimurk: And at night, everybody else is asleep. It's just me, all by myself.
Henry reached into his pocket and pulled out the pebble from the clocktower. # item: pebble henry
Henry: This is from your checkers game. You set it up for two, but nobody ever came to play. # face: unsure
Henry: And you were talking in the trees at night, but there wasn't anybody there.
Henry: You didn't really want it dark. You just wanted somebody to be awake with you. # face: sad
Bedimurk: ...Every night. All night long. # face: sad # item: none
Tristan: So that's why you had the game book! I thought you were practicing to beat us. # face: surprised
Henry: I figured it out before you! # face: excited
Bedimurk: Maybe... I could look after the lanterns at night, while everybody's asleep? Somebody should be awake for that. # face: thinking
Pipwick: A night watchman! And I'll stay up with you on Tuesdays. Fair warning, though: I am VERY good at checkers. # face: proud
G-Mom: And what do we say, when somebody helps us? # face: presenting
Bedimurk: ...Thank you. # face: happy
Bedimurk: Thank you, Luminari. And thank you, little one.
He handed the truck back to Logan, very carefully. # enter: logan # face: logan neutral
Logan: You're welcome! # face: happy
Bedimurk: You gave me something I've never had before. Hope. And friends who are awake when I am. # face: happy
# sound: beacon_activate
At the end of the bridge, the Great Beacon blazed to life, brighter than ever before.
# sound: victory # music: finale 1
# picture: realm_lit, none # push: 14
The light from all five lanterns streamed together across the sky.
And all across the realm, the colors came rushing back, and the dark melted away from every corner.
-> skybridge_finale

// --- FINALE ---
= skybridge_finale
# sound: magic_shimmer
# picture: none # with: tristan, henry, gmom, logan, pipwick, bedimurk # face: logan cheering # face: bedimurk happy
The bridge turned solid under their feet as the light came home to the realm.
G-Mom came hurrying over, with Logan bouncing along right beside her.
# face: tristan cheering # face: henry cheering # face: pipwick happy
G-Mom: YOU DID IT! My brave, wonderful boys! # face: cheering
Pipwick: INCREDIBLE! ABSOLUTELY INCREDIBLE! # face: excited
# picture: hug_gmom, none # push: 14
G-Mom pulled both boys in tight, and her eyes were full of happy tears.
G-Mom: I knew you could do it. I always knew. # face: happy
# picture: none
Tristan: We couldn't have done it without everybody. Aunt Kayla, Uncle Ryan, Mom, Dad... # face: smiling
Henry: And you, G-Mom! And Logan! Logan did the most important part! # face: excited
Logan: I did the spark! # face: cheering
Pipwick: Luminari, I don't even know how to thank you. # face: proud
Pipwick: You've saved the whole realm. All five lanterns are shining again! # face: happy
Henry: So... what happens now? Do we go home? # face: unsure
Pipwick: I'm afraid so. Now that the dark is gone, the lantern will take you back. # face: sad
Pipwick: You'll wake up in your own beds, and you'll remember every bit of it. # face: proud
Tristan: Will we ever come back? Will we see everybody again? # face: unsure
G-Mom: That depends on whether the realm needs you again. # face: presenting
G-Mom: But you'll see all of us at home, won't you? Aunt Kayla, Uncle Ryan, your mom, your dad.
G-Mom: They won't remember any of this when they wake up. But they'll love you every bit as much.
Pipwick: It's time, Luminari. Put your hands on the lantern, one last time. # face: happy # face: bedimurk neutral
# sound: lantern_glow
Pipwick held out his lantern, now shining with the light of all five lanterns at once.
Henry: Bye, Pipwick. Thanks for picking us. # face: smiling
Pipwick: Thank YOU for coming. I couldn't have asked for better heroes. # face: sad
Pipwick: Or better friends. # face: happy
Tristan: Bye, G-Mom. See you at home. # face: smiling
G-Mom: Sooner than you think. Now off you go. # face: waving
Logan: Bye-bye! Beep beep! # face: waving
# sound: magic_shimmer
The brothers looked at each other one last time, then placed their hands on the lantern together.
# sound: portal_enter
# with: nobody # picture: lantern_light # flash: gold 0.6 # sparkles: gold 0.6 # push: 20
Warm light wrapped all the way around them.
They felt themselves lifting, floating, rising up through the clouds and the stars.
And all around them, they could hear the voices of everyone they loved...
Aunt Kayla: Bravo, mes chéris!
Uncle Ryan: That's my nephews!
Mom: I'm so proud of you, Sheehan boys! # picture: hug_mom, lantern_light
Dad: Love you guys! # picture: hug_dad, lantern_light
G-Mom: We love you! # picture: hug_gmom, lantern_light
# picture: lantern_light
And then... everything was quiet.
# wait: 1.0
# picture: none
-> game_epilogue

// --- EPILOGUE ---
// The family comes to the bedroom door one at a time, G-Mom last, and speaks straight into the camera: the player is
// in the boys' beds. "bedroom_door" and "bedroom_window" are close rooms (config.ts: closeRooms): everyone there wears
// their "home" sprites, drawn hips up and looking out at the player. The boys answer in full pictures of their own.
// Someone small in the doorway (Logan) stands in front of the others. Row, left to right: Kayla, Ryan, G-Mom, Mom, Dad.
= game_epilogue
# room: bedroom_door # time: day # with: nobody # music: epilogue 2 # picture: bed_morning # push: 24
# wear: mom home # wear: ryan home # wear: kayla home # wear: dad home # wear: logan home # wear: gmom home
...
Tristan opened his eyes slowly.
He was in his own bed. The storm was gone, and bright morning sunshine was pouring in through the window.
G-Mom's little crystal still hung there on its string, sparkling in the sun.
Across the room, Henry was sitting straight up in bed, with his hair sticking out everywhere.
Tristan: Henry... was that real?
Henry: I think so! I remember everything! The library, and the giant tree, and the crystals...
Tristan: And the giant metal spiders.
Henry: And Bedimurk's new glasses!
They looked at each other, both wondering the very same thing.
Tristan: We actually did it. # picture: morning_tristan, bed_morning
Henry: We saved the realm! # picture: morning_henry, bed_morning

# picture: door_open, bed_morning # push: 14
Mom: Boys? Are you up? Everybody's here! # wait: 0.6
# picture: none # with: mom # push: 18
Mom leaned in through the doorway, with her book tucked under one arm.
Mom: Good morning, sleepyheads! G-Mom's downstairs, and Aunt Kayla and Uncle Ryan just got here with Logan.
The whole family had come over for breakfast, and nobody was allowed to start until the boys came down.
Tristan: Mom... do you remember anything? About a Crystal Conservatory? # picture: morning_tristan, bed_morning
Mom: A crystal what? # picture: none # face: surprised
Mom: That sounds like a book I'd love. Did you have a fun dream? # face: neutral
Henry: It wasn't a dream! We— # picture: morning_henry, bed_morning

# picture: none # push: 18
When Mom didn't come back downstairs, they sent Uncle Ryan up to see what was taking so long. # with: ryan, mom
Uncle Ryan: Morning, fellas! You two look like you climbed a mountain in your sleep.

When Uncle Ryan didn't come back either, they sent Aunt Kayla, who was still working her crochet hook on a little red pouch. # with: kayla, ryan, mom # push: 18
Henry: Aunt Kayla! What are you making? # picture: morning_henry, bed_morning
Aunt Kayla: I'm not sure, actually. I just woke up this morning with the idea stuck in my head. # picture: none
Aunt Kayla: I was thinking one for Tristan in red and black, and something in blue and gold for you, Henry.
// CUT (recorded; the camera is the boys now): The brothers looked at each other, and tried very hard not to grin.

Then Dad came up to get everybody, but he only made it as far as the door, because one of the hinges was squeaking. # with: kayla, ryan, mom, dad # push: 18
Dad: Nope, I've got it! Don't need any help!
Dad: ...Actually, Tristan, could you grab me that crescent wrench?

Mom was telling everybody about the book she was reading, acting out all the best parts. # face: mom surprised
And Logan was zooming his toy truck all over the floor. # enter: logan # face: mom neutral
By now there was nobody left at the breakfast table but G-Mom.
The whole room was full of noise and laughing, and it was the best sound the boys had ever heard.

The doorway is empty for a moment. # silent # with: nobody
Then the boys looked up, and there was G-Mom. # with: gmom # push: 30 # wait: 0.6
She didn't say a word. She just stood in the doorway and looked at them, and they looked at her. # wait: 0.8
// Only the wink: nothing is said over it.
// CUT (recorded): She caught the boys' eyes, and gave them the tiniest wink.
G-Mom winks at the two of you. # silent # face: gmom wink
And waits. # silent # wait: 1.2 # face: gmom neutral
// CUT (recorded; said to each other, past the camera). To bring them back, move "# with: gmom, mom" up to the first:
//   G-Mom: Let them wake up, Lauren. They look like they've had quite the adventure.
//   Mom: Adventure? They've been asleep all night!
G-Mom: Well I think sometimes dreaming is the best kind of adventure. # wait: 0.8
# sound: lantern_glow
For just a moment, the boys could have sworn they saw a little spark of light in her eyes.
G-Mom: Now, come on down when you're ready. I brought a carrot cake.
Mom: For breakfast?! # with: gmom, mom # face: surprised
G-Mom: It's healthy! It has carrots in it. # face: mom neutral # face: gmom wink

Everybody headed downstairs for cake, laughing and talking all at once. Only Logan stayed, driving his truck around the rug. # with: logan
// By the window now, with the door shut: just G-Mom and the boys.
# room: bedroom_window # with: gmom # push: 30
G-Mom came all the way in, and closed the door behind her. It didn't squeak one bit.
She glanced at the door to make sure nobody was listening, then leaned in close.
G-Mom: You want to know how I knew about the carrot cake, don't you?
Tristan: G-Mom... were you really there? Or was it just... # picture: morning_tristan, bed_morning
G-Mom: Just a dream? # picture: none
G-Mom reached into her cardigan pocket and pulled out something small and glowing. # face: gmom presenting # sound: lantern_glow 0.5 # push: 24
It was a crystal, just like the ones that sang in the Conservatory.
Henry: That's—! # picture: morning_henry, bed_morning
G-Mom: I was just about your age when Pipwick first came knocking on my window. # picture: none
G-Mom: The Crystal Conservatory was always my favorite place. That's where I learned the song of light.
Tristan: The song the crystals sang! The one you sang to Mom! # picture: morning_tristan, bed_morning
G-Mom: The very same. # picture: none
Henry: You were a Luminari too?! # picture: morning_henry, bed_morning
G-Mom: Where do you think you got it from? It runs in the family. # picture: none
G-Mom: The guardians never remember, once they wake up. But the Luminari always do.
G-Mom: Why do you think I gave you that crystal for your window?
# with: nobody # push: 14
The boys looked over at the little crystal in the window, sparkling away in the sun.
G-Mom tucked her crystal back into her pocket. # with: gmom # face: gmom neutral
G-Mom: Now, this stays between us. Some adventures are meant to be secrets.
Henry: We won't tell anybody! # picture: morning_henry, bed_morning
Tristan: But will we ever get to go back? # picture: morning_tristan, bed_morning
G-Mom: If the realm ever needs you again, Pipwick will find you. He always does. # picture: none
G-Mom: But for now, you've earned a rest. And a big slice of carrot cake.
Tristan: With the cream cheese frosting? # picture: morning_tristan, bed_morning
G-Mom: Would I make it any other way? # picture: none # face: wink

# sound: lantern_glow # picture: truck_glow, bed_morning # push: 14
Then, just for a second, the truck's little headlights flickered with a soft golden glow.
Logan: My truck did a spark!
// CUT (recorded): Tristan and Henry looked at Logan. Then they looked at G-Mom.
# picture: none # face: gmom neutral
G-Mom just smiled, and took another sip of her tea.
G-Mom: Well. I suppose Pipwick had better start learning about trucks.

// The last words, over what they did, then the whole family in the doorway, looking at the two of you.
# room: bedroom_door # with: nobody # picture: realm_lit, lantern_light # push: 14
They had saved a realm.
# picture: bedimurk_glasses, lantern_light # push: 14
They had made a new friend out of someone who only needed to be understood.
# picture: hug_mom, lantern_light # push: 14
And they had found out that family, whether in a magical kingdom or around the kitchen table,
# picture: none # with: kayla, ryan, gmom, mom, dad, logan # push: 30
is the brightest light of all. # wait: 1.0
// The Ren'Py version unlocks the arcade (minigame replays) here; it comes back with the new minigames.
# wait: 1.0
THE END
# wait: 2.0 # picture: hug_dad, bed_morning # push: 14
Thank you for playing
# picture: title
SPARKS OF THE BEACON
# wait: 2.0 # picture: bed_morning # push: 24
Created with love for
Tristan and Henry
# wait: 2.0 # picture: lantern_light
May your light always shine bright.
# wait: 3.0
-> END
