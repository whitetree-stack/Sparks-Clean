// Region 1: the Luminous Library. Guardian: Aunt Kayla. Lantern of Knowledge.
// Minigame: Book Catch. Aunt Kayla teaches French in real life, so her lines carry a little French (Ryan: French only, no Spanish).
// Bedimurk is glimpsed here for the first time, and leaves his cracked goggles behind (the first of his clues).

=== region_1_library ===
# room: library_outside # time: day # with: tristan, henry, pipwick # music: library 2 # ambience: library 2 # burst: gold middle 0.5 # push: 16
# face: tristan neutral # face: henry neutral # face: pipwick neutral
The brothers arrived at the grand entrance of the Luminous Library.
Tristan: Whoa, that's the biggest library I've ever seen! # face: surprised
Henry: It's bigger than our whole neighborhood! # face: surprised
Pipwick: Welcome to the Luminous Library, home of the Lantern of Knowledge. # face: proud
Pipwick: As good a place to start as any, I'd say.
Pipwick: Let's pop inside and see if the Guardian of Knowledge is in.
Henry: What's a Guardian of Knowledge? # face: surprised
Pipwick: Someone who looks after a whole region. Every region has one.
Tristan: Oh, so kind of like a librarian? # face: confused
Pipwick: Much more than just a librarian! Here, the guardian keeps everything in order and makes sure no knowledge gets lost.
Henry: Is the guardian a dragon? Please say it's a dragon. # face: excited
Pipwick: Certainly not! Dragons are terrible with books. # face: offended
Tristan: That's because dragons are too busy winning fights. # face: smiling
Henry: Not against five hippogriffs, they're not! # face: smiling
Pipwick: I assure you, the Guardian of Knowledge is neither dragon nor hippogriff. Now, in we go! # face: happy
The boys took a deep breath and approached the colossal structure, stepping through the grand doors.
-> inside

= inside
// The library's own life is drifting pages (config.ts: roomLife).
# sparkles: gold 0.3
# room: library_inside # with: henry, tristan, pipwick # face: henry surprised # face: tristan unsure # face: pipwick neutral
The library was stacked to the ceiling with rows and rows of books.
Every sound echoed softly, and the air smelled like old paper and leather.
Henry: It's sooo quiet in here...
Tristan: I'm afraid to even talk.
High above them, something shifted on the top shelf: a hunched shape in a long, dark robe. # picture: bedimurk_library, none # push: 14
# wear: bedimurk robe # enter: bedimurk # face: bedimurk surprised # face: henry determined
Henry: Hey! Who's up there?
Pipwick's lantern swung toward the shape. Two eyes squinted in the glow, and a paw flew up to cover them.
# exit: bedimurk
The shape scrambled over the top of the shelf and was gone, with a clatter of falling books. # picture: none
Tristan: Did you see that? # face: unsure
Pipwick: That was HIM! # face: frustrated
Pipwick: Perhaps I should try calling the Guardian, just to be safe— # face: nervous
# enter: kayla # face: kayla waving # burst: purple kayla 0.6
Aunt Kayla: Bonjour, mes chéris! You made it! I was starting to think you'd gotten lost.
Tristan: Aunt Kayla?! # face: surprised # face: henry surprised # face: pipwick happy # face: kayla neutral
Aunt Kayla: Oui, c'est moi! Well... the realm's version of me. The real me is fast asleep at home with a crochet hook in her hand. # face: shrug
Henry: Wait, is it really you? # face: skeptical
Aunt Kayla: Really, truly me.
Pipwick: I'll, ah... keep watch by the door, in case he comes back. # face: nervous
Pipwick: Not because I'm hiding. Good luck, Luminari! # face: offended
# exit: pipwick # burst: gold pipwick 0.4
Henry: This is sooo weird. # face: skeptical
Tristan: Yeah, but good weird. She even sounds just like her. # face: smiling
Aunt Kayla: Well, I should hope so! # face: presenting
Henry: Quick question: why are there books flying around in the air? # face: unsure
-> the_lantern_of_knowledge

