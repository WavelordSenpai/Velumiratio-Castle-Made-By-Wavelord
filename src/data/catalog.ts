import type { LibraryBook, PenModel } from '../types';

const envContact = (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined)?.trim();
export const ADMIN_EMAILS: readonly string[] = envContact ? [envContact] : [];

export const STUDIO_BRAND = {
  appName: "Velumiratio's Castle",
  studioName: 'Velumiratio Pen Studio',
  umbrella: 'WaveLord',
  handle: '@velumiratio',
  origin: 'Port of Spain, Trinidad & Tobago',
  motto: 'Each Pen Has Its Own Imperfections. No Two Are Exactly Alike. Commissions Welcome.',
};

export const INITIAL_PENS: PenModel[] = [
  {
    id: 'ombre-claire',
    name: 'Ombre Claire — Default Edition',
    subtitle: 'Hand-Turned Obsidian Lacquer & 18k Gold Trim',
    priceTTD: 1850,
    bodyColor: '#121214',
    bodyColorName: 'Midnight Obsidian Lacquer',
    nibColor: 'gold',
    trimColor: 'gold',
    bodyShape: 'rounded',
    lengthMm: 144,
    nibSize: 'Medium Architectural',
    description:
      'Our flagship silhouette. Multi-layer hand-rubbed obsidian lacquer paired with warm antique gold collars and a tuned 18k gold nib that settles effortlessly into cotton rag paper.',
    specialDetails: 'Double-banded gold cap ring, engraved breather slit, balanced brass converter core.',
    isDefault: true,
  },
  {
    id: 'poes-raven',
    name: "Poe's Raven",
    subtitle: 'Deep Raven Slate & Burnished Silver',
    priceTTD: 2100,
    bodyColor: '#1B1D24',
    bodyColorName: 'Raven Feather Slate',
    nibColor: 'silver',
    trimColor: 'silver',
    bodyShape: 'slim',
    lengthMm: 140,
    nibSize: 'Fine Gothic Flex',
    description:
      'Turned for nocturnal verse and sharp hairline flourishes. A slender raven-dark barrel crowned with cool rhodium-toned trim and a springy silver nib.',
    specialDetails: 'Slender tapered silhouette, faceted finial, responsive fine tines.',
  },
  {
    id: 'dostoevsky-black',
    name: 'Dostoevsky Black',
    subtitle: 'Heavyweight Ebonite & Antique Brass',
    priceTTD: 2400,
    bodyColor: '#1C1612',
    bodyColorName: 'Charred Ebonite',
    nibColor: 'gold',
    trimColor: 'gold',
    bodyShape: 'thick',
    lengthMm: 150,
    nibSize: 'Broad Stub',
    description:
      'A commanding, warm-to-the-touch ebonite instrument built for long philosophical drafts. Weighted section grip reduces finger fatigue across midnight manuscripts.',
    specialDetails: 'Thick cigar profile, aged brass clip, generous ink reservoir.',
  },
  {
    id: 'port-of-spain-noir',
    name: 'Port of Spain Noir',
    subtitle: 'Trinidadian Mahogany Grain & Obsidian',
    priceTTD: 1950,
    bodyColor: '#2B1610',
    bodyColorName: 'Smoked Caribbean Cedar',
    nibColor: 'gold',
    trimColor: 'gold',
    bodyShape: 'flat-top',
    lengthMm: 142,
    nibSize: 'Medium-Fine',
    description:
      'Born in our Trinidadian workshop from dark smoked hardwood sealed in clear gloss resin. Every grain wave guarantees no two instruments ever share a twin.',
    specialDetails: 'Architectural flat-top crown, warm tropical wood undertones.',
  },
  {
    id: 'cathedral-gold',
    name: 'Cathedral Gold',
    subtitle: 'Fluted Gilt Bronze & Deep Onyx',
    priceTTD: 2850,
    bodyColor: '#292214',
    bodyColorName: 'Gilt Cathedral Bronze',
    nibColor: 'gold',
    trimColor: 'gold',
    bodyShape: 'flat-top',
    lengthMm: 147,
    nibSize: 'Broad Italic',
    description:
      'Inspired by arched limestone lancets and candlelit altars. Rich bronze-gold lacquer with gleaming stepped rings and expressive italic nib geometry.',
    specialDetails: 'Stepped gothic crown, heavy gilt center band, crisp line variation.',
  },
  {
    id: 'blood-ink',
    name: 'Blood Ink',
    subtitle: 'Oxblood Urushi-Tone & Gold Crest',
    priceTTD: 2250,
    bodyColor: '#4D1119',
    bodyColorName: 'Deep Oxblood Lacquer',
    nibColor: 'gold',
    trimColor: 'gold',
    bodyShape: 'rounded',
    lengthMm: 145,
    nibSize: 'Medium Wet Flow',
    description:
      'Rich crimson-black lacquer that glows burgundy under direct lamplight. Tuned for wet, saturated shading inks and dramatic signatures.',
    specialDetails: 'Translucent burgundy depth, warm gold trim, generous ebonite feed channels.',
  },
];

