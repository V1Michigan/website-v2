// Every colour and material value the scene uses lives here.
// A palette is plain data: swap it with controller.setPalette(palette).
// Hex values are sRGB. The canvas is always transparent; `pageBg` is the colour the
// host page paints behind it (and what distant objects fade toward).
// `world` picks the set dressing: 'gingerbread' (board, gumdrops, house) or 'snow' (snow hill, spruces).

export const GINGERBREAD = {
  id: 'gingerbread',
  label: 'Gingerbread',
  world: 'gingerbread',
  pageBg: '#7E4B26',            // baked gingerbread page ground (supplied by the page)
  fog: '#7E4B26',
  fogNear: 13, fogFar: 30,
  exposure: 1.0,

  // warm indoor holiday light: warm key upper-left, soft cool fill, gentle rim
  light: {
    sky: '#DCE4F0', ground: '#7A604E', hemi: 1.45,       // cool fill from above, warm bounce from the board
    key: '#FFE2B8', keyIntensity: 2.2, keyDir: [-4.2, 5.6, 3.8],
    rim: '#DCE6FF', rimIntensity: 1.25,                    // separates the tree from the brown page
    env: { top: '#FFF3E2', horizon: '#C89A72', bottom: '#5E361B', panel: '#FFE2B8' },
  },

  // spruce, bottom -> top, plus the shadowed underside
  foliage: ['#1F5A3E', '#2C6E4B', '#3B8259'],
  foliageUnder: '#123826',
  foliageVar: 0.05,                                        // per-facet lightness variation

  // royal icing (tier caps, piping, roof): slightly glossy
  snow: '#FFF8EE', snowShade: '#F3E6D6',
  icing: { roughness: 0.38, clearcoat: 0.35, env: 0.8, glow: 0.2 },
  snowCaps: true,

  // gingerbread board + powdered sugar
  ground: '#9A5B2E', groundShade: '#87502A', groundAO: '#4A2914',
  boardEdge: '#6E3D1C',
  sugar: '#B87A48', sugarShade: '#A86C3D',          // powdered sugar: some facets fully dusted, some half
  trunk: '#5A3A22',
  ink: '#3A2213',                                          // thread, eyes, door
  gumdrops: ['#D42E2A', '#2F8A4E', '#E8B84A'],
  window: '#FFD27A',

  // snow-world bits (used when world === 'snow')
  distant: ['#2A5546', '#3D6B5C'],

  // string lights
  wire: '#24563C', bulbOff: '#3E6049', bulbOn: ['#FFD27A', '#FFD27A', '#FFE3A6'],
  glow: '#FFB95E', litDim: 0.72,

  gift: { paper: '#D42E2A', ribbon: '#FFF8EE', bow: '#FFF8EE', tissue: '#F4EADC' },
  rarityGlow: { legendary: '#E8B84A' },          // only Legendary lights the board; rarity otherwise reads from the sugar marks
  glowStrength: 0.3,                                  // warm wash on facets near lit bulbs

  ornament: {
    // Common: matte satin
    baubles: ['#D42E2A', '#FFF8EE', '#2F8A4E', '#E8B84A'],
    tinsel: '#E8B84A',
    snowflake: '#FFF8EE', snowflakeShade: '#EADFD0',
    candy: ['#D42E2A', '#FFF8EE'],
    // Rare: glossy
    mitten: '#C23A2C', mittenCuff: '#FFF8EE', marker: '#E8B84A',
    duck: '#F2C94C', beak: '#E8833A',
    floppy: '#2F5FA8', floppyShutter: '#C9D1DB', floppyLabel: '#FFF8EE', floppyStripe: '#D42E2A',
    // Legendary
    pickle: '#6AAE40',
    rocketBody: '#F7F4EF', rocketAccent: '#D42E2A', rocketWindow: '#2F5FA8', flame: '#E8B84A',
    star: '#E8B84A',
    gold: '#E8B84A', silver: '#C9D1DB',
    sparkle: '#FFE7A8',
    // V1 Michigan + UMich set
    northstar: '#EECD5E', v1gold: '#EECD5E', hat: '#D42E2A', hatTrim: '#FFF8EE',
    maize: '#FFCB05', maizeDark: '#E0AE00', umblue: '#00274C',
    cheese: '#F4C04E', cheeseSide: '#E9A93A', crust: '#C98A45', pepperoni: '#B5372A',
    micBody: '#2B2B30', micSwitch: '#D42E2A',
    stick: '#1E1E22', cube: '#26262B',
    squirrel: '#8C8781', squirrelLight: '#E2DAD0', squirrelTail: '#A9A39B', acorn: '#C68B4A', acornCap: '#5C3B22',
    jug: '#7A4526', wolverine: '#3B2A20', wolverineTan: '#C9A06A',
    drone: '#F4F2EE', droneDark: '#2B2B30', prop: '#3A3F48',
    helmet: '#00274C', mask: '#C9D1DB',
    card: '#FFF8EE', cardBand: '#00274C', lanyard: '#FFCB05',
    target: '#D42E2A', targetWhite: '#FFF8EE', dart: '#2B2B30', flight: '#FFCB05',
    camera: '#1E1E22', lens: '#C9D1DB',
    tee: '#FFF8EE', pulse: '#D42E2A', hanger: '#B07A4A',
    stone: '#B8A58C', stoneDark: '#9C8A72', copper: '#5FA38A', clock: '#FFF8EE',
    book: '#2F5FA8', paper: '#FFF8EE',
  },

  // material response per rarity (no harsh speculars)
  material: {
    common: { roughness: 0.6, metalness: 0.0, env: 0.55 },
    rare: { roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25, env: 0.9 },
    glass: { roughness: 0.05, opacity: 0.8, clearcoat: 1.0, env: 1.9, iridescence: 0.35, glow: 0.1 },
    metal: { roughness: 0.32, metalness: 1.0, env: 1.05 },
  },
};

