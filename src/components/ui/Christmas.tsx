import { withBasicPricing } from '../../utils/tripOptions';
import { getActivePrice } from '../../utils/utils-index';
import type { UpcomingTrip } from '../../types/types-index';
import { useChristmas } from '../../hooks/useChristmas';
import { HEADER_LOGO_SRC } from '../../constants/site';

/* Decorations follow the admin's Christmas setting (see hooks/useChristmas). */
const CSS = `
@keyframes xmas-track { to { stroke-dashoffset: 48 } }
@keyframes xmas-flag { 0%,100% { transform: skewY(-2deg) } 50% { transform: skewY(2deg) } }
@keyframes xmas-bob { 0%,50%,100% { transform: translateY(0) } 25%,75% { transform: translateY(-1.2px) } }
@keyframes xmas-hip { 0% { transform: rotate(-19deg) } 65% { transform: rotate(19deg) } 82% { transform: rotate(2deg) } 100% { transform: rotate(-19deg) } }
@keyframes xmas-knee { 0%,62%,100% { transform: rotate(0deg) } 80% { transform: rotate(52deg) } }
@keyframes xmas-wave { 0%,100% { transform: rotate(-12deg) } 50% { transform: rotate(18deg) } }
@keyframes xmas-twinkle { 0%,100% { opacity: 1 } 50% { opacity: .3 } }
.xmas-ride { position: absolute; bottom: 0; left: 0; right: 0; display: flex; justify-content: center }
.xmas-track { animation: xmas-track 1.6s linear infinite }
.xmas-bob { animation: xmas-bob 1.6s ease-in-out infinite }
.xmas-hip { animation: xmas-hip 1.6s linear infinite }
.xmas-knee { animation: xmas-knee 1.6s ease-in-out infinite }
.xmas-flag { transform-box: fill-box; transform-origin: 100% 50%; animation: xmas-flag 1.8s ease-in-out infinite }
.xmas-wave { transform-box: fill-box; transform-origin: 90% 90%; animation: xmas-wave .8s ease-in-out infinite }
.xmas-bulb { animation: xmas-twinkle 1.6s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .xmas-track, .xmas-bob, .xmas-hip, .xmas-knee, .xmas-wave, .xmas-bulb, .xmas-flag { animation: none } }
`;

// Tapered legs: a muscled upper part, a slim lower part and a split hoof. Hind legs have the backward hock.
function Leg({ x, delay, coat, hind }: { x: number; delay: number; coat: string; hind?: boolean }) {
  const kx = hind ? -4 : 1;
  return (
    <g transform={`translate(${x} 53)`}>
      <g className="xmas-hip" style={{ animationDelay: `${delay}s` }}>
        <path d={hind ? 'M-6-3Q8-6 7 3L-1 15-6 14Q-3 8-6-3z' : 'M-4-3Q6-4 4 4L3 16-1 16-3 6z'} fill={coat} />
        <g transform={`translate(${kx} 15)`}>
          <g className="xmas-knee" style={{ animationDelay: `${delay}s` }}>
            <path d={hind ? 'M-3-1L2-1 4 14 1 15z' : 'M-2-1L2-1 1.6 14-1.4 14z'} fill={coat} />
            <path d={hind ? 'M1 13h4l3 4H1z' : 'M-2 13h4l3 4h-7z'} fill="#1c120c" />
          </g>
        </g>
      </g>
    </g>
  );
}

// Each of the four has its own coat, size, step timing and outfit.
const HERD = [
  { coat: '#8d5f3b', far: '#553723', size: 0.93, lag: -0.3, gear: 'scarf' },
  { coat: '#6d4831', far: '#3f291b', size: 1.04, lag: -1.1, gear: 'blanket' },
  { coat: '#a87c54', far: '#6e5036', size: 0.87, lag: -0.7, gear: 'bells' },
  { coat: '#805333', far: '#4c301d', size: 1, lag: 0, gear: 'lead' },
];

