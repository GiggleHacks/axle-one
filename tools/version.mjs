// version.mjs v1.0 - gives a deploy its number and writes it to package.json. The live site says which number is taken, so two folders never hand out the same one.
// A number in package.json that is already ahead (raised by hand, or left by a deploy that failed) is kept. node tools/version.mjs
import fs from 'fs'; import { pathToFileURL } from 'url';
const SITE = 'https://galaxy.larrywew.fun/';
export const liveNumber = html => html.match(/(?:AXLE ONE|MegaMan Galaxy|Mega Man Galaxy) <span>v(\d+\.\d+\.\d+)</)?.[1];
export function nextNumber(mine, live) {
  if (live && mine.localeCompare(live, 'en', { numeric: true }) > 0) return mine;
  const [a, b, c] = (live || mine).split('.').map(Number); return `${a}.${b}.${c + 1}`;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  // if the site cannot be reached this stops the deploy: a guess could repeat a number
  const live = liveNumber(await (await fetch(SITE + '?' + Date.now())).text()), pkg = JSON.parse(fs.readFileSync('package.json')), v = nextNumber(pkg.version, live);
  for (const f of ['package.json', 'package-lock.json']) { const j = JSON.parse(fs.readFileSync(f)); j.version = v; if (j.packages) j.packages[''].version = v; fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); }
  console.log(`live is ${live || 'unnumbered'}, this deploy is ${v}`);
}
