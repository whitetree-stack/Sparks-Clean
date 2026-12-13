// Region 1: the Luminous Library. Guardian: Aunt Kayla. Lantern of Knowledge.
// Minigame: rune decode (Ren'Py: minigames/library_minigames.rpy). Not rebuilt yet; a stand-in picture shows where it goes.

=== region_1_library ===
// EFFECT: light burst as they arrive.
# room: library_outside # time: day # with: tristan, henry, pipwick # music: library 2 # ambience: library 2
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
Henry: I hope they are nice. # face: unsure
Pipwick: Oh, I'm sure you'll get along just fine. # face: happy
The boys took a deep breath and approached the colossal structure, stepping through the grand doors.
-> inside

= inside
// EFFECT: books floating through the air.
# room: library_inside # with: henry, tristan, pipwick # face: henry surprised # face: tristan unsure # face: pipwick neutral
The library was stacked to the ceiling with rows and rows of books.
Every sound echoed softly, and the air smelled like old paper and leather.
Henry: It's so quiet...
Tristan: Feels like the whole place is holding its breath.
Pipwick: Perhaps I should try and call the Guardian to- # face: nervous
// EFFECT: light burst as Aunt Kayla appears.
# enter: kayla # face: kayla waving
Aunt Kayla: You made it! I was beginning to think you were lost.
Tristan: Aunt Kayla?! # face: confused # face: henry skeptical # face: pipwick happy # face: kayla neutral
Aunt Kayla: Yes! Well... something like her, anyway. I'm a memory made of light. I only exist in this moment.
Henry: Wait, time-out. For real? # face: skeptical
Aunt Kayla: For real.
Pipwick: I think it's about time I take my leave... # face: nervous
Pipwick: Good luck, Luminari! # face: happy
// EFFECT: light burst as Pipwick leaves.
# exit: pipwick
Henry: This is... weird. # face: skeptical
Tristan: Yeah, and she's a little creepy too. # face: confused
Aunt Kayla: Well that is a bit rude. # face: annoyed
Tristan: Sorry. I didn't mean it like that. # face: neutral
Aunt Kayla: It's quite alright. # face: neutral
Henry: I don't mean to interrupt but... # face: smiling
Henry: What happened to the library? # face: unsure
-> the_lantern_of_knowledge

= the_lantern_of_knowledge
Aunt Kayla: Oh, the books? I thought you might notice. # face: presenting
Aunt Kayla: Welcome to the Luminous Library, home of the Lantern of Knowledge.
Aunt Kayla: I wish it looked a bit more welcoming, but... # face: annoyed
Aunt Kayla: The Lantern of Knowledge has gone dark. Its darkness has invited chaos.
Henry: Pipwick told us about Bedimurk. Did he do this? # face: unsure
Aunt Kayla: That grumpy old raccoon? Yes, I'm afraid so. # face: neutral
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
Aunt Kayla: Exactly! # face: presenting
Aunt Kayla: Can you imagine what will happen when the entire realm's thoughts look like this?
Henry: That sounds... bad.
Aunt Kayla: Very bad. If the Lantern of Knowledge remains dark, the entire realm could fall into chaos. # face: annoyed
Tristan: So what do we do? # face: smiling
Aunt Kayla: We need to restore the language of light. And to do that, we must put things in order. # face: neutral
Henry: So we just... fix the books?
Aunt Kayla: Yes, we will sort the books by helping to rewrite their contents. # face: presenting
Tristan: But we have no idea how to read these languages! These letters look like someone spilled spaghetti! # face: confused
Aunt Kayla: Oh, you thought we needed your help with *easy problems*? # face: neutral
Aunt Kayla: I know you can do it. Pipwick found you both for a reason. # face: annoyed
Tristan: Alright, I guess there's no harm trying... # face: neutral
Henry: As long as we don't have to read anything out loud. # face: smiling
Aunt Kayla: Reading out loud helps us all understand better. I recommend it! # face: presenting
Aunt Kayla: Now, shall we get started?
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
Aunt Kayla: Well done! You've restored order to the library!
Tristan: That was... actually kind of fun. # face: smiling # face: henry smiling
Henry: Yeah, I didn't think I'd enjoy a word puzzle.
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
Pipwick: But let's stay focused, here. We have more to do! # face: offended
Henry: More puzzles? # face: skeptical
Pipwick: Not here, but yes! There are other regions in this realm that need our help. # face: proud
Aunt Kayla: With each section you complete, the Lantern will shine brighter. # face: shrug
Tristan: Alright, let's do it! # face: determined
Henry: Yeah, let's go! # face: determined
Aunt Kayla: I'm so proud of you both. You are truly illuminating. # face: neutral
Aunt Kayla: Good luck on your next region! # face: presenting
Tristan: Will we see you again? # face: neutral
Aunt Kayla: Oh, perhaps. But if not me, then you will see the *real* Aunt Kayla when you return home. # face: neutral
Henry: You mean *if* we return home. # face: skeptical
Aunt Kayla: Yes, Henry. If. # face: annoyed
Pipwick: Oh, come now. Don't be so gloomy! # face: nervous
Pipwick: We are off to an excellent start, and I just know you boys will keep up the great work. # face: happy
Pipwick: Onward to the next region!
Tristan: Bye, Aunt Kayla! # face: smiling
Henry: Enjoy your books! # face: smiling
Aunt Kayla: Goodbye, boys! Be careful out there. # face: waving
# exit: kayla
Pipwick held out his lantern, its light pulsing warmly.
Pipwick: Okay, Luminari, time to move on. # face: proud # face: henry unsure # face: tristan unsure
Pipwick: The next stop is the Ironwood Valley.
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