export const TRAIL_MAP = {
  ...GINGERBREAD,
  id: 'trailMap',
  label: 'Trail Map',
  world: 'snow',
  pageBg: '#F5F7F9',
  fog: '#F5F7F9', fogNear: 11.5, fogFar: 24,
  light: {
    sky: '#E8EFF7', ground: '#9FB2C8', hemi: 1.55,
    key: '#FFE4C2', keyIntensity: 2.1, keyDir: [-5.5, 3.2, 3.6],
    rim: '#DCE7F5', rimIntensity: 0.35,
    env: { top: '#F7FAFD', horizon: '#E3EAF2', bottom: '#A9BAD0', panel: '#FFF1DC' },
  },
  foliage: ['#123B2E', '#1B4D3B', '#2A6550'],
  foliageUnder: '#0C2A21',
  foliageVar: 0.045,
  snow: '#FFFFFF', snowShade: '#EEF2F6',
  icing: { roughness: 0.9, clearcoat: 0, env: 0.4 },
  ground: '#FFFFFF', groundShade: '#E6ECF3', groundAO: '#9FB2C8',
  trunk: '#5B4636', ink: '#1B2333',
  wire: '#173A2E', bulbOff: '#3E4A3C', litDim: 0.62,
  gift: { paper: '#C8462F', ribbon: '#F5F7F9', bow: '#EECD5E', tissue: '#E4EAF1' },
  ornament: {
    ...GINGERBREAD.ornament,
    baubles: ['#C8462F', '#FFFFFF', '#1B4D3B', '#2F5FA8'],
    snowflake: '#FFFFFF', snowflakeShade: '#DCE6F2',
    candy: ['#C8462F', '#FFFFFF'], mitten: '#C8462F', mittenCuff: '#FFFFFF', marker: '#EECD5E',
    floppyLabel: '#FFFFFF', floppyStripe: '#C8462F', rocketAccent: '#C8462F', rocketBody: '#F7F8FA',
    star: '#EECD5E', flame: '#EECD5E', gold: '#D9B24C', tinsel: '#E2C36A', sparkle: '#FFF6D8',
  },
};

