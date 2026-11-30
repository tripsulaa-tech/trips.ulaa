// Yaaru Avan: word pairs and dares.
// Tourists get one word of a pair, Strangers get the other. Which side is
// which is decided at random every round (see yaaruAvanEngine.ts), so the
// "first word" is never a giveaway. Every word appears in exactly one pair.

export type Level = 'easy' | 'medium' | 'hard';
export type Category = 'places' | 'food' | 'gear' | 'activities' | 'vibes';

export interface WordPair {
  id: string;
  category: Category;
  level: Level;
  a: string;
  b: string;
}

export const LEVELS: Array<{ id: Level; label: string; hint: string }> = [
  { id: 'easy', label: 'Easy', hint: 'Words are quite different' },
  { id: 'medium', label: 'Medium', hint: 'Clearly related' },
  { id: 'hard', label: 'Hard', hint: 'Nearly identical' },
];

export const CATEGORY_LABEL: Record<Category, string> = {
  places: 'Places',
  food: 'Food',
  gear: 'Stay & gear',
  activities: 'Activities',
  vibes: 'Local vibes',
};

type Raw = Record<Category, Record<Level, Array<[string, string]>>>;

const RAW: Raw = {
  places: {
    easy: [
      ['Beach', 'Mountain'], ['Dunes', 'Rainforest'], ['Waterfall', 'Cave'], ['Island', 'Valley'],
      ['Monument', 'Lighthouse'], ['Palace', 'Glacier'], ['Village', 'Skyline'], ['Canyon', 'Lagoon'],
    ],
    medium: [
      ['Goa', 'Gokarna'], ['Coorg', 'Wayanad'], ['Munnar', 'Ooty'], ['Manali', 'Shimla'],
      ['Jaipur', 'Udaipur'], ['Hampi', 'Badami'], ['Pondicherry', 'Varkala'], ['Rishikesh', 'Haridwar'],
      ['Leh', 'Spiti'], ['Kodaikanal', 'Yercaud'], ['Alleppey', 'Kumarakom'], ['Darjeeling', 'Gangtok'],
      ['Jaisalmer', 'Bikaner'], ['Andaman', 'Lakshadweep'],
      ['Chennai', 'Coimbatore'], ['Madurai', 'Trichy'], ['Ooty', 'Kodaikanal'], ['Pondicherry', 'Goa'],
    ],
    hard: [
      ['Viewpoint', 'Lookout tower'], ['Fortress', 'Citadel'], ['Lake', 'Reservoir'], ['Dam', 'Barrage'],
      ['Old Goa', 'Fort Kochi'], ['Tea garden', 'Spice garden'], ['Bazaar', 'Flea market'], ['Monastery', 'Ashram'],
      ['Ridge', 'Summit'], ['Rann of Kutch', 'Salt flats'],
      ['Marina', 'Elliot\'s Beach'], ['T Nagar', 'Anna Nagar'],
    ],
  },
  food: {
    easy: [
      ['Dosa', 'Pizza'], ['Buttermilk', 'Cola'], ['Biryani', 'Salad'], ['Momos', 'Burger'],
      ['Ice cream', 'Soup'], ['Samosa', 'Sandwich'], ['Maggi', 'Pasta'], ['Idli', 'Pancake'],
    ],
    medium: [
      ['Masala chai', 'Filter coffee'], ['Vada pav', 'Pav bhaji'], ['Parotta', 'Chapati'], ['Appam', 'Puttu'],
      ['Pani puri', 'Bhel puri'], ['Kulfi', 'Gelato'], ['Jalebi', 'Gulab jamun'], ['Thali', 'Buffet'],
      ['Fish curry', 'Prawn fry'], ['Chole bhature', 'Aloo paratha'], ['Tandoori chicken', 'Butter chicken'],
      ['Corn on the cob', 'Roasted peanuts'], ['Bonda', 'Bajji'], ['Payasam', 'Halwa'],
      ['Chai', 'Filter Coffee'], ['Sambar', 'Dal'], ['Rasam', 'Soup'], ['Biryani', 'Pulao'],
      ['Fried Rice', 'Noodles'], ['Jigarthanda', 'Falooda'], ['Ice Cream', 'Kulfi'], ['Cake', 'Brownie'],
      ['Donut', 'Muffin'], ['Coconut Milk', 'Milk'], ['Pickle', 'Chutney'], ['Canteen', 'Food Court'],
      ['Swiggy', 'Zomato'],
    ],
    hard: [
      ['Mango lassi', 'Mango shake'], ['Sweet lime soda', 'Lemon soda'], ['Rasgulla', 'Rasmalai'],
      ['Idiyappam', 'Noolputtu'], ['Egg roll', 'Kathi roll'], ['Banana chips', 'Jackfruit chips'],
      ['Poha', 'Upma'], ['Mysore pak', 'Besan ladoo'], ['Tender coconut', 'Sugarcane juice'], ['Dhokla', 'Khandvi'],
      ['Tea', 'Green Tea'], ['Naan', 'Kulcha'], ['Mixture', 'Murukku'], ['Pani Puri', 'Masala Puri'],
      ['Lemon Rice', 'Tamarind Rice'], ['Curd', 'Buttermilk'], ['Payasam', 'Kheer'], ['Saravana Bhavan', 'A2B'],
    ],
  },
  gear: {
    easy: [
      ['Tent', 'Hotel'], ['Backpack', 'Suitcase'], ['Sleeping bag', 'Bed'], ['Flashlight', 'Candle'],
      ['Sunscreen', 'Umbrella'], ['Hammock', 'Sofa'], ['Boots', 'Sandals'], ['Raincoat', 'Sweater'],
    ],
    medium: [
      ['Homestay', 'Resort'], ['Trolley bag', 'Duffel bag'], ['Power bank', 'Charger'], ['Houseboat', 'Cottage'],
      ['Treehouse', 'Cabin'], ['Hostel', 'Guesthouse'], ['Dorm', 'Villa'], ['Selfie stick', 'Tripod'],
      ['Water bottle', 'Thermos'], ['Sunglasses', 'Cap'], ['Windcheater', 'Poncho'], ['Binoculars', 'Camera'],
      ['Compass', 'Paper map'], ['Travel pillow', 'Eye mask'],
      ['Hostel', 'PG'], ['Google Maps', 'GPS'], ['Screenshot', 'Screen Recording'], ['Alarm', 'Reminder'],
    ],
    hard: [
      ['Campfire', 'Bonfire'], ['Headlamp', 'Torch'], ['Hoodie', 'Jacket'], ['Sling bag', 'Tote bag'],
      ['Earbuds', 'Headphones'], ['Lantern', 'Lamp'], ['Pocket knife', 'Multitool'], ['Beanie', 'Balaclava'],
      ['Thermal wear', 'Fleece'], ['Alpenstock', 'Walking cane'],
      ['Roommate', 'Flatmate'], ['AirPods', 'Earbuds'], ['Password', 'PIN'],
    ],
  },
  activities: {
    easy: [
      ['Swimming', 'Hiking'], ['Trekking', 'Shopping'], ['Surfing', 'Skiing'], ['Cycling', 'Rowing'],
      ['Kayaking', 'Golfing'], ['Photography', 'Painting'], ['Dancing', 'Reading'], ['Fishing', 'Napping'],
    ],
    medium: [
      ['Rafting', 'Canoeing'], ['Paragliding', 'Skydiving'], ['Scuba diving', 'Snorkelling'],
      ['Stargazing', 'Bird watching'], ['Zipline', 'Flying fox'], ['Jeep ride', 'Boat ride'],
      ['Pottery class', 'Cooking class'], ['Yoga', 'Meditation'], ['Road trip', 'Flight'],
      ['Cafe hopping', 'Pub crawl'], ['Moonlit walk', 'Heritage walk'], ['Volleyball', 'Cricket'],
      ['Horse riding', 'Camel riding'], ['Singalong', 'Movie night'],
      ['Jallikattu', 'Rekla'], ['Silambam', 'Karate'],
    ],
    hard: [
      ['Sunrise trek', 'Sunset trek'], ['Bungee jump', 'Rope swing'], ['Rock climbing', 'Rappelling'],
      ['Jungle safari', 'Desert safari'], ['Karaoke', 'Antakshari'], ['Sightseeing', 'City tour'],
      ['Sketching', 'Doodling'], ['Journaling', 'Scrapbooking'], ['Cliff jumping', 'Springboard'],
      ['Wild camping', 'Glamping'],
      ['Bharatanatyam', 'Kuchipudi'],
    ],
  },
  vibes: {
    easy: [
      ['Monsoon', 'Winter'], ['Dawn', 'Midnight'], ['Festival', 'Library'], ['Rain', 'Heatwave'],
      ['Crowd', 'Solitude'], ['Moonlight', 'Thunder'], ['Traffic', 'Birdsong'], ['Snowfall', 'Sandstorm'],
    ],
    medium: [
      ['Sleeper bus', 'Steam engine'], ['Ferry', 'Cable car'], ['Local train', 'Metro'], ['Dhaba', 'Bistro'],
      ['Roadside stall', 'Street cart'], ['Folk dance', 'Puppet show'], ['Temple bells', 'Church bells'],
      ['Kolam', 'Rangoli'], ['Bangles', 'Anklets'], ['Henna', 'Tattoo'], ['Handloom', 'Handicraft'],
      ['Sarees', 'Dupattas'], ['Dumb charades', 'Truth or dare'], ['Window seat', 'Aisle seat'],
      ['Auto', 'Taxi'], ['MTC Bus', 'Share Auto'], ['Pongal', 'Deepavali'], ['Temple', 'Church'],
      ['Tamil', 'Telugu'], ['Malayalam', 'Kannada'], ['Ex', 'Old Crush'], ['Boyfriend', 'Husband'],
      ['Girlfriend', 'Wife'], ['Love', 'Attraction'], ['Breakup', 'Rejection'], ['Date', 'Hangout'],
      ['Secret', 'Rumour'], ['Stalking', 'Observing'], ['Marriage', 'Engagement'], ['Mass Bunk', 'Strike'],
      ['Proxy', 'Attendance'], ['Viva', 'Interview'], ['Assignment', 'Record'], ['Internal', 'Semester Exam'],
      ['HOD', 'Principal'], ['Internship', 'Placement'], ['Salary', 'Stipend'], ['Meeting', 'Conference'],
      ['Graduation', 'Farewell'], ['WhatsApp', 'Telegram'], ['Instagram', 'Snapchat'], ['Uber', 'Ola'],
      ['Mosquito', 'Fly'], ['Snake', 'Eel'], ['Moon', 'Planet'], ['Mirror', 'Glass'],
    ],
    hard: [
      ['Auto rickshaw', 'Tuk tuk'], ['Bargaining', 'Haggling'], ['Gossip', 'Banter'], ['Photo dump', 'Reels binge'],
      ['Hill breeze', 'Sea breeze'], ['Golden hour', 'Blue hour'], ['Homesick', 'Wanderlust'],
      ['Nostalgia', 'Deja vu'], ['Giggles', 'Laughter'], ['Sunny day', 'Clear sky'],
      ['TASMAC', 'Bar'], ['Karthigai', 'Deepavali'], ['Thiruvizha', 'Temple Festival'], ['Crush', 'Situationship'],
      ['Flirting', 'Teasing'], ['Jealousy', 'Possessiveness'], ['Ghosting', 'Ignoring'], ['Best Friend', 'Close Friend'],
      ['Proposal', 'Confession'], ['Talking Stage', 'Situationship'], ['Toxic', 'Manipulative'], ['Hug', 'Cuddle'],
      ['Argument', 'Fight'], ['Compliment', 'Flattery'], ['Lecturer', 'Professor'], ['Backbench', 'Last Bench'],
      ['Deadline', 'Submission'], ['Presentation', 'Seminar'], ['Revaluation', 'Retotaling'], ['Night Study', 'All-nighter'],
      ['Group Project', 'Team Assignment'], ['Reel', 'Short'], ['Meme', 'Troll'], ['Nap', 'Sleep'],
      ['Lizard', 'Gecko'], ['Rain', 'Drizzle'], ['Thunder', 'Lightning'], ['Dream', 'Nightmare'],
    ],
  },
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const WORD_PAIRS: WordPair[] = (Object.keys(RAW) as Category[]).flatMap(category =>
  (Object.keys(RAW[category]) as Level[]).flatMap(level =>
    RAW[category][level].map(([a, b]) => ({ id: `${slug(a)}_${slug(b)}`, category, level, a, b })),
  ),
);

// ── Trip dares for the losing side (optional) ──
export const DARES: string[] = [
  'Plan the next stop of the trip.',
  'Pick the playlist for the ride.',
  'Order the chai for the whole group.',
  'Do your best tour-guide voice for 20 seconds.',
  'Tell a travel story where one detail is a lie. Group guesses it.',
  'Give everyone a compliment about how they travel.',
  'Sing the chorus of any road trip song.',
  'Carry the first-aid bag on the next trek.',
  'Take the middle seat on the next ride.',
  'Be the group photographer for the next hour.',
  'Say the next three sentences in a different accent.',
  'Plan a surprise snack for the group.',
  'Teach everyone one word in your mother tongue.',
  'Describe your dream trip in exactly ten words.',
];

// ── Editable content (Admin -> Games -> Yaaru Avan) ──
// The engine and the online room read WORD_PAIRS / DARES directly,
// so saved edits are applied by replacing the contents of those arrays in place
// (applyYaaruAvanContent). The built-in lists are captured first so the admin can
// reset to them.

export interface YaaruAvanPairInput { category: Category; level: Level; a: string; b: string }
export interface YaaruAvanContent {
  pairs: YaaruAvanPairInput[];
  dares: string[];
}

export const YAARU_AVAN_CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];
export const YAARU_AVAN_LEVELS = LEVELS.map(l => l.id);