function Reindeer({ x, coat, far, size, lag, gear }: (typeof HERD)[number] & { x: number }) {
  return (
    // Scaled around the hooves, so big and small ones all stand on the same ground.
    <g transform={`translate(${x} 99) scale(${size}) translate(0 -85)`}>
      <ellipse cx="32" cy="85" rx="30" ry="3" fill="#8fa6c4" opacity=".35" />
      <g className="xmas-bob" style={{ animationDelay: `${lag}s` }}>
        <Leg x={19} delay={lag - 0.8} coat={far} hind />
        <Leg x={48} delay={lag - 0.4} coat={far} />
        {/* far antler */}
        <path d="M63 12C54 2 52-8 58-17M55-3l-8-4M55-10l-6-8" stroke="#8c7152" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M10 40q-7 1-8 9 6 1 10-4z" fill="#efe6d8" />
        {/* body, neck and head in one outline */}
        <path d="M9 43C13 35 25 36 36 37S50 35 55 27L63 13Q68 7 74 10L87 19Q91 22 88 26Q84 29 78 26L71 25Q68 32 66 40Q63 57 52 60Q40 59 31 58Q22 63 14 59Q6 53 9 43z" fill={coat} />
        {/* light along the back, shade under the belly */}
        <path d="M11 42C16 36 26 39 37 39S50 37 55 29" stroke="#fff" strokeWidth="2.5" opacity=".2" fill="none" strokeLinecap="round" />
        <path d="M14 57Q24 62 31 56Q42 58 55 55Q50 62 38 59Q24 65 14 57z" fill="#000" opacity=".22" />
        <path d="M11 41q-6 7-1 15 6-7 6-13z" fill="#f1e9dd" />
        <path d="M56 29Q69 26 70 26Q66 38 66 45Q62 57 56 57Q62 42 56 29z" fill="#e9dcc8" />
        {gear === 'blanket' && <path d="M23 38q11 1 22 0l-2 17q-10 4-19 0z" fill="#1f5c3d" stroke="#e9b949" strokeWidth="1.8" />}
        <path d="M63 13q-9-7-13-3 3 8 12 8z" fill={far} />
        <path d="M80 18Q89 20 89 24Q86 28 78 26z" fill="#e8dccb" />
        <path d="M73 17q3-2 5 0-2 3-5 0z" fill="#160d08" />
        <circle cx="76.2" cy="16.6" r=".6" fill="#fff" />
        {gear === 'lead' && <circle className="xmas-bulb" cx="88" cy="22" r="7" fill="#ff3b30" opacity=".35" />}
        <ellipse cx="88" cy="22.3" rx="2.8" ry="2.4" fill={gear === 'lead' ? '#e0201c' : '#24160e'} />
        {/* near antler */}
        <path d="M66 11C62-2 66-13 78-18M64-1l9-6 1-6M69-12l-3-8M67 9l12-3 4-5" stroke="#b99a72" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M58 25q5 10 12 10" stroke={gear === 'scarf' ? '#2b6cb0' : '#a3141b'} strokeWidth="4" fill="none" />
        {gear === 'scarf' ? <path d="M66 33l-3 14" stroke="#2b6cb0" strokeWidth="4" strokeLinecap="round" /> : <circle cx="66" cy="37" r="2.8" fill="#f2c14e" />}
        {gear === 'bells' && <><circle cx="61" cy="32" r="2.4" fill="#f2c14e" /><circle cx="70" cy="37" r="2.4" fill="#f2c14e" /></>}
        <Leg x={15} delay={lag} coat={coat} hind />
        <Leg x={55} delay={lag - 1.2} coat={coat} />
      </g>
    </g>
  );
}

