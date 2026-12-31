// layers.js v1.0 - pure-data, zero-Three.js 10-layer interior catalog for all 41 worlds + gnosis (420 unique layers).
// Each world runs from Layer 1 (index 0, 0.0-0.1, grounded & quiet) to Layer 10 (index 9, 0.9-1.0, crimson nuke center).

export const WORLD_KEYS = [
  'sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'phobos', 'deimos', 'ceres', 'vesta',
  'jupiter', 'io', 'europa', 'ganymede', 'callisto', 'saturn', 'mimas', 'enceladus', 'tethys', 'dione',
  'rhea', 'titan', 'iapetus', 'uranus', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'neptune',
  'triton', 'pluto', 'charon', 'proximab', 't1b', 't1c', 't1d', 't1e', 't1f', 't1g', 't1h', 'gnosis',
];

const WEATHER = ['none', 'dust', 'sparks', 'snow', 'ash', 'spores', 'rain', 'embers', 'rings', 'static'];
const KITS = ['pillar', 'crystal', 'mushroom', 'arch', 'totem', 'orb', 'pipe', 'ring', 'vine', 'boulder'];
const SHOTS = ['geode', 'beacon', 'pod', 'node', 'barrel'];

// Hex color helpers (pure JS, no deps)
const hexToRgb = h => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = (r, g, b) =>
  '#' + ((1 << 24) | (Math.max(0, Math.min(255, r | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, b | 0))).toString(16).slice(1);
const mix = (a, b, t) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
};
const shiftHue = (h, deg, satBoost = 1, lumBoost = 1) => {
  let [r, g, b] = hexToRgb(h).map(v => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let H = 0, S = mx === 0 ? 0 : d / mx, V = mx;
  if (d) {
    H = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    H /= 6;
  }
  H = (H + deg / 360 + 10) % 1;
  S = Math.max(0, Math.min(1, S * satBoost));
  V = Math.max(0, Math.min(1, V * lumBoost));
  const i = Math.floor(H * 6), f = H * 6 - i, p = V * (1 - S), q = V * (1 - f * S), t = V * (1 - (1 - f) * S);
  const [R, G, B] = [[V, t, p], [q, V, p], [p, V, t], [p, q, V], [t, p, V], [V, p, q]][i % 6];
  return rgbToHex(R * 255, G * 255, B * 255);
};

// Seeded PRNG (FNV-1a + mulberry32)
export function hashKey(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// World blueprint:
// p: [rockCrust, rockMid, rockDeep, veinEarly, veinWild, fogBase]
// w: 10 weather indices (0 none, 1 dust, 2 sparks, 3 snow, 4 ash, 5 spores, 6 rain, 7 embers, 8 rings, 9 static)
// k: 10 prop kit indices (0 pillar, 1 crystal, 2 mushroom, 3 arch, 4 totem, 5 orb, 6 pipe, 7 ring, 8 vine, 9 boulder)
// s: 10 shootable indices (0 geode, 1 beacon, 2 pod, 3 node, 4 barrel)
// m: monster name pool (6-8 escalating kinds)
// n: 10 unique layer names ('Full Name|SHORT')
const SPEC = {
  sun: {
    p: ['#b87d28', '#d4861e', '#4c2614', '#ffe896', '#46ecff', '#281404'],
    w: [0, 7, 2, 7, 2, 8, 9, 8, 9, 7],
    k: [9, 6, 3, 1, 7, 5, 7, 3, 5, 7],
    s: [0, 1, 3, 3, 1, 3, 4, 3, 1, 4],
    m: ['Flare-Mite', 'Cinder-Wasp', 'Plasma-Eel', 'Sun-Seraph', 'Corona-Wyrm', 'Tachocline-Ghost', 'Dyson-Warden'],
    n: ['Quiet Photosphere Crust|PHOTOSPHERE', 'Boiling Granule Pits|GRANULES', 'Amber Convection Lamps|CONVECTION', 'Magnetic Arch Prominence|PROMINENCE', 'Tungsten-Glass Baffle Hall|GLASS BAFFLES', 'Helium Fusion Gallery|FUSION HALL', 'Violet Shadow Conduit|VIOLET SHADE', 'Glass Tachocline Vault|TACHOCLINE', 'Inverted Star Altar|DARK STAR', 'Crimson Solar Warhead|SOLAR NUKE'],
  },
  mercury: {
    p: ['#685a50', '#7a5232', '#343038', '#ffad54', '#50c8ff', '#160a06'],
    w: [0, 1, 2, 4, 7, 2, 7, 9, 2, 7],
    k: [9, 0, 6, 3, 6, 7, 4, 6, 7, 3],
    s: [0, 4, 1, 4, 3, 4, 3, 4, 1, 4],
    m: ['Slag-Beetle', 'Cinder-Rat', 'Forge-Hound', 'Brass-Automaton', 'Lead-Wraith', 'Piston-Goliath', 'Furnace-Titan'],
    n: ['Sun-Baked Caloris Rim|CALORIS RIM', 'Scorched Iron Tailings|TAILINGS', 'Glowing Brass Shafts|BRASS SHAFTS', 'Molten Lead Cascades|LEAD FALLS', 'Riveted Terminator Deck|TERMINATOR', 'Counter-Gear Foundry|GEAR FOUNDRY', 'Day-Night Frost Seam|FROST SEAM', 'Crucible Slag Cathedral|CRUCIBLE', 'Gimballed Core Orrery|ORRERY', 'Caloris Ignition Core|FORGE NUKE'],
  },
  venus: {
    p: ['#9c8634', '#7e6c22', '#2f381c', '#d8ff52', '#2cffc4', '#261e06'],
    w: [0, 5, 6, 5, 6, 2, 5, 9, 6, 7],
    k: [9, 2, 2, 6, 8, 2, 3, 5, 8, 6],
    s: [0, 2, 2, 4, 2, 3, 2, 4, 3, 4],
    m: ['Acid-Slug', 'Sulfur-Tick', 'Spore-Drifter', 'Glass-Mantis', 'Caustic-Hydra', 'Baro-Kraken', 'Greenhouse-Sovereign'],
    n: ['Sulfur Shale Overburden|SHALE', 'Steaming Fumarole Cracks|FUMAROLES', 'Bioluminescent Spore Drift|SPORE DRIFT', 'Emerald Acid Flats|ACID FLATS', 'Corroded Brass Greenhouse|GREENHOUSE', 'Bubble-Lift Atrium|BUBBLE LIFT', 'Collapsed Basalt Viaduct|VIADUCT', 'Upward Lightning Dome|UP-LIGHTNING', 'Golden Pressure Bell|PRESSURE BELL', 'Sulfur Doom Reactor|VENUS NUKE'],
  },
  earth: {
    p: ['#6d6156', '#5e3c2c', '#2e3e26', '#72ffb2', '#ffd264', '#0e180a'],
    w: [0, 1, 5, 7, 5, 6, 5, 8, 6, 7],
    k: [9, 0, 1, 2, 8, 3, 2, 1, 5, 3],
    s: [0, 0, 1, 2, 0, 2, 3, 0, 1, 4],
    m: ['Mole-Crawler', 'Cave-Mantis', 'Glow-Bat', 'Magma-Hound', 'Raptor-Shade', 'Sky-Manta', 'Pangaea-Behemoth'],
    n: ['Kola Granite Casing|KOLA CRUST', 'Abandoned Borehole Drift|BOREHOLE', 'Phosphor Quartz Pocket|QUARTZ POCKET', 'Magma Vein Junction|MAGMA VEINS', 'Fossilized Fern Gallery|FERN GALLERY', 'Crushing Mantle Terrace|MANTLE', 'Hollow Sea Coastline|HOLLOW SEA', 'Upward Waterfall Rift|UP-FALLS', 'Inner Sun Sanctum|INNER SUN', 'Terran Doomsday Vault|EARTH NUKE'],
  },
  moon: {
    p: ['#7e7b76', '#54545c', '#2c3242', '#9fd8ff', '#d6b4ff', '#060a14'],
    w: [0, 1, 9, 1, 3, 9, 8, 9, 8, 7],
    k: [9, 9, 1, 6, 3, 1, 7, 5, 1, 7],
    s: [0, 1, 1, 3, 1, 0, 3, 1, 3, 4],
    m: ['Dust-Skitter', 'Lander-Mite', 'Glass-Hound', 'Titanium-Drone', 'Phase-Selenite', 'Mirror-Wraith', 'Mare-Colossus'],
    n: ['Marius Hills Regolith|REGOLITH', 'Fractured Mare Basalt|MARE BASALT', 'Blue-Lit Lava Tube|LAVA TUBE', 'Bootprint Echo Chamber|BOOTPRINTS', 'Buried Titanium Struts|STRUTS', 'Silent Obsidian Prism|OBSIDIAN', 'Apollo Telemetry Crypt|TELEMETRY', 'Shattered Mirror Hall|MIRROR HALL', 'Black-Glass Singularity|BLACK GLASS', 'Sea of Tranquility Bomb|LUNAR NUKE'],
  },
  mars: {
    p: ['#9f4c2f', '#803820', '#3d1f18', '#ff8542', '#70d2ff', '#1c0906'],
    w: [0, 1, 4, 3, 1, 4, 1, 7, 8, 7],
    k: [9, 9, 0, 3, 0, 6, 3, 4, 3, 7],
    s: [0, 4, 0, 1, 4, 0, 3, 4, 1, 4],
    m: ['Sand-Louse', 'Rust-Scorpion', 'Brine-Crawler', 'Iron-Jackal', 'Dust-Vortex', 'Canyon-Wyrm', 'Ares-Juggernaut'],
    n: ['Red Sandstone Shelf|SANDSTONE', 'Dry Riverbed Gravel|RIVERBED', 'Amber Brine Lamps|BRINE LAMPS', 'Buried Glacier Lens|ICE LENS', 'Oxide Dust Cathedral|CATHEDRAL', 'Rusted Aqueduct Span|AQUEDUCT', 'Deep Basalt Canyon|BASALT GORGE', 'Iron-Salt Storm Flat|SALT STORM', 'Spinning Oxide Dynamo|IRON DYNAMO', 'Red Planet Detonator|MARS NUKE'],
  },
  phobos: {
    p: ['#786c66', '#5c4e56', '#332838', '#c8b4ff', '#ff9268', '#0a0712'],
    w: [0, 1, 9, 1, 4, 9, 8, 9, 8, 7],
    k: [9, 9, 3, 6, 3, 7, 4, 5, 7, 4],
    s: [0, 0, 4, 3, 4, 1, 3, 4, 3, 4],
    m: ['Grit-Gnawer', 'Shard-Tick', 'Bone-Spider', 'Zero-G-Leaper', 'Rib-Lurker', 'Knot-Fiend', 'Stickney-Reaper'],
    n: ['Stickney Loose Grit|STICKNEY GRIT', 'Razor Fracture Maze|RAZOR MAZE', 'Drifting Ore-Web Lamps|ORE WEB', 'Collapsing Rubble Well|RUBBLE WELL', 'Hollow Bone-Yard Arch|BONE-YARD', 'Iron Shard Ribcage|RIBCAGE', 'Wrecked Escape Pod Bay|POD BAY', 'Brass-Shell Orbit Ring|SHELL RING', 'Purple Gravity Knot|GRAVITY KNOT', 'Stickney Hollow Charge|PHOBOS NUKE'],
  },
  deimos: {
    p: ['#6e6662', '#444248', '#222e36', '#6ae8d0', '#ffe480', '#040c0f'],
    w: [0, 1, 5, 1, 5, 9, 8, 5, 8, 7],
    k: [9, 9, 5, 0, 5, 1, 7, 5, 1, 5],
    s: [0, 1, 1, 0, 1, 3, 1, 3, 1, 4],
    m: ['Ash-Moth', 'Powder-Mite', 'Chime-Wisp', 'Lantern-Shade', 'Thread-Weaver', 'Resonance-Bat', 'Silence-Keeper'],
    n: ['Powdery Rubble Slope|RUBBLE SLOPE', 'Sliding Charcoal Drift|CHARCOAL', 'Hanging Lantern Glow|LANTERNS', 'Spiralling Soot Tunnel|SOOT TUNNEL', 'Pale Resonant Gallery|RESONANT', 'Silken Thread Web|THREAD WEB', 'Echoing Glass Chime|CHIME HALL', 'Dark-Darter Sanctuary|DARTERS', 'Sapphire Beat Lattice|BEAT LATTICE', 'Whispering Core Bomb|DEIMOS NUKE'],
  },
  ceres: {
    p: ['#cdd9dc', '#88a8b2', '#325a68', '#60f0ff', '#fff49e', '#0a1e26'],
    w: [0, 3, 3, 6, 3, 8, 3, 9, 8, 7],
    k: [9, 1, 6, 1, 0, 1, 6, 7, 1, 7],
    s: [0, 0, 1, 0, 3, 0, 1, 3, 0, 4],
    m: ['Salt-Crab', 'Frost-Mite', 'Brine-Leech', 'Halite-Mantis', 'Geyser-Wisp', 'Prism-Stalker', 'Occator-Leviathan'],
    n: ['Chalky Occator Salt|OCCATOR SALT', 'Cracked Frost Crust|FROST CRUST', 'Cyan Cryo-Pipe Glow|CRYO-PIPES', 'Hexagonal Salt Hall|HEX HALL', 'Mud-Ice Breccia Well|MUD-ICE', 'Mirror Brine Rotunda|ROTUNDA', 'Steam Geyser Atrium|GEYSERS', 'Refracting Halite Spire|HALITE SPIRE', 'Singing Brine Heart|BRINE HEART', 'Occator Deep Warhead|CERES NUKE'],
  },
  vesta: {
    p: ['#645852', '#443632', '#262028', '#ffaa28', '#ffe478', '#140c04'],
    w: [0, 1, 2, 4, 7, 2, 4, 9, 7, 7],
    k: [9, 9, 1, 6, 3, 0, 6, 3, 7, 4],
    s: [0, 4, 0, 4, 3, 4, 3, 4, 1, 4],
    m: ['Breccia-Beetle', 'Glass-Viper', 'Anvil-Brute', 'Shrapnel-Drone', 'Molten-Hound', 'Gong-Sentinel', 'Rheasilvia-Warlord'],
    n: ['Crater Breccia Floor|BRECCIA', 'Dark Volcanic Glass|GLASS FIELD', 'Amber Seam Sparks|AMBER SEAMS', 'Hanging Rock Shelves|ROCK SHELVES', 'Iron-Nickel Armour Deck|IRON ARMOUR', 'Suspended Shard Arena|SHARD ARENA', 'Forged Gong Belfry|GONG BELFRY', 'Molten-Bronze Trench|BRONZE SEAM', 'High Ore Shrine|ORE SHRINE', 'Vesta Impact Warhead|VESTA NUKE'],
  },
  jupiter: {
    p: ['#9f6f44', '#6d437a', '#26143c', '#b96cff', '#5ed8ff', '#120826'],
    w: [0, 1, 6, 9, 6, 8, 9, 6, 9, 7],
    k: [9, 6, 1, 7, 3, 1, 7, 5, 1, 7],
    s: [0, 1, 3, 3, 4, 0, 3, 1, 3, 4],
    m: ['Static-Flea', 'Rain-Jelly', 'Storm-Manta', 'Diamond-Imp', 'Tesla-Wraith', 'Vortex-Shark', 'Red-Spot-Tyrant'],
    n: ['Ammonia Cloud Deck|AMMONIA DECK', 'Crosswind Band Shaft|WIND BANDS', 'Violet Static Mist|STATIC MIST', 'Helium Rain Corridor|HELIUM RAIN', 'Metallic-Hydrogen Sea|METAL SEA', 'Capacitor Spire Hall|CAPACITORS', 'Black-Diamond Sleet|DIAMOND SLEET', 'Aurora Storm Gallery|AURORA HALL', 'Eye-Wall Tempest Ring|TEMPEST EYE', 'Jovian Crush Bomb|JUPITER NUKE'],
  },
  io: {
    p: ['#c4b434', '#8e3818', '#2c120c', '#ffd41a', '#ff4c20', '#1c0a02'],
    w: [0, 4, 7, 4, 6, 7, 4, 7, 9, 7],
    k: [9, 9, 6, 0, 3, 6, 0, 3, 5, 7],
    s: [0, 4, 4, 0, 4, 3, 4, 3, 4, 4],
    m: ['Sulfur-Ant', 'Ash-Scarab', 'Magma-Newt', 'Basalt-Imp', 'Plume-Drifter', 'Caldera-Wyrm', 'Loki-Archon'],
    n: ['Brittle Sulfur Crust|SULFUR CRUST', 'Fumarole Soot Trench|SOOT TRENCH', 'Neon Yellow Lava Glow|YELLOW GLOW', 'Sizzling Basalt Pipe|BASALT PIPE', 'Molten River Crossing|LAVA RIVERS', 'Sulfur Rain Ribcage|SULFUR RAIN', 'Obsidian Valve Vault|VALVE VAULT', 'Brass-Roar Plume Pit|PLUME PIT', 'Silicate Sun Caldera|SUN CALDERA', 'Loki Patera Warhead|IO NUKE'],
  },
  europa: {
    p: ['#c8beaa', '#5690ae', '#0d2e4c', '#3ae8d0', '#b47aff', '#021622'],
    w: [0, 3, 6, 5, 6, 8, 5, 6, 8, 7],
    k: [9, 1, 2, 1, 8, 2, 6, 5, 1, 7],
    s: [0, 0, 2, 1, 2, 3, 2, 3, 1, 4],
    m: ['Rime-Mite', 'Brine-Shrimp', 'Glass-Jelly', 'Vent-Eel', 'Kelp-Lurker', 'Abyss-Ray', 'Europa-Leviathan'],
    n: ['Ochre Fractured Rime|OCHRE RIME', 'Ice-Quake Fissure|ICE FISSURE', 'Cyan Sub-Ice Glow|SUB-ICE GLOW', 'Pressurized Pocket|WATER POCKET', 'Diving Bell Window|DIVING BELL', 'Copper Chimney Grove|CHIMNEYS', 'Bioluminescent Kelp|GLOW KELP', 'Sapphire Trench Abyss|ABYSSAL SEA', 'Shadow Whale Corridor|WHALE PASS', 'Europa Core Detonator|EUROPA NUKE'],
  },
  ganymede: {
    p: ['#becad4', '#506478', '#222d52', '#6affc8', '#b070ff', '#060c1c'],
    w: [0, 3, 9, 3, 9, 8, 9, 8, 9, 7],
    k: [9, 1, 7, 1, 7, 4, 7, 1, 5, 7],
    s: [0, 1, 3, 0, 3, 1, 3, 1, 3, 4],
    m: ['Frost-Beetle', 'Slate-Tick', 'Mag-Spark', 'Polar-Hound', 'Iron-Moth', 'Dipole-Wraith', 'Sanctum-Sentinel'],
    n: ['Bright Frost Stripes|FROST BANDS', 'Dark Slate Ice Cut|SLATE ICE', 'Polarity Flicker Hall|POLAR LIGHT', 'Banded Ice-Rock Seam|BANDED ROCK', 'Static Scrap Drift|STATIC SCRAP', 'North-Pole Altar|NORTH ALTAR', 'South-Pole Obelisk|SOUTH ALTAR', 'Magnetic Aurora Ring|AURORA RING', 'Iron-Rind Armillary|ARMILLARY', 'Twin-Pole Core Bomb|GANYMEDE NUKE'],
  },
  callisto: {
    p: ['#525058', '#2d2a34', '#16141e', '#ffb030', '#96b2ff', '#040408'],
    w: [0, 1, 8, 1, 3, 8, 1, 9, 8, 7],
    k: [9, 9, 1, 3, 1, 4, 0, 1, 5, 7],
    s: [0, 0, 1, 0, 3, 1, 0, 3, 1, 4],
    m: ['Carbon-Mite', 'Ash-Beetle', 'Dust-Specter', 'Glitter-Moth', 'Slate-Stalker', 'Echo-Fiend', 'Valhalla-Warden'],
    n: ['Valhalla Dark Ice|DARK ICE', 'Carbon Powder Drift|CARBON DUST', 'Glinting Diamond Pocket|DIAMOND DUST', 'Frozen Mud-Rock Shelf|MUD-ROCK', 'Silent Obsidian Pane|OBSIDIAN', 'Cathedral Echo Well|ECHO WELL', 'Milky-Way Star Dome|STAR DOME', 'Amber Lightning Cradle|AMBER CRADLE', 'Slate Monolith Sanctum|MONOLITH', 'Valhalla Deep Charge|CALLISTO NUKE'],
  },
  saturn: {
    p: ['#c6a460', '#9c7838', '#4a3c28', '#ffe0a0', '#8fa4ff', '#201606'],
    w: [0, 1, 8, 1, 8, 2, 8, 9, 8, 7],
    k: [9, 3, 7, 0, 7, 1, 7, 3, 5, 7],
    s: [0, 1, 3, 1, 3, 0, 3, 1, 3, 4],
    m: ['Haze-Mite', 'Ring-Wasp', 'Hex-Drone', 'Gold-Serpent', 'Diamond-Hawk', 'Storm-Noble', 'Hexagon-Emperor'],
    n: ['Pale Ammonia Veil|AMMONIA VEIL', 'Crosswind Shear Band|SHEAR BAND', 'Gilded Hexagon Glow|HEX GLOW', 'Six-Sided Storm Cell|HEX CELL', 'Champagne Ring Track|RING TRACK', 'Metallic Coin Skin|COIN SKIN', 'Jewelled Diamond Belt|JEWEL BELT', 'Polar Aurora Hexagon|HEX AURORA', 'Rose-Gold Spire Court|SPIRE COURT', 'Saturnian Core Bomb|SATURN NUKE'],
  },
  mimas: {
    p: ['#727a82', '#4c5860', '#202b28', '#40ff80', '#96ffc8', '#040c08'],
    w: [0, 1, 2, 9, 2, 8, 9, 2, 9, 7],
    k: [9, 6, 6, 7, 6, 3, 7, 6, 5, 7],
    s: [0, 4, 3, 4, 3, 4, 3, 4, 3, 4],
    m: ['Vent-Roach', 'Alloy-Tick', 'Grid-Drone', 'Coolant-Shade', 'Arc-Stalker', 'Turret-Wraith', 'Reactor-Prime'],
    n: ['Herschel Crater Ice|HERSCHEL ICE', 'Hollow Echo Shaft|ECHO SHAFT', 'Green Conduit Seam|CONDUIT', 'Ribbed Ice-Metal Wall|RIBBED WALL', 'Cooling Vent Catwalk|COOLING VENT', 'Reactor Casing Deck|CASING DECK', 'Concentric Steel Ring|STEEL RING', 'Capacitor Discharge|CAPACITOR', 'Emerald Superlaser Well|LASER WELL', 'Death-Star Main Core|MIMAS NUKE'],
  },
  enceladus: {
    p: ['#d4e4ee', '#8ec4d4', '#1f6a6c', '#58f0e0', '#ff9cd8', '#143844'],
    w: [0, 3, 6, 3, 6, 8, 3, 8, 6, 7],
    k: [9, 1, 3, 1, 6, 1, 3, 7, 5, 7],
    s: [0, 0, 1, 0, 2, 1, 3, 0, 1, 4],
    m: ['Snow-Flea', 'Mist-Sprite', 'Prism-Moth', 'Geyser-Hound', 'Rainbow-Jelly', 'Steam-Drake', 'Plume-Sovereign'],
    n: ['Blinding Snow Trench|SNOW TRENCH', 'Tiger-Stripe Fissure|TIGER STRIPE', 'Mist Prism Lights|PRISM LIGHTS', 'Steam-Polished Chute|STEAM CHUTE', 'Emerald Ocean Roof|OCEAN ROOF', 'Ice Balcony Rotunda|BALCONY', 'Rainbow Veil Gallery|RAINBOW VEIL', 'Tallest Geyser Column|SUPER PLUME', 'Pearl Prism Altar|PRISM ALTAR', 'Enceladus Core Bomb|ENCELADUS NUKE'],
  },
  tethys: {
    p: ['#c4d8e8', '#8ab4d0', '#2a4a6a', '#9ad8ff', '#e4ffff', '#0e2432'],
    w: [0, 3, 3, 1, 3, 8, 3, 8, 9, 7],
    k: [9, 1, 0, 3, 0, 1, 3, 7, 5, 7],
    s: [0, 0, 1, 0, 3, 0, 1, 3, 0, 4],
    m: ['Frost-Ant', 'Canyon-Mite', 'Porcelain-Bat', 'Rift-Stalker', 'Mist-Hound', 'Chasm-Phantom', 'Ithaca-Colossus'],
    n: ['Ithaca Wall Frost|ITHACA FROST', 'White Ice Canyon|ICE CANYON', 'Blue Rift Lanterns|RIFT LIGHTS', 'Porcelain Arch Span|PORCELAIN', 'Turquoise Abyss Mist|TURQUOISE', 'Fluted Glacier Hall|FLUTED HALL', 'Drifting Slab Crossing|SLAB BRIDGE', 'Thin Light-Bridge Span|LIGHT BRIDGE', 'Snowflake Sun Vault|SNOWFLAKE', 'Ithaca Chasma Warhead|TETHYS NUKE'],
  },
  dione: {
    p: ['#dad8e4', '#9e9ab4', '#403e5e', '#d8e4ff', '#c88cff', '#1e1c34'],
    w: [0, 1, 5, 3, 5, 8, 3, 8, 5, 7],
    k: [9, 0, 3, 0, 4, 3, 0, 7, 5, 4],
    s: [0, 0, 1, 3, 1, 0, 3, 1, 3, 4],
    m: ['Silk-Moth', 'Marble-Mite', 'Mirror-Imp', 'Veil-Ghost', 'Cliff-Shade', 'Echo-Doppel', 'Labyrinth-Oracle'],
    n: ['Bright Icy Overcrust|ICY CRUST', 'Silver Cliff Seams|SILVER SEAMS', 'Lavender Silk Lights|SILK LIGHTS', 'Mirrored Gallery Split|MIRROR SPLIT', 'Dense Marble Ice|MARBLE ICE', 'Frozen-Silk Curtain|SILK CURTAIN', 'Twin-Door Hallway|TWIN DOORS', 'Whisper-Drunk Rotunda|WHISPER HALL', 'Carved Dais Sanctuary|CARVED DAIS', 'Dione Mirror Warhead|DIONE NUKE'],
  },
  rhea: {
    p: ['#8e929e', '#626678', '#2a2e42', '#ffc070', '#80b8ff', '#0a0d16'],
    w: [0, 1, 1, 3, 8, 1, 8, 9, 8, 7],
    k: [9, 0, 4, 0, 1, 4, 0, 7, 1, 4],
    s: [0, 0, 1, 3, 0, 1, 3, 0, 1, 4],
    m: ['Dust-Silverfish', 'Shelf-Mite', 'Candle-Wisp', 'Archive-Shade', 'Shard-Bird', 'Prism-Golem', 'Tirawa-Archivist'],
    n: ['Tirawa Dust-Ice|TIRAWA ICE', 'Fossil Impact Hollows|FOSSIL PITS', 'Candle-Amber Veins|AMBER VEINS', 'Smooth Ice Shelves|ICE SHELVES', 'Smoked Ice Terrace|SMOKED ICE', 'Stacked Ledger Wall|LEDGER WALL', 'Harmonica Shard Ring|SHARD RING', 'Cobalt Prism Vault|COBALT PRISM', 'Hushed Crystal Core|QUIET CORE', 'Archive Vault Warhead|RHEA NUKE'],
  },
  titan: {
    p: ['#684828', '#3c2618', '#141c24', '#ff9a28', '#48ffd0', '#2a1204'],
    w: [0, 1, 5, 6, 5, 6, 5, 7, 6, 7],
    k: [9, 8, 2, 3, 8, 6, 2, 3, 5, 8],
    s: [0, 2, 4, 2, 4, 2, 4, 3, 4, 4],
    m: ['Tar-Tick', 'Methane-Fly', 'Wisp-Newt', 'Sump-Hound', 'Root-Stalker', 'Bayou-Leviathan', 'Selk-Dread'],
    n: ['Burnt-Orange Murk|ORANGE MURK', 'Wet Ice-Rock Bank|ICE-ROCK', 'Amber Sap Lanterns|AMBER SAP', 'Black Tar-Sand Shaft|TAR-SAND', 'Methane Aquifer Seam|AQUIFER', 'Ice-Mangrove Bayou|MANGROVES', 'Sluice Gate Sump|SLUICE GATE', 'Stepping-Stone Mire|BASALT MIRE', 'Floating Bonfire Lake|BONFIRE LAKE', 'Titan Sluice Warhead|TITAN NUKE'],
  },
  iapetus: {
    p: ['#888890', '#484852', '#1e1a24', '#b8c8ff', '#ff4838', '#08060c'],
    w: [0, 1, 3, 4, 3, 7, 9, 8, 9, 7],
    k: [9, 0, 1, 3, 1, 4, 0, 7, 5, 4],
    s: [0, 0, 1, 3, 4, 1, 3, 0, 3, 4],
    m: ['Soot-Mite', 'Rime-Beetle', 'Split-Shade', 'Obsidian-Hound', 'Quartz-Wraith', 'Ridge-Dualist', 'Equinox-Monarch'],
    n: ['Ridge-Crest Frost|RIDGE FROST', 'Straight Split Seam|SPLIT SEAM', 'Half-Lit Divide Glow|DIVIDE GLOW', 'Charcoal & Snow Shaft|SOOT & SNOW', 'Equatorial Ridge Root|RIDGE ROOT', 'Black-Side Ember Vein|EMBER SIDE', 'White-Side Mirror Ice|MIRROR SIDE', 'Yin-Yang Bridge Walk|YIN-YANG', 'Two-Faced Core Orb|DUAL ORB', 'Iapetus Split Warhead|IAPETUS NUKE'],
  },
  uranus: {
    p: ['#56989c', '#36747e', '#143844', '#5fffe0', '#b88cff', '#062026'],
    w: [0, 3, 6, 8, 6, 9, 6, 8, 9, 7],
    k: [9, 1, 7, 1, 3, 7, 1, 7, 5, 7],
    s: [0, 0, 1, 3, 0, 3, 1, 3, 0, 4],
    m: ['Cyan-Mite', 'Hail-Beetle', 'Tilt-Wisp', 'Aqua-Mantis', 'Gyro-Drone', 'Torus-Wraith', 'Sideways-Regent'],
    n: ['Silky Ammonia Mist|AMMONIA MIST', 'Sideways Slate Drift|SIDEWAYS', 'Mint Caustic Glow|CAUSTIC GLOW', 'Diamond Hail Shaft|DIAMOND HAIL', 'Ninety-Eight Archway|98° ARCH', 'Tilted Mantle Ring|MANTLE RING', 'Emerald Gyroscope Bay|GYROSCOPE', 'Torus Edge Runway|TORUS EDGE', 'Spinning Aqua Heart|AQUA HEART', 'Uranus Tilt Detonator|URANUS NUKE'],
  },
  miranda: {
    p: ['#8a8e94', '#586470', '#2b323e', '#38f0ff', '#ffb020', '#060e18'],
    w: [0, 1, 2, 4, 9, 1, 8, 9, 8, 7],
    k: [9, 9, 3, 6, 0, 4, 7, 6, 5, 4],
    s: [0, 4, 0, 3, 4, 1, 3, 4, 3, 4],
    m: ['Patch-Spider', 'Bolt-Mite', 'Rivet-Imp', 'Jigsaw-Hound', 'Weld-Wraith', 'Fault-Titan', 'Verona-Chimera'],
    n: ['Verona Cliff Rubble|VERONA CLIFF', 'Patchwork Ice-Rock|PATCHWORK', 'Amber Fault Sparks|FAULT SPARKS', 'Stitched Shatter Seam|SHATTER SEAM', 'Bolted Iron Bulkhead|BOLTED WALL', 'Crooked Jigsaw Vault|JIGSAW VAULT', 'Hanging Glacier Slab|HANGING SLAB', 'Gear-Driven Shrapnel|SHRAPNEL', 'Restless Core Cage|CORE CAGE', 'Miranda Seam Warhead|MIRANDA NUKE'],
  },
  ariel: {
    p: ['#c4d8dc', '#8cb8b2', '#3a646e', '#e8ffff', '#80e8ff', '#284650'],
    w: [0, 3, 3, 8, 3, 6, 8, 3, 8, 7],
    k: [9, 1, 3, 1, 0, 3, 1, 7, 5, 7],
    s: [0, 0, 1, 0, 1, 3, 1, 0, 1, 4],
    m: ['Silver-Moth', 'Rime-Sprite', 'Chime-Wasp', 'Quartz-Fox', 'Prism-Swan', 'Glacier-Valkyrie', 'Kachina-Seraph'],
    n: ['Silver Frost Canyon|SILVER FROST', 'Crystal-Veined Gorge|CRYSTAL GORGE', 'Rainbow Flash Glint|FLASH GLINT', 'Frozen Waterfall Wall|ICE FALLS', 'Silver Quartz Bed|QUARTZ BED', 'Mint Greenhouse Dome|GREENHOUSE', 'Kaleidoscope Mirror|KALEIDOSCOPE', 'Mirrored Pavilion|PAVILION', 'Blinding Spark Core|SPARK CORE', 'Ariel Prism Warhead|ARIEL NUKE'],
  },
  umbriel: {
    p: ['#1e1e24', '#161420', '#0a0814', '#6f5cff', '#ff3450', '#020206'],
    w: [0, 1, 9, 4, 1, 9, 8, 9, 8, 7],
    k: [9, 9, 7, 0, 4, 7, 3, 4, 7, 4],
    s: [0, 1, 3, 4, 1, 3, 4, 1, 3, 4],
    m: ['Soot-Louse', 'Gloom-Rat', 'Red-Eye', 'Crypt-Shade', 'Halo-Stalker', 'Noir-Phantom', 'Wunda-Wraith'],
    n: ['Soot-Black Crust|SOOT CRUST', 'Lightless Descent|LIGHTLESS', 'Indigo Ring Signs|RING SIGNS', 'Dead-Silence Shaft|DEAD SILENT', 'Crypt Mantle Slab|CRYPT MANTLE', 'Red-Eye Mist Bed|RED-EYE MIST', 'Wunda Halo Trench|WUNDA HALO', 'Black-Stone Nave|BLACK NAVE', 'Blinding Ring Horizon|WHITE RING', 'Umbriel Crypt Warhead|UMBRIEL NUKE'],
  },
  titania: {
    p: ['#b28e9c', '#846272', '#3a2838', '#ffc8dc', '#ffd880', '#180d18'],
    w: [0, 3, 5, 3, 8, 3, 5, 8, 3, 7],
    k: [9, 0, 3, 0, 3, 7, 4, 3, 5, 7],
    s: [0, 0, 1, 3, 1, 0, 3, 1, 3, 4],
    m: ['Rose-Moth', 'Rink-Mite', 'Crest-Herald', 'Silk-Wraith', 'Echo-Duelist', 'Opera-Golem', 'Messina-Monarch'],
    n: ['Rose Ice-Rock Trench|ROSE TRENCH', 'Buttressed Gallery|BUTTRESS', 'Chandelier Spotlights|SPOTLIGHTS', 'Triple-Echo Corridor|ECHO HALL', 'Crown Foundation Arch|FOUNDATIONS', 'Velvet Ice Tier|VELVET TIER', 'Royal Balcony Walk|ROYAL BOX', 'Mirror-Ice Rink Stage|ICE STAGE', 'Frosted Crown Throne|CROWN THRONE', 'Titania Royal Warhead|TITANIA NUKE'],
  },
  oberon: {
    p: ['#644240', '#482224', '#220b10', '#d81e36', '#ffb448', '#0c0306'],
    w: [0, 1, 5, 4, 5, 7, 4, 9, 7, 7],
    k: [9, 9, 3, 3, 4, 2, 3, 4, 5, 3],
    s: [0, 4, 2, 4, 2, 3, 4, 2, 3, 4],
    m: ['Rust-Tick', 'Resin-Leech', 'Rib-Crawler', 'Vein-Hound', 'Blood-Moth', 'Marrow-Brute', 'Hamlet-Heart'],
    n: ['Ancient Crater Floor|CRATER FLOOR', 'Rust-Streaked Shaft|RUST SHAFT', 'Amber Resin Pulse|RESIN PULSE', 'Leviathan Rib Tunnel|RIB TUNNEL', 'Frozen Marrow Shelf|MARROW SHELF', 'Dark Mirror Pool|DARK POOL', 'Throbbing Vein Nave|VEIN NAVE', 'Obsidian Heart Cage|HEART CAGE', 'Ruby Pulse Altar|RUBY ALTAR', 'Oberon Crimson Core|OBERON NUKE'],
  },
  neptune: {
    p: ['#1a3c92', '#10286e', '#08123c', '#40e0ff', '#a85cff', '#020826'],
    w: [0, 3, 6, 9, 3, 9, 6, 9, 8, 7],
    k: [9, 1, 7, 1, 6, 7, 1, 7, 5, 7],
    s: [0, 1, 3, 3, 4, 1, 3, 1, 3, 4],
    m: ['Cobalt-Flea', 'Gust-Ray', 'Hail-Shard', 'Turbine-Drone', 'Storm-Wyvern', 'Ion-Leviathan', 'Poseidon-Titan'],
    n: ['Cobalt Wind Tunnel|COBALT WIND', 'Sapphire Storm Wall|STORM WALL', 'Electric Cyan Arcs|CYAN ARCS', 'Thumb-Diamond Hail|DIAMOND HAIL', 'Superionic Black Ice|BLACK ICE', 'Plasma Cloud Ceiling|PLASMA CLOUD', 'Supersonic Ring Track|SONIC RING', 'Sapphire Turbine Gate|TURBINE GATE', 'Violet Star Vortex|STAR VORTEX', 'Neptune Abyssal Bomb|NEPTUNE NUKE'],
  },
  triton: {
    p: ['#d2a0a4', '#9bc6b6', '#2e242c', '#ffb0c8', '#7af4c8', '#22141c'],
    w: [0, 3, 4, 3, 4, 3, 4, 8, 4, 7],
    k: [9, 2, 2, 6, 7, 2, 6, 7, 5, 6],
    s: [0, 2, 2, 4, 2, 3, 2, 4, 3, 4],
    m: ['Melon-Mite', 'Frost-Slug', 'Soot-Imp', 'Geyser-Crab', 'Vapour-Shade', 'Nitrogen-Drifter', 'Triton-Matriarch'],
    n: ['Cantaloupe Dimples|DIMPLES', 'Nitrogen Ice Shelf|NITROGEN ICE', 'Pink-Mint Frost Glow|MINT GLOW', 'Soot Geyser Crossing|SOOT GEYSERS', 'Black Frost Bed|BLACK FROST', 'Dimpled Melon Dome|MELON DOME', 'Dark Dune Basin|DARK DUNES', 'Vapour Tower Ring|VAPOUR TOWER', 'Bulbous Core Dome|NITROGEN DOME', 'Triton Frost Warhead|TRITON NUKE'],
  },
  pluto: {
    p: ['#c9a8b8', '#a078a8', '#3e2c64', '#ffd0b8', '#98b4ff', '#160c28'],
    w: [0, 3, 3, 8, 3, 8, 3, 9, 8, 7],
    k: [9, 1, 1, 0, 1, 5, 3, 7, 1, 7],
    s: [0, 0, 1, 0, 1, 3, 0, 1, 3, 4],
    m: ['Glacier-Flea', 'Peach-Moth', 'Snow-Wisp', 'Rime-Wolf', 'Aurora-Jelly', 'Heart-Sentinel', 'Sputnik-Sovereign'],
    n: ['Sputnik Water Ice|WATER ICE', 'Peach Convection Cell|CONVECTION', 'Rose Aurora Glimmer|ROSE GLIMMER', 'Nitrogen Glacier Cut|GLACIERS', 'Methane Crystal Bed|METHANE BED', 'Mirror Ice Basin|MIRROR BASIN', 'Starry Ceiling Vault|STAR VAULT', 'Rose-Gold Heart Gate|HEART GATE', 'Luminous Heart Shrine|HEART SHRINE', 'Pluto Heart Warhead|PLUTO NUKE'],
  },
  charon: {
    p: ['#524c54', '#4e2028', '#220a10', '#d8283c', '#e8e8f4', '#0b0408'],
    w: [0, 3, 4, 3, 4, 9, 8, 9, 8, 7],
    k: [9, 9, 3, 0, 4, 7, 3, 7, 5, 4],
    s: [0, 4, 1, 4, 3, 1, 4, 3, 1, 4],
    m: ['Tholin-Tick', 'Rust-Spider', 'Frost-Hound', 'Iron-Shade', 'Crimson-Bat', 'Lock-Golem', 'Mordor-Warden'],
    n: ['Mordor Scarred Ice|SCARRED ICE', 'Tholin-Stained Rift|THOLIN RIFT', 'Ruby Spotlight Beam|RUBY BEAMS', 'Bottomless Echo Drop|ECHO DROPS', 'Iron-Frost Collar|IRON COLLAR', 'Burgundy Spike Hall|SPIKE HALL', 'Ambush Ledge Gallery|AMBUSH LEDGE', 'Crimson Crown Ring|CROWN RING', 'Locked Twin-Halo Core|LOCKED HALOS', 'Charon Polar Warhead|CHARON NUKE'],
  },
  proximab: {
    p: ['#4c2c4c', '#341e4c', '#180c2c', '#ff3fd0', '#30e0ff', '#0c0418'],
    w: [0, 1, 2, 9, 2, 8, 9, 2, 9, 7],
    k: [9, 4, 6, 7, 5, 7, 4, 5, 7, 5],
    s: [0, 1, 3, 1, 4, 3, 1, 3, 1, 4],
    m: ['Ticket-Mite', 'Coin-Bug', 'Pixel-Imp', 'Bumper-Drone', 'CRT-Wraith', 'Pinball-Brute', 'Arcade-Boss'],
    n: ['Flare-Baked Crust|FLARE CRUST', 'Paper Ticket Drifts|TICKETS', 'Neon Cable Hum|NEON CABLES', 'Quarter-Slot Tunnel|COIN SLOTS', 'Cabinet Graveyard|CABINETS', 'Pinball Bumper Arena|BUMPERS', 'Chrome Ball Orbit|CHROME BALL', 'High-Score Laser Lane|LASER LANE', 'Jackpot Mirror Sphere|JACKPOT', 'Insert-Coin Warhead|ARCADE NUKE'],
  },
  t1b: {
    p: ['#4a2e26', '#6c341a', '#260e0a', '#ff6420', '#ffe070', '#160502'],
    w: [0, 4, 7, 4, 7, 4, 7, 9, 7, 7],
    k: [9, 9, 3, 3, 0, 4, 3, 5, 3, 7],
    s: [0, 4, 2, 4, 2, 3, 4, 2, 3, 4],
    m: ['Ash-Lizard', 'Cinder-Flea', 'Wyrm-Hatchling', 'Bone-Hound', 'Ember-Drake', 'Fang-Guard', 'Mother-Wyrm'],
    n: ['Claw-Marked Basalt|CLAW BASALT', 'Heaped Nesting Ash|NESTING ASH', 'Warm Shell Glow|SHELL GLOW', 'Vertebra Rib Tunnel|VERTEBRA', 'Hot Straw Roost|HOT STRAW', 'Spine-Spiral Gallery|SPINE SPIRAL', 'Fang-Gate Threshold|FANG GATE', 'Skull Watch Chamber|SKULL WATCH', 'Scaled Dragon Egg|DRAGON EGG', 'Wyrm-Heart Detonator|DRAGON NUKE'],
  },
  t1c: {
    p: ['#9c7026', '#b8861e', '#442806', '#ffd450', '#ff8c20', '#1c0f02'],
    w: [0, 5, 5, 7, 5, 8, 5, 8, 5, 7],
    k: [9, 2, 5, 0, 5, 2, 7, 5, 7, 5],
    s: [0, 2, 2, 2, 3, 2, 2, 3, 2, 4],
    m: ['Wax-Mite', 'Pollen-Fly', 'Light-Bee', 'Amber-Drone', 'Swarm-Lancer', 'Royal-Hornet', 'Hive-Queen'],
    n: ['Sticky Ochre Dust|OCHRE DUST', 'Warm Wax Seams|WAX SEAMS', 'Honey-Amber Glow|HONEY GLOW', 'Six-Sided Gallery|HEX GALLERY', 'Nectar Drip Atrium|NECTAR DRIP', 'Comb-Wall Citadel|COMB WALL', 'Glowing Drone Choir|DRONE CHOIR', 'Golden Swarm Hall|SWARM HALL', 'Royal Jelly Heart|ROYAL HEART', 'Hive Meltdown Core|HIVE NUKE'],
  },
  t1d: {
    p: ['#6878a8', '#4a60a0', '#20264e', '#ffd86a', '#ff5cc0', '#10142c'],
    w: [0, 1, 5, 8, 5, 9, 8, 5, 9, 7],
    k: [9, 4, 5, 0, 7, 5, 4, 7, 5, 4],
    s: [0, 4, 1, 4, 2, 1, 4, 3, 1, 4],
    m: ['Lint-Bunny', 'Button-Bug', 'Spring-Jack', 'Block-Golem', 'Toy-Soldier', 'Plush-Stalker', 'Giant-Bear'],
    n: ['Under-Bed Grey Dust|GREY DUST', 'Lost Giant Buttons|BUTTONS', 'Painted Rocket Wall|WALLPAPER', 'Marble Roll Tunnel|MARBLE RUN', 'Wooden Block City|BLOCK CITY', 'Spring-Box Landing|JACK-BOXES', 'Toy-Train Ring Track|TRAIN TRACK', 'Sticker-Door Hall|STICKER DOOR', 'Watching Bear Dome|BEAR DOME', 'Big Red Toy Button|TOY NUKE'],
  },
  t1e: {
    p: ['#4c7a84', '#266c8e', '#0a2648', '#48f0ff', '#ff70a8', '#041826'],
    w: [0, 6, 5, 6, 5, 8, 6, 8, 5, 7],
    k: [9, 2, 2, 8, 2, 0, 8, 5, 2, 7],
    s: [0, 2, 2, 0, 2, 3, 2, 0, 2, 4],
    m: ['Sand-Crab', 'Shell-Mite', 'Jelly-Pop', 'Coral-Eel', 'Siphon-Ray', 'Reef-Shark', 'Air-Whale'],
    n: ['Wet Tidal Sand|WET SAND', 'Shell Limestone Wall|LIMESTONE', 'Blue Siphon Glow|SIPHON GLOW', 'Living Coral Trench|CORAL TRENCH', 'Dry-Ocean Reef|DRY REEF', 'Bounce-Jelly Canopy|JELLY CANOPY', 'Sun-Shaft Lagoon|SUN SHAFTS', 'Clam-Door Amphora|CLAM DOOR', 'Singing Whale Orbit|WHALE ORBIT', 'Abyssal Reef Bomb|REEF NUKE'],
  },
  t1f: {
    p: ['#8894a0', '#605a62', '#26181c', '#ff4030', '#50b8ff', '#0c0608'],
    w: [0, 2, 9, 2, 9, 7, 9, 2, 9, 7],
    k: [9, 6, 6, 3, 6, 7, 6, 7, 5, 6],
    s: [0, 4, 3, 4, 3, 4, 3, 4, 3, 4],
    m: ['Hull-Mite', 'Spark-Spider', 'Deck-Drone', 'Security-Bot', 'Arc-Hound', 'Reactor-Mech', 'AI-Core'],
    n: ['Refrozen Impact Ice|IMPACT ICE', 'Torn Steel Plating|TORN PLATING', 'Red Alert Strip Glow|RED ALERT', 'Empty Crew Decks|CREW DECKS', 'Reactor Shield Bulk|SHIELD BULK', 'Tractor-Beam Shaft|TRACTOR BEAM', 'Blast-Door Nine Bay|BLAST DOOR 9', 'Console Bridge Ring|BRIDGE RING', 'Crashed Engine Star|ENGINE STAR', 'Scuttle Self-Destruct|SHIP NUKE'],
  },
  t1g: {
    p: ['#c6c0d4', '#9688b4', '#382c58', '#c8a0ff', '#ff98b8', '#141020'],
    w: [0, 3, 1, 8, 1, 8, 9, 8, 9, 7],
    k: [9, 0, 3, 0, 3, 4, 3, 7, 3, 4],
    s: [0, 1, 1, 3, 1, 3, 1, 3, 1, 4],
    m: ['Stair-Mite', 'Echo-Step', 'Door-Wisp', 'Marble-Knight', 'Portal-Imp', 'Escher-Shade', 'Keyhole-Warden'],
    n: ['Wind-Packed Snow|PACKED SNOW', 'Laid Marble Courses|MARBLE STEPS', 'Violet Landing Lamps|LANDING LAMP', 'The First Landing|1ST LANDING', 'The Same Landing|SAME LANDING', 'Six-Door Cube Hall|SIX DOORS', 'Sideways Balustrade|BALUSTRADE', 'Keyhole Paradox Nave|KEYHOLE NAVE', 'Mirror-Door Nexus|DOOR NEXUS', 'Exit-Door Detonator|STAIR NUKE'],
  },
  t1h: {
    p: ['#92a2b6', '#5a7898', '#1c2640', '#8fd0ff', '#ffc860', '#080c18'],
    w: [0, 3, 3, 8, 3, 7, 8, 9, 7, 7],
    k: [9, 1, 0, 3, 4, 0, 7, 3, 5, 7],
    s: [0, 0, 1, 0, 3, 1, 3, 0, 1, 4],
    m: ['Rime-Beetle', 'Ice-Flea', 'Hearth-Wisp', 'Beard-Crawler', 'Palm-Sentinel', 'Frost-Giant', 'Sun-Holder'],
    n: ['The Last Outer Snow|LAST SNOW', 'Breathing Blue Ice|BLUE ICE', 'Pale Hearth Glimmer|HEARTH GLOW', 'Frozen Beard Icicles|FROZEN BEARD', 'Lines of the Palm|PALM LINES', 'Closed-Fist Gallery|CLOSED FIST', 'Knuckle Arch Span|KNUCKLE ARCH', 'Warm Lantern Cradle|WARM CRADLE', 'Held-Sun Sanctum|HELD SUN', 'Titan Hearth Warhead|GIANT NUKE'],
  },
  gnosis: {
    p: ['#4f6270', '#3a2a58', '#1e0e32', '#38ffb8', '#ff34dc', '#0c0618'],
    w: [0, 5, 9, 5, 8, 9, 6, 9, 8, 7],
    k: [9, 2, 1, 4, 2, 7, 8, 4, 5, 7],
    s: [0, 2, 1, 3, 2, 4, 3, 1, 3, 4],
    m: ['Gnosis-Mite', 'Wave-Crawler', 'Crystal-Hound', 'Idol-Drone', 'Spore-Fiend', 'Bio-Titan', 'Hive-Apex'],
    n: ['Outer Colony Fringe|COLONY FRINGE', 'Scout Breach Tunnel|SCOUT BREACH', 'Singing Crystal Vein|SINGING VEIN', 'Idol Root Catacomb|IDOL ROOTS', 'Bioluminescent Nest|BIO-NEST', 'Doubling Wave Vault|WAVE VAULT', 'Abyssal Alien Trench|ALIEN TRENCH', 'Neon Hive Citadel|HIVE CITADEL', 'Apex Overmind Core|OVERMIND', 'Gnosis Purge Warhead|GNOSIS NUKE'],
  },
};

function makeLayer(idx, nameRaw, p, w, k, s, m, rand) {
  const [name, shortRaw] = nameRaw.split('|');
  const short = (shortRaw || name.slice(0, 14)).toUpperCase();
  const from = +(idx * 0.1).toFixed(1);
  const to = +((idx + 1) * 0.1).toFixed(1);
  const weird = idx + 1;
  const tall = idx === 9
    ? Math.round(126 + rand() * 14)
    : Math.min(132, Math.round(24 + idx * 10.5 + rand() * 10));

  // Layer 10 (index 9): ALWAYS VERY RED with nuke: true
  if (idx === 9) {
    return {
      idx, from, to, name, short,
      rock: '#3a0408',
      rock2: '#180104',
      vein: '#ff1e1e',
      fog: '#260205',
      amb: '#48060b',
      light: '#ff2e24',
      fogD: 0.0085,
      weather: WEATHER[w[idx]] === 'none' ? 'embers' : WEATHER[w[idx]],
      weird: 10,
      tall,
      monsters: {
        count: 8 + Math.floor(rand() * 4),
        kinds: [m[m.length - 1], m[Math.max(0, m.length - 2)], m[Math.max(0, m.length - 3)]],
        color: '#ff2828',
        scale: 1.9,
      },
      props: {
        kit: KITS[k[idx]],
        count: 14,
        color: '#5a080e',
        glow: 1.0,
      },
      shootables: {
        count: 10,
        kind: SHOTS[s[idx]],
        color: '#ff3b2f',
        gems: 60,
      },
      nuke: true,
    };
  }

  // Layers 1..9: progressive craziness, color drift, fog, lighting, monster/prop/shootable ramp
  const [rockCrust, rockMid, rockDeep, veinEarly, veinWild, fogBase] = p;
  let rock, rock2, vein, light, amb, fog, fogD;
  if (idx === 0) {
    // Grounded, boring, quiet surface layer
    rock = rockCrust;
    rock2 = mix(rockCrust, '#101014', 0.55);
    vein = mix(rockCrust, '#999da4', 0.35);
    light = mix(rockCrust, '#d8dde6', 0.5);
    amb = mix(rockCrust, '#1e2026', 0.65);
    fog = mix(rockCrust, '#101216', 0.72);
    fogD = 0.0032;
  } else if (idx === 1) {
    // Slightly deeper + introduces first few monsters
    rock = mix(rockCrust, rockMid, 0.38);
    rock2 = mix(rock, '#0e0e14', 0.58);
    vein = mix(veinEarly, rock, 0.45);
    light = mix(rock, veinEarly, 0.35);
    amb = mix(fogBase, rock, 0.38);
    fog = mix(fogBase, rock, 0.25);
    fogD = 0.0038;
  } else if (idx === 2) {
    // Weird lights arrive!
    rock = mix(rockCrust, rockMid, 0.78);
    rock2 = mix(rock, '#0b0b12', 0.62);
    vein = veinEarly;
    light = mix(veinEarly, '#ffffff', 0.2);
    amb = mix(fogBase, veinEarly, 0.22);
    fog = mix(fogBase, veinEarly, 0.14);
    fogD = 0.0044;
  } else {
    // Layers 4..9: progressively wilder color shifts toward weird & crimson-tinted L9
    const t = (idx - 2) / 6; // 0.16..1.0
    const hueShift = (rand() - 0.5) * (idx * 9) + (idx >= 6 ? (idx - 5) * 14 : 0);
    const baseRock = idx <= 5 ? mix(rockMid, rockDeep, (idx - 2) / 3) : mix(rockDeep, '#360a14', (idx - 5) / 4);
    rock = shiftHue(baseRock, hueShift * 0.4, 1 + t * 0.35, 1 + (idx >= 5 ? 0.08 : 0));
    rock2 = mix(rock, '#09030c', 0.62);
    const vRaw = mix(veinEarly, veinWild, Math.min(1, t * 1.15));
    vein = idx === 8 ? mix(vRaw, '#ff3a48', 0.52) : shiftHue(vRaw, hueShift, 1.15, 1.05);
    light = idx === 8 ? mix(vein, '#ff6858', 0.45) : mix(vein, '#ffffff', 0.15 + 0.05 * (idx % 2));
    amb = mix(fogBase, vein, 0.2 + t * 0.2);
    fog = idx === 8 ? mix(fogBase, '#38060e', 0.68) : mix(fogBase, vein, 0.14 + t * 0.14);
    fogD = +(0.0044 + t * 0.0036).toFixed(4);
  }

  const mCount = idx === 0 ? 0 : idx === 1 ? 3 : Math.min(12, 2 + idx + Math.floor(rand() * 2));
  const poolIdx = Math.min(m.length - 1, Math.floor((idx / 9) * m.length));
  const kinds = idx === 0
    ? []
    : [...new Set([m[poolIdx], m[Math.max(0, poolIdx - 1)], idx >= 5 ? m[Math.min(m.length - 1, poolIdx + 1)] : m[poolIdx]])];
  const mColor = idx === 0 ? rock : shiftHue(vein, (idx % 2 ? 28 : -28) + idx * 8, 1.2, 1.0);
  const mScale = +(0.85 + idx * 0.11).toFixed(2);

  const pCount = idx === 0 ? 4 : Math.min(16, 4 + idx + Math.floor(rand() * 3));
  const pGlow = idx === 0 ? 0.05 : idx === 1 ? 0.15 : +(Math.min(0.95, 0.3 + (idx - 2) * 0.1)).toFixed(2);
  const sCount = idx === 0 ? 2 : Math.min(10, 2 + Math.floor(idx * 0.9) + (rand() < 0.4 ? 1 : 0));
  const gems = 4 + idx * 5 + (idx >= 7 ? 8 : 0);

  return {
    idx, from, to, name, short,
    rock, rock2, vein, fog, amb, light, fogD,
    weather: idx === 0 ? 'none' : WEATHER[w[idx]],
    weird, tall,
    monsters: { count: mCount, kinds, color: mColor, scale: mScale },
    props: { kit: KITS[k[idx]], count: pCount, color: idx === 0 ? rock2 : mix(rock, vein, 0.38), glow: pGlow },
    shootables: { count: sCount, kind: SHOTS[s[idx]], color: shiftHue(vein, 35, 1.25, 1.08), gems },
  };
}

function buildWorld(key, spec) {
  const rand = rng(hashKey('axle-layer:' + key));
  return spec.n.map((nRaw, idx) => makeLayer(idx, nRaw, spec.p, spec.w, spec.k, spec.s, spec.m, rand));
}

export const LAYERS = Object.fromEntries(
  WORLD_KEYS.map(k => [k, buildWorld(k, SPEC[k])]),
);

const PROC_ADJ = ['Silent', 'Fractured', 'Glassy', 'Boiling', 'Cinder', 'Hollow', 'Magnetic', 'Spore', 'Obsidian', 'Quantum', 'Rusted', 'Abyssal', 'Gilded', 'Static', 'Prism', 'Sunken', 'Crimson', 'Violet', 'Tectonic', 'Echoing'];
const PROC_NOUN = ['Regolith', 'Shelf', 'Gallery', 'Conduit', 'Basin', 'Vault', 'Rift', 'Atrium', 'Trench', 'Sanctum', 'Catacomb', 'Foundry', 'Bridge', 'Spire', 'Cavern', 'Mantle', 'Abyss', 'Core', 'Chamber', 'Orrery'];
const PROC_CACHE = new Map();

function generateFallback(key) {
  const rand = rng(hashKey('fallback-world:' + key));
  const tag = key.replace(/[^a-z0-9]+/gi, '').toUpperCase().slice(0, 6) || 'EXO';
  const hueA = Math.floor(rand() * 360);
  const p = [
    shiftHue('#7a7268', hueA, 0.65, 1),
    shiftHue('#58627a', hueA + 40, 1.0, 0.9),
    shiftHue('#2a2846', hueA + 95, 1.1, 0.78),
    shiftHue('#55e0ff', hueA + 140, 1.2, 1.0),
    shiftHue('#ff68d0', hueA + 230, 1.2, 1.0),
    shiftHue('#0c0e1c', hueA + 70, 0.9, 0.7),
  ];
  const pick10 = (max, force0) => Array.from({ length: 10 }, (_, i) => (i === 0 && force0 !== undefined ? force0 : Math.floor(rand() * max)));
  const w = pick10(WEATHER.length, 0);
  const k = pick10(KITS.length);
  const s = pick10(SHOTS.length);
  const m = Array.from({ length: 6 }, (_, i) => `${PROC_ADJ[Math.floor(rand() * PROC_ADJ.length)]}-${['Mite', 'Hound', 'Drone', 'Shade', 'Wyrm', 'Titan'][i]}`);
  const used = new Set();
  const n = Array.from({ length: 10 }, (_, i) => {
    if (i === 9) return `${tag} Crimson Core Bomb|${tag} NUKE`;
    let nm;
    do {
      nm = `${tag} ${PROC_ADJ[Math.floor(rand() * PROC_ADJ.length)]} ${PROC_NOUN[Math.floor(rand() * PROC_NOUN.length)]}`;
    } while (used.has(nm));
    used.add(nm);
    return `${nm}|${nm.slice(tag.length + 1, tag.length + 15)}`;
  });
  return buildWorld(key, { p, w, k, s, m, n });
}

export function layersFor(key) {
  const k = String(key || '').toLowerCase();
  if (LAYERS[k]) return LAYERS[k];
  if (!PROC_CACHE.has(k)) PROC_CACHE.set(k, generateFallback(k || 'unknown'));
  return PROC_CACHE.get(k);
}

export function layerAt(key, frac = 0) {
  const arr = layersFor(key);
  const f = Number.isFinite(frac) ? Math.max(0, Math.min(1, frac)) : 0;
  const idx = Math.min(9, Math.max(0, Math.floor(f * 10)));
  return arr[idx];
}

export function layerColors(key) {
  const arr = layersFor(key);
  return arr.map((l, i) => {
    if (i === 9) return '#ff1e1e';
    if (i === 0) return l.rock;
    if (i === 1) return mix(l.rock, l.vein, 0.45);
    return l.vein;
  });
}
