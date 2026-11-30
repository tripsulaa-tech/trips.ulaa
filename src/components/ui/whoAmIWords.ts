// Word decks for "Who am I?" (forehead mode). One list per deck, plus a virtual
// "Mixed" deck that draws from all of them. The built-in lists below are what
// ships with the app; the admin can replace any deck in Admin -> Games -> Who am I?
// (see sanitizeWhoAmIContent). A deck the admin has emptied or broken simply falls
// back to its built-in list, so a game never starts with nothing to show.

export type WhoAmIDeckId = 'cinema' | 'famous' | 'animals' | 'places-food' | 'trip-life';
export type WhoAmIDeckChoice = WhoAmIDeckId | 'mixed';

export const WHO_AM_I_DECK_IDS: WhoAmIDeckId[] = ['cinema', 'famous', 'animals', 'places-food', 'trip-life'];

export const WHO_AM_I_DECK_LABEL: Record<WhoAmIDeckChoice, string> = {
  mixed: 'Mixed',
  cinema: 'Tamil Cinema',
  famous: 'Famous People',
  animals: 'Animals',
  'places-food': 'Places & Food',
  'trip-life': 'Trip Life',
};

export const WHO_AM_I_MAX_WORD = 40;
export const WHO_AM_I_MAX_WORDS = 300;
/** A deck needs at least this many words to be used; fewer and the built-in list is used instead. */
export const WHO_AM_I_MIN_WORDS = 8;

export type WhoAmIContent = Record<WhoAmIDeckId, string[]>;

export const WHO_AM_I_DEFAULTS: WhoAmIContent = {
  cinema: [
    'Rajinikanth', 'Kamal Haasan', 'Vijay', 'Ajith Kumar', 'Suriya', 'Dhanush', 'Vikram', 'Vijay Sethupathi',
    'Nayanthara', 'Trisha', 'Samantha', 'Sivakarthikeyan', 'Vadivelu', 'Santhanam', 'Yogi Babu', 'Goundamani',
    'A. R. Rahman', 'Anirudh', 'Ilaiyaraaja', 'Mani Ratnam', 'Shankar', 'Lokesh Kanagaraj', 'Atlee',
    'Enthiran', 'Baasha', 'Padayappa', 'Vikram Vedha', 'Kaithi', 'Master', 'Leo', 'Jailer', 'Ghilli',
    'Mankatha', 'Asuran', 'Thuppakki', 'Anniyan', 'Nanban', 'Remo', 'Kaala', 'Soorarai Pottru',
  ],
  famous: [
    'Sachin Tendulkar', 'MS Dhoni', 'Virat Kohli', 'Rohit Sharma', 'PV Sindhu', 'Neeraj Chopra',
    'Viswanathan Anand', 'Mahatma Gandhi', 'APJ Abdul Kalam', 'Swami Vivekananda', 'Rabindranath Tagore',
    'Shah Rukh Khan', 'Amitabh Bachchan', 'Priyanka Chopra', 'Deepika Padukone', 'Lata Mangeshkar',
    'Sundar Pichai', 'Narayana Murthy', 'Ratan Tata', 'Mother Teresa', 'Sunita Williams', 'Albert Einstein',
    'Leonardo da Vinci', 'Taylor Swift', 'Lionel Messi', 'Cristiano Ronaldo', 'Elon Musk', 'Michael Jackson',
    'Charlie Chaplin', 'Mr Bean', 'Shakespeare', 'Mickey Mouse', 'Spider-Man', 'Doraemon', 'Chhota Bheem',
    'Harry Potter', 'Santa Claus', 'Chandrayaan',
  ],
  animals: [
    'Elephant', 'Tiger', 'Lion', 'Monkey', 'Peacock', 'Cobra', 'Crocodile', 'Giraffe', 'Penguin', 'Kangaroo',
    'Dolphin', 'Whale', 'Octopus', 'Panda', 'Zebra', 'Camel', 'Owl', 'Parrot', 'Crow', 'Hen',
    'Cow', 'Buffalo', 'Goat', 'Dog', 'Cat', 'Squirrel', 'Bat', 'Frog', 'Snail', 'Butterfly',
    'Bee', 'Mosquito', 'Tortoise', 'Leopard', 'Bear', 'Rhinoceros', 'Hippo', 'Gorilla', 'Flamingo', 'Eagle',
  ],
  'places-food': [
    'Marina Beach', 'Ooty', 'Kodaikanal', 'Munnar', 'Rameswaram', 'Kanyakumari', 'Madurai Meenakshi Temple',
    'Mahabalipuram', 'Hampi', 'Goa', 'Taj Mahal', 'Eiffel Tower', 'Burj Khalifa', 'Great Wall of China',
    'Niagara Falls', 'Maldives', 'Bali', 'Himalayas', 'Thar Desert', 'Western Ghats',
    'Biryani', 'Idli', 'Dosa', 'Pongal', 'Filter Coffee', 'Parotta', 'Sambar', 'Rasam', 'Payasam',
    'Jalebi', 'Gulab Jamun', 'Pani Puri', 'Samosa', 'Pizza', 'Burger', 'Ice Cream', 'Chocolate', 'Mango',
    'Tender Coconut', 'Kothu Parotta',
  ],
  'trip-life': [
    'Tent', 'Campfire', 'Sleeping Bag', 'Backpack', 'Trekking Pole', 'Headlamp', 'Power Bank', 'Water Bottle',
    'Trip Leader', 'Bus Driver', 'Window Seat', 'Last Bench', 'Antakshari', 'Dumb Charades', 'Selfie Stick',
    'Group Photo', 'Sunrise Point', 'Sunset', 'Waterfall', 'River Crossing', 'Hairpin Bend', 'Tea Stall',
    'Roadside Dhaba', 'Maggi', 'Chai', 'Snacks Packet', 'Motion Sickness', 'Late Joiner', 'Lost Phone Charger',
    'Fog', 'Rain Jacket', 'Leech', 'Jeep Safari', 'Bonfire Dance', 'Dorm Room', 'Check-in Time',
    'Boarding Point', 'Itinerary', 'Early Morning Wake-up', 'Everyone Is Hungry',
  ],
};

