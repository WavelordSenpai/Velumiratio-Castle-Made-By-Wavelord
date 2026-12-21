export interface CigarInfo {
  id: 'montecristo' | 'la-morena' | 'cohiba' | 'romeo-julieta';
  brand: string;
  name: string;
  origin: string;
  strength: 'Mild-Medium' | 'Medium' | 'Medium-Full' | 'Full';
  flavourNotes: string[];
  size: string;
  ringGauge: number;
  typicalPrice: string;
  description: string;
  favouriteTag?: string;
  wrapperHex: string;
  bandBg: string;
  bandAccent: string;
  bandText: string;
  lengthScale: number;
  radiusScale: number;
}

export interface BottleInfo {
  id: string;
  name: string;
  category: 'Whiskey' | 'Wine' | 'Beer';
  type: string;
  origin: string;
  abv: string;
  typicalPrice: string;
  description: string;
  shape: 'jw-black' | 'jw-blue' | 'jack' | 'jameson' | 'wine-red' | 'wine-white' | 'beer';
  glassHex: number;
  liquidHex: number;
  labelBg: string;
  labelAccent: string;
  labelTitle: string;
  labelSub: string;
  capsuleHex: number;
  opacity?: number;
}

export interface CutterInfo {
  kind: 'cutter';
  title: string;
  tagline: string;
  description: string;
  tip: string;
}

export type LoungeModalPayload =
  | { kind: 'cigar'; data: CigarInfo }
  | { kind: 'bottle'; data: BottleInfo }
  | CutterInfo;

export const CIGAR_CUTTER_INFO: CutterInfo = {
  kind: 'cutter',
  title: 'Luxury Double-Guillotine Cutter',
  tagline: 'Cigar Cutter - cuts cap before smoking',
  description:
    'A precision stainless-steel and antique-gold double-blade guillotine cutter used to cleanly open the closed head (cap) of a hand-rolled cigar while keeping the wrapper leaf intact.',
  tip: 'Trim only 1–2 mm right above the shoulder seam so the wrapper does not unravel during the smoke.',
};

export const HUMIDOR_CIGARS: CigarInfo[] = [
  {
    id: 'montecristo',
    brand: 'Montecristo',
    name: 'Montecristo White Series / No. 2',
    origin: 'Cuba (No. 2) / Dominican Republic (White Series)',
    strength: 'Medium-Full',
    flavourNotes: ['Cocoa', 'Espresso', 'Cedar', 'Roasted Nuts', 'Warm Spice'],
    size: '6.1" × 52 (Piramides / Torpedo)',
    ringGauge: 52,
    typicalPrice: '$12–$18 (White Series) · $25–$45+ (Cuban No. 2)',
    description:
      'One of the most recognizable cigars in the world. The White Series offers creamy vanilla, almond, and smooth cedar in a silky Connecticut wrapper, while the classic Cuban No. 2 brings deeper cocoa, espresso, and toasted spice.',
    favouriteTag: "Brother's Favourite",
    wrapperHex: '#7A4A28',
    bandBg: '#F6F2E9',
    bandAccent: '#D4AF37',
    bandText: '#1C1712',
    lengthScale: 1.04,
    radiusScale: 1.04,
  },
  {
    id: 'la-morena',
    brand: 'La Morena',
    name: 'La Morena Maduro',
    origin: 'Dominican Republic',
    strength: 'Medium',
    flavourNotes: ['Roasted Coffee', 'Dark Cocoa', 'Subtle Earth', 'Soft Sweetness'],
    size: '5.0" × 47 (Robusto)',
    ringGauge: 47,
    typicalPrice: '$1.50–$5.00 per single',
    description:
      'A smooth, approachable everyday Dominican smoke wrapped in a darker Maduro leaf. Known for straightforward notes of roasted coffee, gentle cocoa, and light earthiness at a classic value price.',
    favouriteTag: 'Personal Favourite',
    wrapperHex: '#3B2113',
    bandBg: '#4A0E1B',
    bandAccent: '#E2B857',
    bandText: '#FAF1DC',
    lengthScale: 0.92,
    radiusScale: 0.96,
  },
  {
    id: 'cohiba',
    brand: 'Cohiba',
    name: 'Cohiba Robusto',
    origin: 'Cuba',
    strength: 'Medium-Full',
    flavourNotes: ['Honey', 'Leather', 'Cedar', 'Dark Cocoa', 'White Pepper'],
    size: '4.9" × 50 (Robusto)',
    ringGauge: 50,
    typicalPrice: '$55–$85+ per single',
    description:
      'A flagship Cuban robusto prized for balanced complexity and triple-fermented Vuelta Abajo tobacco. Smooth earthy richness unfolds alongside delicate honey sweetness and crisp cedar.',
    wrapperHex: '#6B3E21',
    bandBg: '#121212',
    bandAccent: '#D4AF37',
    bandText: '#F5E7B2',
    lengthScale: 0.90,
    radiusScale: 1.02,
  },
  {
    id: 'romeo-julieta',
    brand: 'Romeo y Julieta',
    name: 'Romeo y Julieta Churchill',
    origin: 'Cuba',
    strength: 'Medium',
    flavourNotes: ['Toasted Cedar', 'Dried Cherry', 'Almond', 'Floral Cream'],
    size: '7.0" × 47 (Churchill)',
    ringGauge: 47,
    typicalPrice: '$28–$48 per single',
    description:
      'Named after Sir Winston Churchill, this iconic long vitola delivers an aromatic, balanced medium-bodied smoke built around fragrant cedar, subtle orchard sweetness, and smooth nutty cream.',
    wrapperHex: '#6E3F22',
    bandBg: '#8C141E',
    bandAccent: '#E0BD63',
    bandText: '#FFF8E8',
    lengthScale: 1.12,
    radiusScale: 0.96,
  },
];

