// index.js v1.0 - every core there is, by world. A new one goes into the group file of its world: nothing here needs touching.
import examples from './examples.js'; import inner from './inner.js'; import rocks from './rocks.js'; import jovian from './jovian.js'; import saturnian from './saturnian.js'; import outer from './outer.js'; import stars from './stars.js';
export const LIST = [...examples, ...inner, ...rocks, ...jovian, ...saturnian, ...outer, ...stars];
export const WORLDS = Object.fromEntries(LIST.map(d => [d.key, d]));
// sounds every core shares. name -> public/snd/core_<name>.mp3
export const COMMON = {
  hit: { prompt: 'Heavy weapon impact on a thick ancient stone and metal barrier, deep dull thud with grit and a short ring', sec: 1.2 },
  break: { prompt: 'Rock barricade bursting apart in a tunnel, crunching boulders tumbling, dusty deep crash', sec: 2.5 },
  node: { prompt: 'A glowing power anchor exploding: sharp crack, deep thump and crackling energy discharge dying away', sec: 2.2 },
  resist: { prompt: 'A bullet glancing harmlessly off armoured metal, small dull tink', sec: .6 },
  beat: { prompt: 'One deep resonant stone drum hit with a soft crystalline overtone', sec: 1.4 },
  vault: { prompt: 'Ancient treasure vault waking: rising warm choir shimmer, heavy stone mechanism turning, golden chime, triumphant, no melody', sec: 4 },
  plate: { prompt: 'Mysterious ancient object touched: single soft glassy chime with airy tail', sec: 1.8 },
};