export const LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'pdf-crime-and-punishment',
    title: 'Crime and Punishment',
    author: 'Fyodor Dostoevsky',
    editionNote: 'Complete Barnes & Noble Classics PDF (596 pages)',
    cover: {
      leatherType: 'black-leather',
      motif: 'castle',
    },
    pages: ['Complete PDF Edition — 596 pages'],
    pdfUrl:
      '/assets/aistudio/Crime_and_Punishment__Fyodor_Dostoevsky__Constance_Garnett_etc.___z-library.sk__1lib.sk__z-lib.sk__40934387.pdf',
    coverImageUrl: '/assets/covers/crime_and_punishment.jpg',
    pageCount: 596,
  },
  {
    id: 'pdf-brothers-karamazov',
    title: 'The Brothers Karamazov',
    author: 'Fyodor Dostoevsky',
    editionNote: 'Complete Pevear & Volokhonsky PDF (1,240 pages)',
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'castle',
    },
    pages: ['Complete PDF Edition — 1,240 pages'],
    pdfUrl:
      '/assets/aistudio/The_Brothers_Karamazov__Fyodor_Dostoevsky___z-library.sk__1lib.sk__z-lib.sk__4a3cd22d.pdf',
    coverImageUrl: '/assets/covers/brothers_karamazov.jpg',
    pageCount: 1240,
  },
  {
    id: 'pdf-the-idiot',
    title: 'The Idiot',
    author: 'Fyodor Dostoevsky',
    editionNote: 'Complete Pevear & Volokhonsky PDF (904 pages)',
    cover: {
      leatherType: 'black-leather',
      motif: 'castle',
    },
    pages: ['Complete PDF Edition — 904 pages'],
    pdfUrl:
      '/assets/aistudio/The_Idiot__Fyodor_Dostoevsky___z-library.sk__1lib.sk__z-lib.sk__bb8ff755.pdf',
    coverImageUrl: '/assets/covers/the_idiot.jpg',
    pageCount: 904,
  },
  {
    id: 'pdf-edgar-allan-poe',
    title: 'The Complete Tales and Poems of Edgar Allan Poe',
    author: 'Edgar Allan Poe',
    editionNote: 'Complete Bonded Leather Edition PDF (1,473 pages)',
    cover: {
      leatherType: 'black-leather',
      motif: 'raven',
    },
    pages: ['Complete PDF Edition — 1,473 pages'],
    pdfUrl:
      '/assets/aistudio/The_Complete_Tales_and_Poems_of_Edgar_Allan_Poe__Bonded_Leather_Edition___Edgar_Allan_Poe__Poe__Edgar_Allan____z-library.sk__1lib.sk__z-lib.sk__328088a8.pdf',
    coverImageUrl: '/assets/covers/edgar_allan_poe.jpg',
    pageCount: 1473,
  },
  {
    id: 'pdf-ovid-metamorphoses',
    title: 'Metamorphoses',
    author: 'Ovid (A. D. Melville & E. J. Kenney)',
    editionNote: "Complete Oxford World's Classics PDF (1,644 pages)",
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'castle',
    },
    pages: ['Complete PDF Edition — 1,644 pages'],
    pdfUrl:
      '/assets/aistudio/Ovid_Metamorphoses__Ovid__A._D._Melville__E._J._Kenney___z-library.sk__1lib.sk__z-lib.sk__aa1828ad.pdf',
    coverImageUrl: '/assets/covers/ovid_metamorphoses.jpg',
    pageCount: 1644,
  },
  {
    id: 'crime-and-punishment',
    title: 'Crime and Punishment',
    author: 'Fyodor Dostoevsky',
    editionNote: "Velumiratio's Castle Black Leather Folio",
    cover: {
      leatherType: 'black-leather',
      motif: 'castle',
    },
    pages: [
      `On an exceptionally hot evening early in July a young man came out of the garret in which he lodged in S. Place and walked slowly, as though in hesitation, towards K. Bridge.\n\nHe had successfully avoided meeting his landlady on the staircase. His garret was under the roof of a high, five-storied house and was more like a cupboard than a room. The landlady who provided him with garret, dinners, and attendance, lived on the floor below, and every time he went out he was obliged to pass her kitchen, the door of which invariably stood open.`,
      `And each time he passed, the young man had a sick, frightened feeling, which made him scowl and feel ashamed. He was hopelessly in debt to his landlady, and was afraid of meeting her.\n\nThis was not because he was cowardly and abject, quite the contrary; but for some time past he had been in an overstrained irritable condition, verging on hypochondria. He had become so completely absorbed in himself, and isolated from his fellows that he dreaded meeting, not only his landlady, but anyone at all.`,
      `He was crushed by poverty, but the anxieties of his position had of late ceased to weigh upon him. He had given up attending to matters of practical importance; he had lost all desire to do so. Nothing that any landlady could do had a real terror for him.\n\nBut to be stopped on the stairs, to be forced to listen to her trivial, irrelevant grumbling, to pestering demands for payment, threats and complaints, and to rack his brains for excuses, to prevaricate, to lie—no, rather than that, he would creep down the stairs like a cat and slip out unseen.`,
    ],
  },
  {
    id: 'the-raven',
    title: 'The Raven',
    author: 'Edgar Allan Poe',
    editionNote: "Velumiratio's Castle Nocturne Edition",
    cover: {
      leatherType: 'black-leather',
      motif: 'raven',
    },
    pages: [
      `Once upon a midnight dreary, while I pondered, weak and weary,\nOver many a quaint and curious volume of forgotten lore—\nWhile I nodded, nearly napping, suddenly there came a tapping,\nAs of some one gently rapping, rapping at my chamber door.\n"'Tis some visitor," I muttered, "tapping at my chamber door—\nOnly this and nothing more."`,
      `Ah, distinctly I remember it was in the bleak December;\nAnd each separate dying ember wrought its ghost upon the floor.\nEagerly I wished the morrow;—vainly I had sought to borrow\nFrom my books surcease of sorrow—sorrow for the lost Lenore—\nFor the rare and radiant maiden whom the angels name Lenore—\nNameless here for evermore.`,
      `Open here I flung the shutter, when, with many a flirt and flutter,\nIn there stepped a stately Raven of the saintly days of yore;\nNot the least obeisance made he; not a minute stopped or stayed he;\nBut, with mien of lord or lady, perched above my chamber door—\nPerched upon a bust of Pallas just above my chamber door—\nPerched, and sat, and nothing more.`,
    ],
  },
  {
    id: 'notes-from-underground',
    title: 'Notes from Underground',
    author: 'Fyodor Dostoevsky',
    editionNote: "Velumiratio's Castle Oxblood Folio",
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'underground',
    },
    pages: [
      `I am a sick man... I am a spiteful man. I am an unattractive man. I believe my liver is diseased. However, I know nothing at all about my disease, and do not know for certain what ails me.\n\nI don't consult a doctor for it, and never have, though I have a respect for medicine and doctors. Besides, I am extremely superstitious, sufficiently so to respect medicine, anyway (I am well-educated enough not to be superstitious, but I am superstitious).`,
      `No, I refuse to consult a doctor from spite. That you probably will not understand. Well, I understand it, though. Of course, I can't explain who it is precisely that I am mortifying in this case by my spite.\n\nI am perfectly well aware that I cannot "pay out" the doctors by not consulting them; I know better than anyone that by all this I am only injuring myself and no one else. But still, if I don't consult a doctor it is from spite. My liver is bad, well—let it get worse!`,
    ],
  },
  {
    id: 'the-tell-tale-heart',
    title: 'The Tell-Tale Heart',
    author: 'Edgar Allan Poe',
    editionNote: "Velumiratio's Castle Woodbound Archive",
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'heart-eye',
    },
    pages: [
      `TRUE!—nervous—very, very dreadfully nervous I had been and am; but why will you say that I am mad? The disease had sharpened my senses—not destroyed—not dulled them.\n\nAbove all was the sense of hearing acute. I heard all things in the heaven and in the earth. I heard many things in hell. How, then, am I mad? Hearken! and observe how healthily—how calmly I can tell you the whole story.`,
      `It is impossible to say how first the idea entered my brain; but once conceived, it haunted me day and night. Object there was none. Passion there was none. I loved the old man. He had never wronged me. He had never given me insult. For his gold I had no desire.\n\nI think it was his eye! yes, it was this! He had the eye of a vulture—a pale blue eye, with a film over it. Whenever it fell upon me, my blood ran cold; and so by degrees—very gradually—I made up my mind to take the life of the old man, and thus rid myself of the eye forever.`,
    ],
  },
  {
    id: 'house-of-usher',
    title: 'The Fall of the House of Usher',
    author: 'Edgar Allan Poe',
    editionNote: "Velumiratio's Castle Gothic Archive",
    cover: {
      leatherType: 'black-leather',
      motif: 'castle',
    },
    pages: [
      `During the whole of a dull, dark, and soundless day in the autumn of the year, when the clouds hung oppressively low in the heavens, I had been passing alone, on horseback, through a singularly dreary tract of country; and at length found myself, as the shades of the evening drew on, within view of the melancholy House of Usher.`,
      `I know not how it was—but, with the first glimpse of the building, a sense of insufferable gloom pervaded my spirit. I looked upon the scene before me—upon the mere house, and the simple landscape features of the domain—upon the bleak walls—upon the vacant eye-like windows—upon a few rank sedges—and upon a few white trunks of decayed trees—with an utter depression of soul.`,
    ],
  },
  {
    id: 'frankenstein',
    title: 'Frankenstein',
    author: 'Mary Shelley',
    editionNote: "Velumiratio's Castle Leather Edition",
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'castle',
    },
    pages: [
      `You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings. I arrived here yesterday, and my first task is to assure my dear sister of my welfare and increasing confidence in the success of my undertaking.`,
      `I am already far north of London, and as I walk in the streets of Petersburgh, I feel a cold northern breeze play upon my cheeks, which braces my nerves and fills me with delight. Do you understand this feeling? This breeze, which has travelled from the regions towards which I am advancing, gives me a foretaste of those icy climes.`,
    ],
  },
  {
    id: 'dorian-gray',
    title: 'The Picture of Dorian Gray',
    author: 'Oscar Wilde',
    editionNote: "Velumiratio's Castle Velvet Folio",
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'castle',
    },
    pages: [
      `The studio was filled with the rich odour of roses, and when the light summer wind stirred amidst the trees of the garden, there came through the open door the heavy scent of the lilac, or the more delicate perfume of the pink-flowering thorn.`,
      `From the corner of the divan of Persian saddle-bags on which he was lying, smoking, as was his custom, innumerable cigarettes, Lord Henry Wotton could just catch the gleam of the honey-sweet and honey-coloured blossoms of a laburnum, whose tremulous branches seemed hardly able to bear the burden of a beauty so flamelike as theirs.`,
    ],
  },
  {
    id: 'dracula',
    title: 'Dracula',
    author: 'Bram Stoker',
    editionNote: "Velumiratio's Castle Crimson Folio",
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'raven',
    },
    pages: [
      `3 May. Bistritz.—Left Munich at 8:35 P.M., on 1st May, arriving at Vienna early next morning; should have arrived at 6:46, but train was an hour late. Buda-Pesth seems a wonderful place, from the glimpse which I got of it from the train and the little I could walk through the streets.`,
      `I feared to go very far from the station, as we had arrived late and would start as near the correct time as possible. The impression I had was that we were leaving the West and entering the East; the most western of splendid bridges over the Danube, which is here of noble width and depth, took us among the traditions of Turkish rule.`,
    ],
  },
  {
    id: 'pride-and-prejudice',
    title: 'Pride & Prejudice',
    author: 'Jane Austen',
    editionNote: "Velumiratio's Castle Classic PDF Folio (Placeholder)",
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'castle',
    },
    pages: [
      `It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.\n\nHowever little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.`,
      `“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”\n\nMr. Bennet replied that he had not.\n\n“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”\n\n[Placeholder Edition — Upload full PDF in Library anytime.]`,
    ],
  },
  {
    id: 'sherlock-holmes',
    title: 'Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    editionNote: "Velumiratio's Castle Detective Archive (Placeholder)",
    cover: {
      leatherType: 'black-leather',
      motif: 'heart-eye',
    },
    pages: [
      `To Sherlock Holmes she is always THE woman. I have seldom heard him mention her under any other name. In his eyes she eclipses and predominates the whole of her sex.\n\nIt was not that he felt any emotion akin to love for Irene Adler. All emotions, and that one particularly, were abhorrent to his cold, precise but admirably balanced mind.`,
      `He was, I take it, the most perfect reasoning and observing machine that the world has seen, but as a lover he would have placed himself in a false position. He never spoke of the softer passions, save with a gibe and a sneer.\n\n[Placeholder Edition — Upload full PDF in Library anytime.]`,
    ],
  },
  {
    id: 'latin-classics',
    title: 'Latin Classics Folio',
    author: 'Virgil, Seneca & Cicero',
    editionNote: "Illuminated Gold-Edged Sanctum Tome (Placeholder)",
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'castle',
    },
    pages: [
      `A — Arma virumque cano, Troiae qui primus ab oris\nItaliam, fato profugus, Laviniaque venit\nlitora, multum ille et terris iactatus et alto\nvi superum saevae memorem Iunonis ob iram.\n\n— Publius Vergilius Maro, Aeneis I`,
      `Non quia difficilia sunt non audemus, sed quia non audemus difficilia sunt.\n\nIt is not because things are difficult that we do not dare; it is because we do not dare that they are difficult.\n\n— Lucius Annaeus Seneca, Epistulae Morales\n\n[Illuminated Black Baccara Ink Placeholder — Replace with full Latin PDF.]`,
    ],
  },
  {
    id: 'breaking-the-habit-pdf',
    title: 'Breaking the Habit of Being Yourself',
    author: 'Dr. Joe Dispenza',
    editionNote: 'Public Library PDF Edition',
    cover: {
      leatherType: 'black-leather',
      motif: 'heart-eye',
    },
    pdfUrl: '/assets/aistudio/Breaking_the_Habit_of_Being_Yourself-Joe_Dispenza__8c937c9a.pdf',
    pages: [
      'Full PDF Edition — Breaking the Habit of Being Yourself by Dr. Joe Dispenza. Opens directly inside the Library Reader.',
    ],
  },
  {
    id: 'you-are-the-placebo-pdf',
    title: 'You Are the Placebo',
    author: 'Dr. Joe Dispenza',
    editionNote: 'Public Library PDF Edition',
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'heart-eye',
    },
    pdfUrl: '/assets/aistudio/You_Are_the_Placebo-_Dr.Joe_Dispenza_0a2c5bc4.pdf',
    pages: [
      'Full PDF Edition — You Are the Placebo by Dr. Joe Dispenza. Opens directly inside the Library Reader.',
    ],
  },
  {
    id: 'crime-and-punishment-pdf',
    title: 'Crime and Punishment (Full PDF)',
    author: 'Fyodor Dostoevsky',
    editionNote: 'Complete Constance Garnett Translation · PDF',
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'underground',
    },
    pdfUrl: '/assets/aistudio/Crime_and_Punishment__Fyodor_Dostoevsky__Constance_Garnett_etc.___z-library.sk__1lib.sk__z-lib.sk__40934387.pdf',
    pages: [
      'Complete PDF Edition — Crime and Punishment by Fyodor Dostoevsky.',
    ],
  },
  {
    id: 'brothers-karamazov-pdf',
    title: 'The Brothers Karamazov',
    author: 'Fyodor Dostoevsky',
    editionNote: 'Public Library PDF Edition',
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'castle',
    },
    pdfUrl: '/assets/aistudio/The_Brothers_Karamazov__Fyodor_Dostoevsky___z-library.sk__1lib.sk__z-lib.sk__4a3cd22d.pdf',
    pages: [
      'Complete PDF Edition — The Brothers Karamazov by Fyodor Dostoevsky.',
    ],
  },
  {
    id: 'the-idiot-pdf',
    title: 'The Idiot',
    author: 'Fyodor Dostoevsky',
    editionNote: 'Public Library PDF Edition',
    cover: {
      leatherType: 'black-leather',
      motif: 'underground',
    },
    pdfUrl: '/assets/aistudio/The_Idiot__Fyodor_Dostoevsky___z-library.sk__1lib.sk__z-lib.sk__bb8ff755.pdf',
    pages: [
      'Complete PDF Edition — The Idiot by Fyodor Dostoevsky.',
    ],
  },
  {
    id: 'ovid-metamorphoses-pdf',
    title: 'Metamorphoses',
    author: 'Ovid (tr. A. D. Melville)',
    editionNote: 'Classical Latin Epic · PDF Edition',
    cover: {
      leatherType: 'blood-red-leather',
      motif: 'castle',
    },
    pdfUrl: '/assets/aistudio/Ovid_Metamorphoses__Ovid__A._D._Melville__E._J._Kenney___z-library.sk__1lib.sk__z-lib.sk__aa1828ad.pdf',
    pages: [
      'Complete PDF Edition — Ovid: Metamorphoses, translated by A. D. Melville.',
    ],
  },
  {
    id: 'virgil-complete-works-pdf',
    title: 'Complete Works of Virgil (Illustrated)',
    author: 'Virgil',
    editionNote: 'Delphi Ancient Classics · PDF Edition',
    cover: {
      leatherType: 'dark-wood-leather',
      motif: 'castle',
    },
    pdfUrl: '/assets/aistudio/Delphi_Complete_Works_of_Virgil__Illustrated___Delphi_Ancient_Classics_Book_3___Virgil___z-library.sk__1lib.sk__z-lib.sk__70c1ff21.pdf',
    pages: [
      'Complete Illustrated PDF Edition — Delphi Complete Works of Virgil.',
    ],
  },
  {
    id: 'poe-complete-tales-pdf',
    title: 'Complete Tales & Poems of Edgar Allan Poe',
    author: 'Edgar Allan Poe',
    editionNote: 'Bonded Leather Edition · Full PDF',
    cover: {
      leatherType: 'black-leather',
      motif: 'raven',
    },
    pdfUrl: '/assets/aistudio/The_Complete_Tales_and_Poems_of_Edgar_Allan_Poe__Bonded_Leather_Edition___Edgar_Allan_Poe__Poe__Edgar_Allan____z-library.sk__1lib.sk__z-lib.sk__328088a8.pdf',
    pages: [
      'Complete PDF Edition — The Complete Tales and Poems of Edgar Allan Poe.',
    ],
  },
];

export const DAILY_QUOTES = [
  {
    quote: '“The darker the night, the brighter the stars; the deeper the grief, the closer is God.”',
    author: 'Fyodor Dostoevsky',
  },
  {
    quote: '“All that we see or seem is but a dream within a dream.”',
    author: 'Edgar Allan Poe',
  },
  {
    quote: '“Beauty will save the world — especially when shaped by imperfect human hands.”',
    author: 'Fyodor Dostoevsky (Velumiratio Edition)',
  },
  {
    quote: '“To write with permanence is to lend weight to fleeting thought.”',
    author: "Velumiratio's Castle Atelier",
  },
];

export const TTD_PER_USD = 6.8;

export const EMPTY_ADMIN_PAYMENT_LINKS = {
  wipay: '',
  paywise: '',
  wam: '',
  fygaro: '',
  bankDetails: '',
  paypal: '',
  wise: '',
  payoneer: '',
  handypay: '',
  buyMeACoffee: '',
  kofi: '',
  patreon: '',
  whatsapp: '',
};

export const DEFAULT_PAYMENT_PROFILES = {
  wavelord: { ...EMPTY_ADMIN_PAYMENT_LINKS },
  avinash: { ...EMPTY_ADMIN_PAYMENT_LINKS },
};