export const MAIZE_NIGHT = {
  ...GINGERBREAD,
  id: 'maizeNight',
  label: 'Maize Night',
  world: 'snow',
  pageBg: '#0B1A2C',
  fog: '#0B1A2C', fogNear: 11, fogFar: 22,
  exposure: 1.05,
  light: {
    sky: '#5D7DA6', ground: '#0E1A2A', hemi: 1.15,
    key: '#C9D9FF', keyIntensity: 1.3, keyDir: [-4.5, 4.5, 3.5],
    rim: '#7FA6E0', rimIntensity: 1.0,
    env: { top: '#26405F', horizon: '#14263B', bottom: '#060D17', panel: '#9DB8E8' },
  },
  foliage: ['#0F3328', '#17463A', '#25604C'],
  foliageUnder: '#081B15',
  snow: '#E6EEF8', snowShade: '#BFD0E6',
  icing: { roughness: 0.8, clearcoat: 0, env: 0.5 },
  ground: '#D7E2F0', groundShade: '#9FB4D0', groundAO: '#3A4C66',
  distant: ['#1D3D3A', '#2A4C4C'],
  trunk: '#4A3628', ink: '#0B1A2C',
  wire: '#10241C', bulbOff: '#2A3340',
  bulbOn: ['#FFCB05', '#FFD27A', '#FFE9B0'], glow: '#FFB547', litDim: 0.8, glowStrength: 0.35,
  gift: { paper: '#00274C', ribbon: '#FFCB05', bow: '#FFCB05', tissue: '#D7E2F0' },
  ornament: {
    ...GINGERBREAD.ornament,
    baubles: ['#C8462F', '#E8EEF6', '#2F5FA8', '#FFCB05'],
    star: '#FFCB05', flame: '#FFCB05', marker: '#FFCB05', floppy: '#00274C', floppyStripe: '#FFCB05', gold: '#E2B23C',
  },
};

// Shipmas Express: the tree on a snow disc under moonlight, in front of a pixel night.
export const EXPRESS = {
  ...GINGERBREAD,
  id: 'express', label: 'Shipmas Express', world: 'gingerbread',
  pageBg: '#132744', fog: '#132744', fogNear: 12, fogFar: 26, exposure: 1.05,
  light: {
    sky: '#C9D8F0', ground: '#24406B', hemi: 1.4,
    key: '#E4EEFF', keyIntensity: 2.0, keyDir: [-4.2, 5.6, 3.8],      // moonlight
    rim: '#FFD9A0', rimIntensity: 1.5,                                  // warm lamp rim off the train windows
    env: { top: '#EAF1FF', horizon: '#6F86A6', bottom: '#0A1628', panel: '#FFE6C4' },
  },
  foliage: ['#2B7350', '#38865E', '#4A9A6D'], foliageUnder: '#174A33',
  snow: '#F4F8FC', snowShade: '#DCE6F0', icing: { roughness: 0.8, clearcoat: 0.05, env: 0.45, glow: 0.12 },
  ground: '#F4F8FC', groundShade: '#DCE6F0', groundAO: '#6F86A6', boardEdge: '#9DB7D6',
  sugar: '#F4F8FC', sugarShade: '#DCE6F0',
  gumdrops: ['#D8283A', '#EECD5E', '#2E6B47'],
  trunk: '#4E3523', ink: '#0A1628',
  gift: { paper: '#D8283A', ribbon: '#EECD5E', bow: '#EECD5E', tissue: '#E6EDF5' },
  rarityGlow: { legendary: '#EECD5E' },
};

export const PALETTES = { gingerbread: GINGERBREAD, trailMap: TRAIL_MAP, maizeNight: MAIZE_NIGHT, express: EXPRESS };
export const DEFAULT_PALETTE = EXPRESS;
