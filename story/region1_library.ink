// Region 1: the Luminous Library. Guardian: Aunt Kayla. Lantern of Knowledge.
// Minigame: Book Catch. Aunt Kayla teaches French and Spanish in real life, so her lines carry a little of both.
// Bedimurk is glimpsed here for the first time, and leaves his cracked goggles behind (the first of his clues).

=== region_1_library ===
// EFFECT: light burst as they arrive.
# room: library_outside # time: day # with: tristan, henry, pipwick # music: stop
# face: tristan neutral # face: henry neutral # face: pipwick neutral
The brothers arrived at the grand entrance of the Luminous Library.
Tristan: Wow... This place is gigantic. # face: surprised
Henry: Yeah, for real. # face: surprised
Pipwick: Welcome to the Luminous Library, home of the Lantern of Knowledge. # face: proud
Pipwick: This is as good a place to start as any.
Pipwick: Let's go inside and see if the Guardian of Knowledge is available.
Henry: Guardian of Knowledge? # face: surprised
Pipwick: Yes, every region has a guardian who watches over it.
Tristan: Like a librarian? # face: confused
Pipwick: More or less. In this region, they help maintain order and ensure the knowledge is preserved.
Henry: Is the guardian a dragon? Please say it's a dragon. # face: excited
Pipwick: Certainly not! Dragons are terrible with books. # face: offended
Tristan: See? Dragons are too busy winning fights. # face: smiling
Henry: Against ONE hippogriff, maybe. # face: smiling
Pipwick: You'll get along with the guardian just fine. Now in we go! # face: happy
The boys took a deep breath and approached the colossal structure, stepping through the grand doors.
-> inside

= inside
// EFFECT: books floating through the air.
# room: library_inside # with: henry, tristan, pipwick # face: henry surprised # face: tristan unsure # face: pipwick neutral
The library was stacked to the ceiling with rows and rows of books.
Every sound echoed softly, and the air smelled like old paper and leather.
Henry: It's so quiet...
Tristan: Feels like the whole place is holding its breath.
High above them, something shifted on the top shelf: a hunched shape in a long, dark robe.
# wear: bedimurk robe # enter: bedimurk # face: bedimurk surprised # face: henry determined
Henry: Hey! Who's up there?
Pipwick's lantern swung toward the shape. Two eyes squinted in the glow, and a paw flew up to cover them.
# exit: bedimurk
The shape scrambled over the top of the shelf and was gone, with a clatter of falling books.
Tristan: Did you see how it covered its eyes? Like the light hurt. # face: unsure
Pipwick: Never mind its eyes! That was HIM! # face: frustrated
Pipwick: Perhaps I should try and call the Guardian to- # face: nervous
// EFFECT: light burst as Aunt Kayla appears.
# enter: kayla # face: kayla waving
Aunt Kayla: ¡Hola, chicos! You made it! I was beginning to think you were lost.
Tristan: Aunt Kayla?! # face: surprised # face: henry surprised # face: pipwick happy # face: kayla neutral
Aunt Kayla: Oui, c'est moi! Well... the realm's version of me. The real me is fast asleep at home with a crochet hook in her hand. # face: shrug
Henry: Wait, time-out. For real? # face: skeptical
Aunt Kayla: For real.
Pipwick: I'll, ah... keep watch by the door. In case he comes back. # face: nervous
Pipwick: Not because I'm hiding. Good luck, Luminari! # face: offended
// EFFECT: light burst as Pipwick leaves.
# exit: pipwick
Henry: This is so weird. # face: skeptical
Tristan: Good weird, though. She even sounds like her. # face: smiling
Aunt Kayla: I should hope so. # face: presenting
Henry: So what happened to the library? # face: unsure
-> the_lantern_of_knowledge