/** Santa and his reindeer walking through the snow. It fills its parent, so the parent sets the width. */
export function SantaSleigh() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative h-[68px] overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_3%,#000_97%,transparent)]">
      <style>{CSS}</style>
      <svg className="absolute inset-x-0 bottom-0 h-4 w-full" viewBox="0 0 400 16" preserveAspectRatio="none">
        <path d="M0 16V8Q50 1 100 7T200 6T300 8T400 5V16z" fill="#e3ecf7" />
      </svg>
      <div className="xmas-ride">
        <svg className="h-auto w-full max-w-[340px]" viewBox="-112 -18 612 120">
          <defs>
            <linearGradient id="xmas-fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b9804d" /><stop offset="1" stopColor="#7a4a28" /></linearGradient>
            <linearGradient id="xmas-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ef3e36" /><stop offset="1" stopColor="#8f0f14" /></linearGradient>
          </defs>
          <path d="M108 62Q150 84 180 68T268 66T356 66T446 62" fill="none" stroke="#7c1d1d" strokeWidth="2" />
          <g className="xmas-bob">
            <circle cx="50" cy="45" r="19" fill="#3f7d3a" />
            <path d="M39 30l10 5 9-8-2 11z" fill="#2c5c29" />
            <rect x="30" y="44" width="16" height="16" rx="2" fill="#2b6cb0" />
            <path d="M38 44v16M30 51h16" stroke="#f2c14e" strokeWidth="2.5" />
            <path d="M66 66q-4-31 17-32t21 32z" fill="url(#xmas-red)" />
            <path d="M85 38v28" stroke="#fff" strokeWidth="4" />
            <circle cx="86" cy="24" r="11" fill="#f6c9a3" />
            <path d="M74 27q2 25 14 22t12-23q-5 9-13 4-7 6-13-3z" fill="#fff" stroke="#dbe4ee" />
            <circle cx="90" cy="26" r="3" fill="#eda183" />
            <path d="M83 21q2-2 4 0M93 21q2-2 4 0" stroke="#2b1a10" strokeWidth="1.5" fill="none" />
            <path d="M75 18q6-24 30-10l-8 3 1 6z" fill="url(#xmas-red)" />
            <rect x="73" y="13" width="27" height="7" rx="3.5" fill="#fff" stroke="#dbe4ee" />
            <circle cx="106" cy="9" r="5" fill="#fff" stroke="#dbe4ee" />
            <g className="xmas-wave">
              <path d="M76 45L60 26" stroke="#d62828" strokeWidth="9" strokeLinecap="round" />
              <circle cx="58" cy="23" r="5.5" fill="#1f5b33" />
            </g>
            <path d="M24 46q-10 40 34 42h38q22 0 22-38-10-4-14 6-5 12-32 8-24-3-27-18z" fill="url(#xmas-red)" />
            <path d="M28 48q5 17 27 19 30 4 35-10M40 76q14 9 36 0" fill="none" stroke="#f2c14e" strokeWidth="3" strokeLinecap="round" />
            <path d="M20 98h92q22-2 15-20M42 87v11M92 87v11" fill="none" stroke="#d9a62e" strokeWidth="4" strokeLinecap="round" />
          </g>
          {HERD.map((deer, i) => <Reindeer key={deer.gear} x={138 + i * 88} {...deer} />)}
          {/* The cloth Santa tows, carrying the Ulaa logo. */}
          <path d="M22 66L-8 30M22 72L-8 80" stroke="#7c1d1d" strokeWidth="2" fill="none" />
          <g className="xmas-flag">
            <path d="M-104 24q24-9 48 0t48 0v58q-24 9-48 0t-48 0l12-29z" fill="#fffaf0" stroke="#b3161b" strokeWidth="4" strokeLinejoin="round" />
            <image href={HEADER_LOGO_SRC} x="-92" y="28" width="80" height="52" preserveAspectRatio="xMidYMid meet" />
          </g>
        </svg>
      </div>
      {/* Snow marks slide backwards, so the walkers move forward while Santa stays in view. */}
      <svg className="absolute inset-x-0 bottom-1 h-0.5 w-full">
        <line className="xmas-track" x1="0" y1="1" x2="100%" y2="1" stroke="#b9cce6" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 18" />
      </svg>
      {/* Front drift, drawn over the walkers so hooves and runners sink into it. */}
      <svg className="absolute inset-x-0 bottom-0 h-1.5 w-full" viewBox="0 0 400 16" preserveAspectRatio="none">
        <defs>
          <linearGradient id="xmas-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity=".7" /></linearGradient>
        </defs>
        <path d="M0 16V8q25-7 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0v8z" fill="url(#xmas-snow)" />
      </svg>
    </div>
  );
}

/** A string of twinkling lights across the full width. */
export function FestiveLights() {
  const festive = useChristmas();
  if (!festive) return null;
  const colours = ['#d62828', '#e9a800', '#2f855a', '#2b6cb0'];
  return (
    <div aria-hidden="true" className="pointer-events-none flex justify-between overflow-hidden border-t-2 border-green-900/60 px-2">
      <style>{CSS}</style>
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} className={`xmas-bulb h-3 w-2 shrink-0 rounded-full ${i % 2 ? 'mt-1' : ''} ${i >= 18 ? 'hidden sm:block' : ''}`}
          style={{ background: colours[i % 4], animationDelay: `${(i % 4) * -0.4}s` }} />
      ))}
    </div>
  );
}

function hasChristmasOffer(trip: UpcomingTrip) {
  const p = withBasicPricing(trip);
  const { isSpecialOffer } = getActivePrice(p.price, p.early_bird_price, p.early_bird_deadline, p.special_offer_price, p.special_offer_date, p.special_offer_end_date, p.early_bird_seats, p.early_bird_seats_taken);
  return isSpecialOffer && !trip.hide_special_offer_promo && /christmas|xmas/i.test(trip.special_offer_name ?? '');
}

/** The sleigh laid out on the same columns as the trip cards, so it is never wider than them. */
export function SleighRow({ trips, className = '' }: { trips: UpcomingTrip[]; className?: string }) {
  const festive = useChristmas();
  const cards = trips.length;
  // Shown with the Christmas theme, and in the normal theme while a Christmas offer is running on a card.
  if (cards < 1 || !(festive || trips.some(hasChristmasOffer))) return null;
  // Cards are centred on the page, so the sleigh is centred and as wide as the row of cards.
  const width = cards >= 3 ? 'w-full'
    : cards === 2 ? 'w-full lg:w-[calc((200%-2rem)/3)]'
    : 'w-full md:w-[calc(50%-1rem)] lg:w-[calc((100%-4rem)/3)]';
  return (
    <div className={`relative z-10 pointer-events-none max-w-[1344px] mx-auto flex justify-center ${className}`}>
      <div className={width}><SantaSleigh /></div>
    </div>
  );
}
