// folktable.js - the hundred who live out of the way. One line each:
// name | body | two colours | what it has | mood: c cute, k creepy, s scary | what it does | voice | what it is like
// voice: wave (s sine, t triangle, q square, w saw), pitch in Hz, notes in semitones, seconds a note; g glide, v wobble rate/depth, z breath, gap between notes
export const TABLE = `
Pip|blob|ffd1e8 ff8fc0|bow|c|hopper|s 920 0,7,12 .08 g1.25|Delighted to meet absolutely anyone.
Mosswick|critter|7fbf6a e8f0c8|earR hat:flower|c|shy|t 660 4,2,0 .12|Grows a daisy and is shy about it.
Glimmet|orb|fff1a0 ffd23a|e2|c|orbit|s 1400 0,3,7,10 .06|A spark that never learned to sit still.
Bumbo|blob|9ad8ff 5aa8e8|e1 hat:party|c|dancer|q 420 0,0,5,0 .1 gap.06|Throws a birthday every single day.
Snorl|slug|c9a8e8 9a78c8|stalk hat:cap|c|sleeper|t 240 0,-5 .5 g.8 z.3|Has been napping since the crater formed.
Tweedle|bird|ffb45a fff0d0|hold:leaf|c|singer|s 1100 0,4,7,4,9 .11|Knows one song and believes in it.
Puddin|frog|8ee05a f8f4a0|e2 hat:crown|c|waver|q 300 0,-7,0 .11 g1.4|Self-crowned monarch of one puddle.
Fizz|jelly|7df3ff c8fbff|e2 glow|c|floater|s 1250 0,2,4,7,12 .05|Carbonated. Do not shake.
Nubbin|grub|f8e0b0 e0b878|ant|c|nibbler|t 780 0,0,3 .07|Is eating. Will keep eating.
Clover|shroom|ff7a8a fff4ee|spots|c|bow|t 590 0,5,2 .14|Impeccable manners, no neck.
Wim|biped|a8c8ff f0d8b0|hat:hard hold:pick|c|curious|q 520 0,4,0,4 .08 gap.03|Junior miner. First week. Very keen.
Dandel|ghost|fff8f0 ffc8d8|bow e2|c|follower|s 860 7,4,0 .18 v6/18|A small ghost who only wants company.
Toffee|critter|d89050 f8e0c0|earL tail|c|follower|s 700 0,12 .09 g1.3|Would follow you to the other side.
Pebblet|golem|b8b0a0 8a8478|e2 leafy|c|shy|t 330 0,3 .09 z.2|Believes it is a very convincing rock.
Bloop|octo|ff9a70 ffd0b0|e2|c|dancer|s 380 0,9,-3,6 .1 g1.6|Eight feet and no rhythm.
Squill|fish|ffcf40 ff8a20|e2 glasses|c|floater|s 990 0,0,7 .07 gap.09|Swims through rock and sees nothing odd in it.
Mimsy|biped|e8a0d8 ffe0f0|earL scarf|c|waver|t 830 0,2,4,2 .1|Has been waving since before you arrived.
Gumdrop|blob|7affb0 30d890|e3 glow|c|hopper|q 610 0,12,7 .06 g1.2|Three eyes, all of them optimistic.
Bramble|critter|8a6a4a c8a878|spines|c|shiver|t 470 3,0,3,0 .07|Prickly outside, anxious inside.
Lumi|jelly|ffb0e8 fff0fa|e2 glow hold:lamp|c|floater|s 1050 0,7,5 .22 v5/12|Keeps a night light for the others.
Crumpet|crab|ff8866 ffd8a0|stalk hold:cup|c|bow|q 350 0,0,0 .05 gap.08|Takes tea at all hours.
Sprocket|bot|c8d4dc 40d0ff|ant|c|curious|q 880 0,7,0,12 .05|A lost robot, still cheerfully on duty.
Noodle|snake|a0e060 f0ffb0|hat:top|c|bow|w 260 0,2,4 .13 g1.15|A gentleman, entirely.
Fuzzby|blob|f0c860 fff0c0|earR stache|c|spinner|t 540 0,4,7,0 .09|Is mostly moustache and goodwill.
Kettle|bot|d09060 ffe0a0|hat:chef hold:spoon|c|nibbler|q 450 0,5,0 .1|Makes soup from minerals. Offers seconds.
Widget|cube|80b0ff e0f0ff|e2 ant|c|spinner|q 720 0,0,12 .06 gap.05|Was a box. Got ideas.
Hootle|bird|9a7a5a f0e0c0|glasses hold:book|c|stare|t 390 0,-4 .25 g.9|Reads about surfaces. Doubts they exist.
Twig|tall|9ac870 d0e8a0|e2 hold:balloon|c|curious|s 760 0,5,9 .12|All leg, one balloon.
Marrow|critter|e8e0d0 ffffff|earL bow|c|hopper|s 1180 0,0,0,7 .05 gap.07|A cave rabbit with somewhere to be.
Sudsy|octo|b0e8ff e8faff|e1 hat:cap|c|waver|s 640 0,6,3 .09 g1.5 z.15|Washes rocks. Takes pride in it.
Pudge|frog|d8a0ff f0d8ff|spots|c|sleeper|q 170 0,0 .32 g1.3|Snores in two keys.
Zinnia|flower|ffa0c0 70c060|e2|c|dancer|t 920 0,3,7,12,7 .09|Sways to music only it can hear.
Momo|beetle|ff5050 202020|spots ant|c|curious|s 830 0,4,0 .06|Lucky, according to itself.
Beeper|bot|ffe060 303030|glow hold:flag|c|hopper|s 1320 0,0 .09 gap.14|Marks the spot. Which spot is unclear.
Waffle|cube|e8b860 a87830|teeth|c|dancer|t 280 0,7,4,7 .11|Square, warm, golden.
Inkling|octo|5060c0 a0b0ff|hat:wizard|c|spinner|s 560 0,11,6,1 .13 v8/22|Apprentice wizard. One spell. Undoes it.
Doodle|snake|ffd040 ff7040|stalk scarf|c|popper|q 670 0,2,0,5 .07|Draws on tunnel walls with its tail.
Chumley|golem|98a8b8 d8e0e8|stache hat:top|c|bow|t 140 0,-2,0 .2|A butler made of granite.
Flit|bat|c090ff ffd0ff|earL|c|orbit|s 1700 0,-3,2 .04|Thinks your helmet is the moon.
Gribble|grub|a0d8c0 508878|teeth hat:hard|c|popper|q 230 0,4,0,7 .08 z.2|Foreman of a crew that never showed up.
Peony|jelly|ffc870 fff0c8|hold:umbrella|c|floater|t 700 0,-2,-4,-2 .2|Prepared for underground rain.
Jinx|critter|404050 ffd040|earL tail glow|c|mimic|s 940 0,6,0 .1 g.7|Does exactly what you do, but better.
Ozzie|crab|50c8a0 c0f0d8|e2 hold:drum|c|dancer|q 120 0,0,12,0 .06 gap.1|The whole band.
Nim|biped|ffe8c0 c08040|hat:party hold:bell|c|follower|s 1500 0,4 .3|Rings once when happy. Often happy.
Quill|bird|70d0e0 ffffff|hold:map|c|curious|t 1000 0,3,0,3,8 .06|Cartographer. The map is upside down.
Thimble|spider|e0b0f0 604870|e2 hat:cap bow|c|shy|s 1600 0,2,4 .045|Knits. Mostly socks, eight at a time.
Lurk|eye|d8d8c8 508040|e1|k|stare|w 190 0,-1 .45 v3/6|Has not blinked. Will not.
Sallow|tall|c8c8b0 202018|e2 glow|k|angel|s 330 0,-6 .5 g.85 z.4|Only moves when you look away.
Murmur|ghost|8890a8 303848|e3 glow|k|follower|t 210 0,1,0,-1 .2 v11/14 z.5|Repeats things you have not said yet.
Skitterjack|spider|2a2028 ff3030|e5 glow|k|popper|q 1900 0,-5,2,-7 .025|Lives in the gap behind you.
Grinsby|cube|3a3a48 ffffff|teeth glow|k|stare|w 110 0,6 .3 g.95|Is smiling about something.
Pallid|grub|e8e0d8 a89890|e2|k|curious|t 260 0,0,-3 .17 v7/25|Soft, pale, far too interested.
Knock|biped|6a5a4a 2a1c10|e1 hold:key|k|bow|q 90 0,0,0 .06 gap.2|Asks to be let in. There is no door.
Drip|slug|60a070 c0ffb0|stalk glow|k|nibbler|s 440 0,-12 .16 g.5|Leaves a shine on everything.
Vell|jelly|604080 c080ff|e5|k|floater|s 280 0,6,1,7 .35 v4/30|Hums in a key that hurts teeth.
Hollow|skull|d8d0b8 302820|glow|k|stare|w 130 0,-2,-4 .3 z.6|Remembers being much taller.
Mildew|shroom|7a8a5a c8d0a0|spots e3|k|popper|t 180 2,0,2,0 .14 z.5|Spreads when nobody is checking.
Ticktock|bot|8a6a30 ff5020|e1 hold:mug|k|mimic|q 1000 0,0 .03 gap.47|Counting down. Will not say to what.
Gauze|ghost|d0d8d0 606868|e2 scarf|k|angel|s 620 0,-1,-2,-3 .25 v9/20|Was somebody's curtain once.
Nettle|flower|806090 304020|teeth e1|k|nibbler|w 350 0,3,-3 .09 z.3|Would like a finger. Just one.
Crook|tall|4a4038 d0a040|hat:wizard hold:bone|k|curious|w 100 0,3,2 .25 g1.1|Collects other people's left boots.
Mirk|blob|18101c c040ff|e5 glow|k|hider|s 150 0,7,-5 .3 g1.4|A puddle with opinions.
Widow Fen|spider|383040 b0ffb0|hat:top hold:lamp|k|bow|t 410 0,-3,-1 .28 v5/10|Receives visitors on no fixed day.
Echo|orb|b0c0d0 405060|glow|k|mimic|s 520 0,0,0,0 .14 gap.22|Says your footsteps back to you.
Puppet|biped|d8b890 802020|stalk bow|k|dancer|q 780 0,-1,0,1 .1 v13/40|The strings go up into solid rock.
Gloam|bat|2a2a40 ffb000|teeth glow|k|hider|s 2100 0,-12 .07 g.6|Hangs from floors.
Seep|octo|3a5a40 90ff70|e3 glow|k|shiver|w 75 0,1 .4 z.7|Comes through cracks one arm at a time.
Morrow|bird|202030 ff4040|e1 hat:top|k|stare|w 480 0,-7 .2 g.75 z.3|Knows the date. Not this year's.
Nib|beetle|101418 40ffd0|glow hold:book|k|curious|q 1400 0,1,0,1,0 .03|Takes notes on you.
Wheeze|frog|9a9a70 505030|e2|k|sleeper|w 95 0,-3 .6 z.9 g.8|Breathes in. Rarely out.
Candle Jo|shroom|f0e8d0 ff9020|e2 glow hold:lamp|k|follower|t 310 7,3,0,-5 .3|Lights the way somewhere else.
Spindle|tall|e0e0e8 101010|e5|k|shiver|s 2400 0,-2 .05 z.2|Too many joints, all of them busy.
Lisp|snake|708060 ffe080|e1 glow|k|mimic|z 3200 0,-4 .2|Whispers your name. Gets it slightly wrong.
Umber|golem|5a4030 ffa030|glow e1|k|angel|w 55 0,0 .7 v2/5|Closer than it was.
The Collector|crab|6a3050 ffd0a0|hat:crown hold:key|k|popper|t 160 0,8,3,11 .15|Has one of everything. Not you, yet.
Tallow|slug|f0e0a0 806020|e3 hat:flower|k|shy|s 230 0,2,-2 .35 g1.2|Wears a flower it should not have found.
Whisker Man|critter|5a5a60 e8e8e8|stache e2 earR|k|stare|q 140 0,-1,-2 .18 v6/8|A cat, if nobody ever explained cats.
Lantern Mother|fish|182830 a0ffe0|glow teeth hold:lamp|k|floater|s 200 0,5,3 .6 v3/9|Sings to whatever comes near the light.
Parch|biped|c8a870 604020|e2 glow hat:cap|k|waver|w 700 0,-2,-5 .12 z.8|Would love a sip of anything.
Gape|flower|c03040 501018|teeth e2|s|lunger|w 82 0,6,0 .22 z.6 g1.5|All mouth, and it has seen you.
Ragmaw|blob|601820 ff2020|teeth e3 glow|s|lunger|w 65 0,-3,4 .2 z.5|Hungry in a way that echoes.
Old Grinder|grub|8a2a2a d08060|teeth horn|s|lunger|w 48 0,0,7 .26 z.8|Ate a drill once. Liked it.
Threnody|ghost|101018 ff4060|e2 glow horn|s|angel|w 440 12,11,6,0 .4 v7/45|The thing the other ghosts run from.
Scree|bat|3a0810 ff8000|teeth wings horn|s|orbit|w 1500 0,-6,1,-9 .1 z.4 g.5|You hear it before the dark moves.
Mawbelly|frog|284018 c0ff20|teeth glow|s|hopper|w 58 0,-5 .45 z.4 g.7|Swallows boulders whole and sighs.
Cragjaw|golem|282428 ff3000|teeth glow horn|s|curious|q 42 0,1,0 .3 z.7|The mountain's bad tooth.
Vex|spider|180008 ff0030|e5 teeth glow horn|s|lunger|q 2600 0,-13,-6 .08 z.5 g.4|Eight legs, no patience.
Nullface|tall|0c0c10 e8e8ff|glow|s|angel|s 46 0,0 1.2 v1/3|It has no face and it is looking.
Kraa|bird|101010 d01818|teeth horn e2 glow|s|lunger|w 900 0,-2,-9 .15 z.6 g.6|Screams first. Asks nothing.
Undertow|octo|100830 8020ff|teeth e1 glow|s|shiver|w 36 0,7,3 .5 v4/6|The floor near it forgets to be solid.
Splinter|beetle|201808 ffb000|horn teeth glow|s|lunger|q 190 0,12,-1,11 .06 z.3|Armoured, angry, very small grudge.
Hushwyrm|snake|2a0a3a ff50ff|horn teeth glow wings|s|curious|w 70 0,-4,-8,-12 .35 v5/8|Coils around silence until it breaks.
Jawbone Jim|skull|e8e0c0 ff2000|glow hat:hard teeth|s|popper|q 75 0,0,-12 .12 gap.1 z.4|Last one down the old shaft.
Warden|bot|3a2020 ff1010|e1 glow horn|s|stare|q 60 0,0,0,-6 .18 gap.12|Guards something. Has forgotten what.
Sorrowmaw|flower|40204a ff3070|teeth e3 glow|s|lunger|w 52 0,-1,-2,-3 .3 v6/10 z.3|Weeps, then bites whoever comforts it.
Glasswalker|spider|b0d8e8 ff2040|e5 glow teeth|s|angel|s 3100 0,0,-24 .05 gap.19|You can see straight through it, mostly.
Sexton|biped|1c1c24 90ff20|hat:top hold:pick teeth glow|s|follower|w 50 0,-5,0,-7 .32 z.5|Digs holes exactly your size.
Brood Hulk|beetle|301808 ff4020|teeth horn e5|s|shiver|q 44 0,3,0,6,0 .09 z.6|Something small is moving inside it.
The Howl|ghost|240010 ffffff|teeth e1 horn|s|lunger|w 620 0,5,12,7,-5 .3 g1.4 v12/90 z.4|Is mostly a mouth that lost its body.
The Deep One|eye|301020 ffe000|e1 glow teeth horn|s|stare|w 30 0,1,-1 1.4 v2/4 z.5|It was awake before the planet was.
`.trim().split('\n').map((l, i) => { const [name, body, cols, has, mood, act, voice, line] = l.split('|'); return { id: i, name, body, c: cols.split(' ').map(x => parseInt(x, 16)), has: has.split(' '), mood, act, voice, line }; });