function cleanWord(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const noControl = [...raw].filter(ch => {
    const c = ch.charCodeAt(0);
    return c > 31 && c !== 127;
  }).join('');
  return noControl.replace(/\s+/g, ' ').trim().slice(0, WHO_AM_I_MAX_WORD);
}

/** Cleans a list: trims, drops blanks and repeats (ignoring case), caps the length. */
export function cleanWordList(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const w = cleanWord(item);
    const k = w.toLowerCase();
    if (!w || seen.has(k)) continue;
    seen.add(k);
    out.push(w);
    if (out.length >= WHO_AM_I_MAX_WORDS) break;
  }
  return out;
}

/** Turns whatever was saved into a full set of decks, or null when it is unusable. */
export function sanitizeWhoAmIContent(raw: unknown): WhoAmIContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Partial<Record<WhoAmIDeckId, unknown>>;
  let usedSaved = false;
  const out = {} as WhoAmIContent;
  for (const id of WHO_AM_I_DECK_IDS) {
    const list = cleanWordList(src[id]);
    if (list.length >= WHO_AM_I_MIN_WORDS) { out[id] = list; usedSaved = true; }
    else out[id] = WHO_AM_I_DEFAULTS[id];
  }
  return usedSaved ? out : null;
}

/** The words for one deck; "Mixed" is every deck together (no repeats). */
export function wordsForDeck(content: WhoAmIContent, deck: WhoAmIDeckChoice): string[] {
  if (deck !== 'mixed') return content[deck];
  return cleanWordList(WHO_AM_I_DECK_IDS.flatMap(id => content[id]));
}