= the_lantern_of_knowledge
Aunt Kayla: Oh, the books? I thought you might notice. # face: presenting
Aunt Kayla: Welcome to the Luminous Library, home of the Lantern of Knowledge.
Aunt Kayla: I wish it looked a bit more welcoming, but... # face: annoyed
Aunt Kayla: The Lantern of Knowledge has gone dark. Its darkness has invited chaos.
Henry: Was that Bedimurk up on the shelf? Did he do this? # face: unsure
Aunt Kayla: That sneaky raccoon? Yes, I'm afraid so. # face: neutral
Aunt Kayla: He snuck in through the shadows and drained the lantern's light while I was shelving books.
Aunt Kayla: Left behind nothing but muddy pawprints and knocked-over candles. # face: annoyed
Tristan: Why doesn't someone just... stop him? # face: confused
Aunt Kayla: He's slippery. And he knows every dark corner better than anyone.
Aunt Kayla: By the time you spot his shadow, he's already vanished into the night.
Tristan: Looks pretty chaotic to me. # face: neutral
Aunt Kayla: Yes, and without the light of knowledge, the language of this realm has begun to fade.
Aunt Kayla: Books in this realm are not the same as books of your realm.
Henry: What do you mean? # face: unsure
Aunt Kayla: These books are the actual *knowledge itself*, encoded in symbols of light. # face: presenting
Tristan: So you're saying the books are... alive? # face: confused
Aunt Kayla: In a manner of speaking, yes. # face: shrug
Aunt Kayla: And all of the knowledge has become... well, disorganized. # face: annoyed
Aunt Kayla: Have you ever tried to say something but had trouble finding the words to say it? # face: neutral
Henry: Yeah, like when my brain is full of ideas but I can't get them out. # face: skeptical
Tristan: Or when I'm so excited to tell someone something that I put the words in the wrong order. # face: neutral
Aunt Kayla: Exactly! It happens to my students all the time, in French and in Spanish. # face: presenting
Aunt Kayla: Now imagine a whole realm stuck like that, all at once.
Henry: That sounds... bad.
Aunt Kayla: Very bad. If the Lantern of Knowledge remains dark, the entire realm could fall into chaos. # face: annoyed
Tristan: So what do we do? # face: smiling
Aunt Kayla: We need to restore the language of light. And to do that, we must put things in order. # face: neutral
Henry: So we just... fix the books?
Aunt Kayla: Every rune in this library has a book it belongs in. When the Lantern went dark, they slipped right off their pages. # face: presenting
Aunt Kayla: Put each one back where it belongs, and the language comes back with it.
Henry: But we can't read any of this! These letters look like someone spilled spaghetti! # face: confused
Aunt Kayla: Oh, you thought we needed your help with *easy problems*? # face: neutral
Aunt Kayla: You don't have to read them yet. You only have to match them. Every rune knows its own book. # face: presenting
Aunt Kayla: I know you can do it. Pipwick found you both for a reason.
Tristan: Alright, I guess there's no harm trying... # face: neutral
Henry: As long as there's no quiz at the end. # face: smiling
Aunt Kayla: There's always a quiz at the end. # face: shrug
Henry: Worth it. # face: determined
Aunt Kayla: Now, shall we get started? # face: presenting
The Guardian waved her hand, and the boys were presented with their first challenge.
-> rune_decode

= rune_decode
# with: tristan, henry # face: tristan neutral # face: henry neutral
The boys found articles and scrolls filled with peculiar symbols.
Some of the symbols looked as if they were recently written, while others had faded with age.
Some of the symbols appeared to be English letters, but others were unfamiliar.
Tristan: I think these are runes! I've read about them in books before. # face: surprised
Tristan: If we can decode the runes, we might be able to read these other symbols! # face: determined
Henry: I'm in! # face: determined
# enter: kayla # face: kayla presenting
Aunt Kayla: Careful now. When the Lantern went dark, the runes slipped out of their books.
// Book Catch plays once this line is read: five shelves, Tristan and Henry taking turns.
Aunt Kayla: Catch each rune in the book that bears its mark, and the Lantern of Knowledge will shine again. # game: book_catch
The runes glow, one by one, safe in their pages once more.
-> conclusion