= the_lantern_of_knowledge
Aunt Kayla: Oh, the books? I had a feeling you'd notice. # face: presenting
Aunt Kayla: This is the Luminous Library, where the Lantern of Knowledge lives.
Aunt Kayla: I just wish it looked a little more orderly right now. # face: annoyed
Aunt Kayla: The Lantern has gone dark, you see, and once the light went out, everything started falling apart.
Henry: Was that Bedimurk up on the shelf? Did he make all this mess? # face: unsure
Aunt Kayla: That sneaky raccoon? I'm afraid so. # face: neutral
Aunt Kayla: He snuck in through the shadows and drained the lantern's light while I was busy shelving books.
Aunt Kayla: And all he left behind were muddy pawprints and knocked-over candles. # face: annoyed
Tristan: Why doesn't somebody just stop him? # face: confused
Aunt Kayla: Oh, he's a slippery one. He knows every dark corner better than anybody.
Aunt Kayla: By the time you spot his shadow, he's already gone.
Tristan: Well, he made a really big mess. # face: neutral
Aunt Kayla: He sure did. And without the Lantern's light, the language of this realm is starting to fade.
Aunt Kayla: The books here aren't like the books back home.
Henry: What do you mean? # face: unsure
Aunt Kayla: These books are the *knowledge itself*, written in little symbols made of light. # face: presenting
Tristan: Wait, so the books are alive? # face: confused
Aunt Kayla: Sort of, yes! They are the primary source of the metaphysical epistemology of the realm. # face: shrug
Aunt Kayla: And right now, all that knowledge is... well, a big jumble. # face: annoyed
Aunt Kayla: Ya know when you try to say something, but you just can't find the right words? # face: neutral
Henry: Like when I have SO many ideas that they all get stuck? # face: skeptical
Tristan: Or when I'm super excited to talk about something and my words come out all mixed up. # face: neutral
Aunt Kayla: Exactly! We all have those moments. # face: presenting
Aunt Kayla: Now imagine a whole realm getting stuck like that, all at once. Every thought, feeling, word... even reality itself.
Henry: That sounds bad.
Aunt Kayla: It is bad. If the Lantern stays dark, the whole realm could fall to entropic chaos. # face: annoyed
Tristan: So how do we fix it? # face: smiling
Aunt Kayla: We restore the language of light; and to do that, we put everything back in order. # face: neutral
Henry: Can we fix the books, too?
Aunt Kayla: That's exactly the job! Every rune in this library belongs in a book, but when the Lantern went dark, they slipped right off their pages. # face: presenting
Aunt Kayla: If you put each one back where it belongs, the language comes back with it, bringing order and consistency to our realm once again.
Henry: But I can't read these! They look like spaghetti! # face: confused
Aunt Kayla: Oh, you thought we needed The Luminari to help us with *easy problems*? # face: neutral
Aunt Kayla: You don't have to read them yet. You just have to match them, because every rune knows its own book. # face: presenting
Aunt Kayla: I know you can do it. Pipwick brought you both for a reason.
Tristan: Well, I guess we can try. # face: neutral
Henry: Is there gonna be a test after? # face: smiling
Aunt Kayla: There's always a test at the end! # face: shrug
Henry: Awww, man. # face: determined
Aunt Kayla: Now, are we ready to get started? # face: presenting
The Guardian waved her hand, and the boys were presented with their first challenge.
-> rune_decode

= rune_decode
# with: tristan, henry # face: tristan neutral # face: henry neutral
The boys found an empty shelf with peculiar symbols floating in the air.
Some of the symbols looked as if they were recently written, while others had faded with age.
Each symbol appeared unfamiliar, yet meaningful, as if they were made of the concepts they represented.
Tristan: Oh, these must be the runes! They're like letters but more powerful. # face: surprised
Tristan: They just need to be put back where they belong. # face: determined
Henry: Yeah, let's do it! # face: determined
# enter: kayla # face: kayla presenting
Aunt Kayla: Pay attention, here they come!
// Book Catch plays once this line is read: five shelves, Tristan and Henry taking turns.
Aunt Kayla: Catch each rune in the book that bears its mark, and the Lantern of Knowledge will shine again. # game: book_catch
// CUT (recorded; it was in the present tense): The runes glow, one by one, safe in their pages once more.
But up on its stand, the Lantern of Knowledge only flickered, like a candle in a draft.
Henry: Aww, come on! We caught every single one! # face: frustrated
Aunt Kayla: You did! But runes are like letters. They don't mean much until you put them together. # face: presenting
She led them to a tall stone wall, where dozens of glowing rune stones hung in rows.
Tristan: So we have to match them up? # face: unsure
// Rune Match plays once this line is read: eight walls, taking turns.
Aunt Kayla: Exactly! Swap two that are side by side. When three of a kind line up, they'll send their light to the Lantern. # face: neutral # game: rune_match
The last stones lined up, and light came pouring into the Lantern of Knowledge until it blazed like a little sun.
-> conclusion

