// The Crossroads: after the library, the boys choose the valley, the conservatory and the clocktower in any order.
// Once all four lanterns are lit, the way to the Eternal Skybridge opens.
// The Ren'Py version also has an arcade for replaying minigames; that comes back when the minigames are rebuilt.

VAR library_complete = false
VAR valley_complete = false
VAR conservatory_complete = false
VAR clocktower_complete = false

=== function beacons_lit() ===
~ return library_complete + valley_complete + conservatory_complete + clocktower_complete

=== navigation_hub ===
{ beacons_lit() >= 4: -> finale | -> choose }

= choose
# room: crossroads # time: day # with: pipwick # face: pipwick happy # music: hub 2 # ambience: forest 2
{ beacons_lit():
- 1:
    Pipwick: Wonderful work restoring the Library's beacon, Luminari!
    Pipwick: Now, three more beacons await your help. Where would you like to go next?
- 2:
    Pipwick: Two beacons now shine bright! The realm grows stronger!
    Pipwick: Two more regions need your help. Which shall we visit?
- else:
    Pipwick: Three beacons restored! Just one more to go!
    Pipwick: Only one region remains darkened. Shall we head there now?
}
Pipwick: Where should we go next? # face: proud
+ {not valley_complete} [The Ironwood Valley (Uncle Ryan)]
    Pipwick: To the Valley we go! Hold tight!
    -> travel(-> region_2_valley)
+ {not conservatory_complete} [The Crystal Conservatory (Mom)]
    Pipwick: The Conservatory awaits! Let's restore its song!
    -> travel(-> region_3_conservatory)
+ {not clocktower_complete} [The Celestial Clocktower (Dad)]
    Pipwick: Time to fix time itself! To the Clocktower!
    -> travel(-> region_4_clocktower)

= finale
# room: crossroads # time: day # with: pipwick # face: pipwick happy # music: hub 2 # ambience: forest 2
Pipwick: Luminari! You've done it!
Pipwick: All four regional beacons have been restored! # face: proud
Pipwick: But our work isn't finished. Bedimurk still lurks at the Eternal Skybridge. # face: worried
Pipwick: He's making his final stand, trying to extinguish the last beacon.
Pipwick: Are you ready for the final challenge? # face: offended
-> ready

= ready
+ [We're ready! Let's finish this!]
    Pipwick: That's the spirit! To the Eternal Skybridge! # face: proud
    Pipwick's lantern blazed with the combined light of four restored beacons...
    This was it. The final journey.
    -> region_5_skybridge
+ [Let us prepare a moment...]
    Pipwick: Of course! Take your time. The fate of the realm can wait a moment. # face: happy
    Pipwick: When you're ready, just say the word!
    -> ready

=== travel(-> region) ===
# picture: lantern_light
Pipwick's lantern glowed bright, and the world dissolved into light...
# picture: none
-> region
