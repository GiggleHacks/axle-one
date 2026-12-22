// spots.js v1.0 - the real places everyone gets called to, and the ring races. Used by the game and by the multiplayer server.
export const HOT_MS = 600e3;                                // a new place every 10 minutes
export const HOT = [                                        // body, name, latitude, longitude, one true thing about it
  ['earth', 'Las Vegas Strip', 36.1125, -115.1735, 'One of the brightest places on Earth when you look down from orbit at night.'],
  ['moon', 'Apollo 11 landing site', .674, 23.473, 'The first footprints are still here. There is no wind to blow them away.'],
  ['mars', 'Olympus Mons', 18.65, -133.8, 'The tallest volcano we know of, about two and a half times as high as Everest.'],
  ['earth', 'Meteor Crater, Arizona', 35.0275, -111.0225, 'An iron rock about 50 metres wide dug this hole some 50,000 years ago.'],
  ['io', 'Loki Patera, Io', 13, 51.2, 'A lava lake about 200 km wide on the most volcanic world we know.'],
  ['earth', 'Great Pyramid of Giza', 29.9765, 31.1325, 'It was the tallest thing people had ever built for more than 3,800 years.'],
  ['europa', 'Conamara Chaos, Europa', 9.7, 87.3, 'Broken rafts of ice, floating on what is probably an ocean.'],
  ['moon', 'Tycho crater', -43.3, -11.36, 'About 108 million years old, which is young for the Moon.'],
  ['mars', 'Perseverance rover, Jezero', 18.44, 77.45, 'A dry river delta. A river ran into a lake here billions of years ago.'],
  ['earth', 'Grand Canyon', 36.0575, -112.1405, 'The rocks at the bottom are more than 1.7 billion years old.'],
  ['titan', 'Huygens landing site, Titan', -10.3, 167.7, 'The farthest landing people have ever made. The pebbles here are ice.'],
  ['mercury', 'Caloris Basin, Mercury', 30.5, 170.2, 'A crater so wide, about 1,550 km, that France would fit inside it.'],
  ['pluto', 'Sputnik Planitia, Pluto', 25, 175, 'A plain of frozen nitrogen that slowly churns like soup.'],
  ['earth', 'Death Valley', 36.2461, -116.8185, 'The lowest land in North America, 86 metres below the sea.'],
];
export const hotAt = ms => Math.floor(ms / HOT_MS) % HOT.length;
export const RACES = [['canyon', 'Grand Canyon run', 'earth', 'Follow the real Colorado River between the walls.'], ['rings', "Saturn's rings slalom", 'saturn', 'Weave up and down through a sheet of ice only about 10 metres thick.'], ['moon', 'Around the Moon', 'moon', 'One full lap, over the far side that we never see from home.']];