export const MINI_BAR_BOTTLES: BottleInfo[] = [
  // Top shelf — Whiskeys
  {
    id: 'jw-black',
    name: 'Johnnie Walker Black Label',
    category: 'Whiskey',
    type: 'Blended Scotch Whisky (12 Year Old)',
    origin: 'Scotland',
    abv: '40% ABV',
    typicalPrice: '$35–$48 (750 ml)',
    description:
      'A benchmark 12-year-old blended Scotch crafted from single malts and grains across Scotland, layered with dark fruit, sweet vanilla, spiced caramel, and signature gentle peat smoke.',
    shape: 'jw-black',
    glassHex: 0x3b220b,
    liquidHex: 0xb86416,
    labelBg: '#111214',
    labelAccent: '#D4AF37',
    labelTitle: 'JOHNNIE WALKER',
    labelSub: 'BLACK LABEL · 12',
    capsuleHex: 0x161618,
    opacity: 0.88,
  },
  {
    id: 'jw-blue',
    name: 'Johnnie Walker Blue Label',
    category: 'Whiskey',
    type: 'Prestige Blended Scotch Whisky',
    origin: 'Scotland',
    abv: '40% ABV',
    typicalPrice: '$210–$260 (750 ml)',
    description:
      'Johnnie Walker’s velvety flagship blend using rare cask-selected Scottish whiskies. Opens with soft honey, hazelnut, and dried apricot before finishing with rich dark chocolate and silky smoke.',
    shape: 'jw-blue',
    glassHex: 0x13334c,
    liquidHex: 0xc2781e,
    labelBg: '#0E243B',
    labelAccent: '#E6C667',
    labelTitle: 'JOHNNIE WALKER',
    labelSub: 'BLUE LABEL',
    capsuleHex: 0x0b1c2e,
    opacity: 0.84,
  },
  {
    id: 'jack-daniels',
    name: "Jack Daniel's Old No. 7",
    category: 'Whiskey',
    type: 'Tennessee Sour Mash Whiskey',
    origin: 'Lynchburg, Tennessee, USA',
    abv: '40% ABV',
    typicalPrice: '$25–$32 (750 ml)',
    description:
      'Charcoal-mellowed drop by drop through ten feet of sugar maple charcoal before aging in new charred oak barrels. Classic notes of toasted caramel, vanilla bean, banana bread, and light oak.',
    shape: 'jack',
    glassHex: 0x3d230d,
    liquidHex: 0xb55d14,
    labelBg: '#0F1012',
    labelAccent: '#E8E4DA',
    labelTitle: "JACK DANIEL'S",
    labelSub: 'OLD No. 7',
    capsuleHex: 0x111111,
    opacity: 0.88,
  },
  {
    id: 'jameson',
    name: 'Jameson Irish Whiskey',
    category: 'Whiskey',
    type: 'Triple-Distilled Blended Irish Whiskey',
    origin: 'Midleton, Cork, Ireland',
    abv: '40% ABV',
    typicalPrice: '$26–$34 (750 ml)',
    description:
      'Triple-distilled for smooth everyday balance and matured in seasoned oak and sherry casks. Bright notes of green apple, sweet vanilla, toasted wood, and mild nutty spice.',
    shape: 'jameson',
    glassHex: 0x1d4726,
    liquidHex: 0xbe7320,
    labelBg: '#EFE7D2',
    labelAccent: '#1E542B',
    labelTitle: 'JAMESON',
    labelSub: 'IRISH WHISKEY',
    capsuleHex: 0x7c1c1e,
    opacity: 0.86,
  },
  // Wines
  {
    id: 'cabernet-red',
    name: 'Cabernet Sauvignon Reserve',
    category: 'Wine',
    type: 'Dry Red Wine',
    origin: 'Bordeaux / Napa Valley Style',
    abv: '13.5% ABV',
    typicalPrice: '$22–$38 (750 ml)',
    description:
      'Full-bodied dark ruby red wine offering layered blackcurrant, dark plum, cedar box, and supple toasted oak tannins. A classic evening pairing beside dark chocolate or roasted dishes.',
    shape: 'wine-red',
    glassHex: 0x1d090d,
    liquidHex: 0x520816,
    labelBg: '#F4ECDC',
    labelAccent: '#7A1624',
    labelTitle: 'CHÂTEAU NOIR',
    labelSub: 'CABERNET SAUVIGNON',
    capsuleHex: 0x5c0a1a,
    opacity: 0.94,
  },
  {
    id: 'pinot-red',
    name: 'Pinot Noir Estate',
    category: 'Wine',
    type: 'Light-to-Medium Dry Red Wine',
    origin: 'Burgundy / Willamette Style',
    abv: '13.0% ABV',
    typicalPrice: '$24–$42 (750 ml)',
    description:
      'Elegant, silky red wine with bright wild cherry, raspberry, subtle clove spice, and gentle earthy forest floor notes finishing crisp and smooth.',
    shape: 'wine-red',
    glassHex: 0x220c10,
    liquidHex: 0x6e0d1e,
    labelBg: '#191414',
    labelAccent: '#D4AF37',
    labelTitle: 'VELUM RESERVE',
    labelSub: 'PINOT NOIR',
    capsuleHex: 0x2a0910,
    opacity: 0.92,
  },
  {
    id: 'sauvignon-white',
    name: 'Sauvignon Blanc',
    category: 'Wine',
    type: 'Crisp Dry White Wine',
    origin: 'Marlborough, New Zealand',
    abv: '12.5% ABV',
    typicalPrice: '$16–$28 (750 ml)',
    description:
      'Vibrant pale-straw white wine bursting with zesty grapefruit, lime leaf, passionfruit, and crisp mineral acidity served chilled.',
    shape: 'wine-white',
    glassHex: 0x8ea67c,
    liquidHex: 0xe6e8b8,
    labelBg: '#F6F4EE',
    labelAccent: '#2C6E63',
    labelTitle: 'COASTAL VINE',
    labelSub: 'SAUVIGNON BLANC',
    capsuleHex: 0xd8c382,
    opacity: 0.72,
  },
  // Beers
  {
    id: 'stag-lager',
    name: 'Stag Lager Beer',
    category: 'Beer',
    type: 'Caribbean Full-Bodied Lager',
    origin: 'Champs Fleurs, Trinidad & Tobago',
    abv: '5.2–5.5% ABV',
    typicalPrice: '~TT$13 / $2–$4 per bottle',
    description:
      'Brewed by Carib Brewery since 1972 in its iconic green bottle. Known across Trinidad & Tobago for a bolder, crisp full-bodied lager taste with a clean, refreshing finish.',
    shape: 'beer',
    glassHex: 0x1e5c2c,
    liquidHex: 0xd4a438,
    labelBg: '#F6F3EA',
    labelAccent: '#135E2A',
    labelTitle: 'STAG',
    labelSub: 'LAGER BEER · TT',
    capsuleHex: 0xd4af37,
    opacity: 0.85,
  },
  {
    id: 'heineken',
    name: 'Heineken Lager',
    category: 'Beer',
    type: 'European Pale Lager',
    origin: 'Amsterdam, Netherlands',
    abv: '5.0% ABV',
    typicalPrice: '$2–$4 per bottle',
    description:
      'Brewed with pure malt, hops, water, and Heineken’s signature A-yeast in a bright green bottle. Crisp, lightly bitter, and refreshingly balanced with subtle fruity undertones.',
    shape: 'beer',
    glassHex: 0x166128,
    liquidHex: 0xe0b543,
    labelBg: '#0E5D28',
    labelAccent: '#D92626',
    labelTitle: 'HEINEKEN',
    labelSub: 'ORIGINAL LAGER',
    capsuleHex: 0x145a28,
    opacity: 0.85,
  },
  {
    id: 'carlsberg',
    name: 'Carlsberg Pilsner',
    category: 'Beer',
    type: 'Danish Pilsner Lager',
    origin: 'Copenhagen, Denmark',
    abv: '5.0% ABV',
    typicalPrice: '$2–$4 per bottle',
    description:
      'A classic smooth Danish pilsner offering bright crispness, mild hop bitterness, and light malty sweetness with a clean golden finish.',
    shape: 'beer',
    glassHex: 0x1b5927,
    liquidHex: 0xd9ad3c,
    labelBg: '#124D25',
    labelAccent: '#E2E8DF',
    labelTitle: 'CARLSBERG',
    labelSub: 'DANISH PILSNER',
    capsuleHex: 0xdbe2d8,
    opacity: 0.85,
  },
];