export const YAARU_AVAN_DEFAULTS: YaaruAvanContent = {
  pairs: WORD_PAIRS.map(({ category, level, a, b }) => ({ category, level, a, b })),
  dares: [...DARES],
};

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function sanitizeYaaruAvanContent(raw: unknown): YaaruAvanContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { pairs?: unknown; dares?: unknown };

  let pairs: YaaruAvanPairInput[] = Array.isArray(r.pairs)
    ? r.pairs.flatMap((p): YaaruAvanPairInput[] => {
      const o = (p ?? {}) as Record<string, unknown>;
      const a = clean(o.a, 40);
      const b = clean(o.b, 40);
      const category = o.category as Category;
      const level = o.level as Level;
      if (!a || !b || a.toLowerCase() === b.toLowerCase() || !YAARU_AVAN_CATEGORIES.includes(category) || !YAARU_AVAN_LEVELS.includes(level)) return [];
      return [{ category, level, a, b }];
    })
    : [];
  // A round is dealt per level, so every level must keep some pairs.
  for (const level of YAARU_AVAN_LEVELS) {
    if (!pairs.some(p => p.level === level)) pairs = [...pairs, ...YAARU_AVAN_DEFAULTS.pairs.filter(p => p.level === level)];
  }

  const dares = Array.isArray(r.dares) ? r.dares.map(d => clean(d, 200)).filter(Boolean) : [];

  return {
    pairs,
    dares: dares.length ? dares : YAARU_AVAN_DEFAULTS.dares,
  };
}

export function applyYaaruAvanContent(c: YaaruAvanContent) {
  WORD_PAIRS.splice(0, WORD_PAIRS.length, ...c.pairs.map(p => ({ ...p, id: `${slug(p.a)}_${slug(p.b)}` })));
  DARES.splice(0, DARES.length, ...c.dares);
}