= conclusion
# room: library_inside # with: henry, kayla, tristan # face: kayla cheering # face: henry cheering # face: tristan cheering
Aunt Kayla: ¡Muy bien! Très bien! You've restored order to the library!
Tristan: That was... actually kind of fun. # face: smiling # face: henry smiling
Henry: Can we do the fast shelf again?
Aunt Kayla: Thank you both for your help. This place feels brighter already. # face: presenting
// EFFECT: light burst as Pipwick returns.
# enter: pipwick # face: pipwick happy
Pipwick: Yay! You did it!
Pipwick: The knowledge is coming back!
Aunt Kayla: Indeed it is, Pipwick. # face: neutral
Tristan: You two know each other? # face: confused
Aunt Kayla: Oh yes, Pipwick and I go way back. # face: presenting
Pipwick: Aunt Kayla is the best! She helped me pass my Elvish exams in high school! # face: proud
Aunt Kayla: I hope you are still practicing every day, Pipwick. # face: neutral
Pipwick: Of course! Well... most days. # face: nervous # face: tristan smiling
Aunt Kayla: Then say "thank you" in Elvish. # face: presenting
Pipwick: ...Lanterns are lovely? # face: nervous
Aunt Kayla: Close enough. # face: shrug
Pipwick: But let's stay focused, here. We have more to do! # face: offended
Tristan: Wait. Look what fell off the top shelf. # face: unsure
Tristan held up a pair of old goggles with dark, smoky lenses. One of the lenses was cracked.
Aunt Kayla: Those aren't mine. And they're far too small for your Uncle Ryan. # face: neutral
Henry: Bedimurk's? # face: skeptical
Tristan: Why would a raccoon need dark goggles? # face: confused
Aunt Kayla: That's a very good question. Good questions are worth keeping. # face: presenting
Aunt Kayla: Here. I made this for you, Tristan. Somewhere to keep your clues.
She handed him a little crocheted pouch, deep red, with a black drawstring. Tristan tucked the goggles inside.
Aunt Kayla: And this is for you, Henry. # face: presenting
She held out a small brass lantern on a crocheted strap of blue and gold. Inside it glowed the first spark of the Lantern of Knowledge.
Aunt Kayla: Whoever goes first should carry a light.
Henry: My own lantern?! # face: excited
Pipwick: Careful! Don't grab it until... oh, never mind. That one's yours. # face: nervous
Henry: More puzzles? # face: skeptical
Pipwick: Not here, but yes! There are other regions in this realm that need our help. # face: proud
Aunt Kayla: With each section you complete, the Lantern will shine brighter. # face: shrug
Tristan: Alright, let's do it! # face: determined
Henry: Yeah, let's go! # face: determined
Aunt Kayla: I'm so proud of you both. You are truly illuminating. # face: neutral
Aunt Kayla: Good luck on your next region! # face: presenting
Tristan: Will we see you again? # face: neutral
Aunt Kayla: Oh, perhaps. But if not me, then you will see the *real* Aunt Kayla when you get home. # face: neutral
Henry: You mean *if* we get home. # face: skeptical
Aunt Kayla: When, Henry. When. # face: presenting
Aunt Kayla: And if you find your Uncle Ryan out there, tell him to be careful. He thinks being big means nothing can hurt him. # face: shrug
Pipwick: We are off to an excellent start, and I just know you boys will keep up the great work. # face: happy
Pipwick: Onward to the next region!
Tristan: Merci, Aunt Kayla! # face: smiling
Henry: ¡Adiós! # face: smiling
Aunt Kayla: Ha! Look at you two. Goodbye, boys! Be careful out there. # face: waving
# exit: kayla
Pipwick held out his lantern, its light pulsing warmly.
Pipwick: Okay, Luminari, time to move on. # face: proud # face: henry unsure # face: tristan unsure
Pipwick: Next stop, the Crossroads. Every road in the realm starts there.
Pipwick: And Henry, *now* you can touch the lantern. # face: offended
Henry: Are you sure? # face: skeptical
Pipwick: Absolutely. Go ahead. # face: nervous
Henry: We aren't going to get lost again or something?
Pipwick: No, no. This time the lantern will take us to the correct place at the correct time. # face: proud
Henry: Okay, because last time-
// EFFECT: screen shake.
Pipwick: *JUST TOUCH THE LANTERN!* # face: frustrated
Pipwick: Please. # face: nervous
Henry: Okay, okay... # face: smiling
Henry reached out and placed his hand on the lantern's frame. A soft glow enveloped them both.
# picture: lantern_light
Then all turned to white and silence. They felt themselves moving, floating through space and time.
# picture: none
~ library_complete = true
-> navigation_hub
