// furylaw.js v1.0 - the numbers behind fury.js, without a page
export const HOLD = 4, CHAIN = .14;          // seconds a streak lasts after a kill, how many of them explode
export const WARE = [{ k: 'heal', t: 'FULL HEALTH', c: '#58ff9c', n: 4 }, { k: 'quad', t: 'QUAD DAMAGE', c: '#b06bff', n: 3 }, { k: 'frost', t: 'DEEP FREEZE', c: '#6fe3ff', n: 3 }, { k: 'nova', t: 'NOVA', c: '#ff5ad0', n: 2 }];
const RANK = { 3: 'TRIPLE KILL', 5: 'RAMPAGE', 10: 'MONSTER MASH', 15: 'UNSTOPPABLE', 25: 'EXTINCTION EVENT', 40: 'GALACTIC MENACE', 60: 'GODLIKE', 100: 'ONE HUNDRED. SERIOUSLY?' };
export const rank = n => RANK[n] || (n > 100 && n % 50 === 0 ? `${n} IN A ROW` : '');
export const drops = (combo, r) => combo > 0 && combo % 12 === 0 || r < .07;          // one in fourteen, and every twelfth of a streak for certain
export const boss = i => i % 3 === 2;          // waves 3, 6, 9...