= conclusion
# room: library_inside # with: henry, kayla, tristan # face: kayla cheering # face: henry cheering # face: tristan cheering
Aunt Kayla: Très bien! Magnifique! You put the whole library back in order!
Tristan: That was so fun! # face: smiling # face: henry smiling
Henry: Can we do it again? Please, please?
Aunt Kayla: Thank you both so much. This place feels brighter already. # face: presenting
# enter: pipwick # face: pipwick happy # burst: gold pipwick 0.5
Pipwick: Hooray! You did it!
Pipwick: I can feel the knowledge coming back already!
Aunt Kayla: It certainly is, Pipwick. # face: neutral
Tristan: Wait, you two know each other? # face: confused
Aunt Kayla: Oh yes, Pipwick and I go way back. # face: presenting
Pipwick: Aunt Kayla is the best! She helped me pass my Elvish exams in high school! # face: proud
Aunt Kayla: I hope you're still practicing every day, Pipwick. # face: neutral
Pipwick: Of course! Well... most days. # face: nervous # face: tristan smiling
Aunt Kayla: Then say "thank you" in Elvish. # face: presenting
Pipwick: ...hantanyë tyen? # face: nervous
Aunt Kayla: Close enough. # face: shrug
Pipwick: Anyway! Let's stay focused, shall we? We have more to do! # face: offended
Tristan: Hey, wait. Look what fell off the top shelf. # face: unsure
Tristan held up a pair of old goggles with dark, smoky lenses. One of the lenses was cracked. # item: goggles tristan # sound: item_pickup 0.5
Aunt Kayla: Those aren't mine. # face: neutral
Henry: Are they Bedimurk's? # face: skeptical
Tristan: But why would a raccoon wear sunglasses? # face: confused
Aunt Kayla: That's a really good question, and good questions are worth thinking about. # face: presenting
Aunt Kayla: Here, Tristan, I made this for you. It's somewhere to keep your clues. # item: pouch kayla held # sound: item_pickup 0.5
She handed him a little crocheted pouch, deep red, with a black drawstring. Tristan tucked the goggles inside. # item: pouch kayla
Henry picked up a book that had tumbled down with the goggles. One corner was chewed, and the cover said "Games for Two." # item: game_book henry # sound: item_pickup 0.5
Henry: He was reading about games? # face: confused
Aunt Kayla: So that's who keeps borrowing it! It's been missing for months. # face: surprised
Tristan: Maybe he's practicing so he can beat us. # face: skeptical
Aunt Kayla: And this is for you, Henry. # face: presenting # item: lantern kayla held # sound: magic_shimmer 0.4
She held out a small brass lantern on a crocheted strap of blue and gold. Inside it glowed the first spark of the Lantern of Knowledge. # item: lantern kayla
Aunt Kayla: Whoever goes first should carry a light. # item: none
// It hangs from his belt from here on: until now he wears the same armor without it (cast.json: stills).
Henry: My very own lantern?! # face: excited # wear: henry armor
Pipwick: Careful! Don't grab it until... oh, never mind. That one's yours. # face: nervous
Henry: Are there gonna be more challenges like that? # face: skeptical
Pipwick: Not here, but yes! There are lots of other regions that need our help. # face: proud
Aunt Kayla: And every lantern you light makes the Great Beacon shine a little brighter. # face: shrug
Tristan: Okay, let's go! # face: determined
Henry: Yeah! Let's go, let's go! # face: determined
Aunt Kayla: I'm so proud of you both. You two are truly illuminating. # face: neutral
Aunt Kayla: Good luck out there! # face: presenting
Tristan: Will we ever see you again? # face: neutral
Aunt Kayla: Oh, maybe! And if not this me, you'll see the *real* Aunt Kayla when you get home. # face: neutral
Henry: But what if we can't get home? # face: skeptical
Aunt Kayla: You will, Henry. I promise. # face: presenting
Aunt Kayla: Oh, and if you run into your Uncle Ryan out there, tell him to be careful. I worry about him wandering in that forest all alone. # face: shrug
Pipwick: We're off to an excellent start, and I just know you boys will keep up the good work. # face: happy
Pipwick: Onward to the next region!
Tristan: Merci, Aunt Kayla! # face: smiling
Henry: Au revoir! # face: smiling
Aunt Kayla: Ha! Look at you two! Bye, boys! Be careful out there. # face: waving
# exit: kayla
Pipwick held out his lantern, its light pulsing warmly.
Pipwick: Right then, Luminari, time to move on. # face: proud # face: henry unsure # face: tristan unsure
Pipwick: Next stop, the Crossroads. Every road in the realm starts there.
Pipwick: And Henry, *now* you can touch the lantern. # face: offended
Henry: Are you sure? Like, really sure? # face: skeptical
Pipwick: Absolutely. Go right ahead. # face: nervous
Henry: We're not gonna get lost again, are we?
Pipwick: No, no. This time the lantern will take us to the right place at the right time. # face: proud
Henry: Okay, 'cause last time we—
# shake: 0.4
Pipwick: *JUST TOUCH THE LANTERN!* # face: frustrated
Pipwick: Please. # face: nervous
Henry: Okay, okay... # face: smiling
Henry reached out and placed his hand on the lantern's frame. A soft glow enveloped them both.
# picture: lantern_light
Then all turned to white and silence. They felt themselves moving, floating through space and time.
# picture: none
~ library_complete = true
-> navigation_hub
