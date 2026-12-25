import { useState } from 'react';
import { CaretDown, CaretUp, Check, UsersThree } from '@phosphor-icons/react';
import type { SavedTraveller } from '../../services/api/myProfile';
import { friendDetailChips } from '../../utils/groupFriends';

interface Props {
  friends: SavedTraveller[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}

/**
 * Group bookings, for a signed-in customer who saved family or friends in My Account: each saved person
 * shows as just a name. Tap the name to bring them along; tap the small arrow to open a row of small chips
 * with the details we already hold for them (age, phone, city, email, emergency number).
 */
export default function GroupFriendsPicker({ friends, selectedIds, onToggle }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (friends.length === 0) return null;
  const chosen = friends.filter((f) => selectedIds.includes(f.id)).length;

  return (
    <div className="rounded-md border-2 border-dashed border-[#D2B986] bg-white/50 p-3">
      <div className="flex items-start gap-2">
        <UsersThree size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-body font-medium text-dark">
            Travelling with <span className="text-xs font-normal text-dark-muted/75">Optional</span>
          </p>
          <p className="text-xs text-dark-muted">
            From your saved travellers. Tap a name to add them, we already have their details.{chosen > 0 ? ` ${chosen} added.` : ''}
          </p>
        </div>
      </div>

      <ul className="mt-2.5 space-y-1.5">
        {friends.map((f) => {
          const on = selectedIds.includes(f.id);
          const open = openId === f.id;
          const chips = friendDetailChips(f);
          return (
            <li key={f.id} className={`rounded-md border-2 bg-white/70 transition-colors ${on ? 'border-primary' : 'border-[#D5C29A]'}`}>
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => onToggle(f.id)}
                  aria-pressed={on}
                  className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left"
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${on ? 'border-primary bg-primary text-white' : 'border-dark-muted/40 bg-white'}`} aria-hidden="true">
                    {on && <Check size={12} weight="bold" />}
                  </span>
                  <span className="truncate text-sm font-semibold text-dark">{f.full_name}</span>
                </button>
                {chips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : f.id)}
                    aria-expanded={open}
                    aria-label={`${open ? 'Hide' : 'Show'} details for ${f.full_name}`}
                    className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] flex w-10 shrink-0 items-center justify-center text-dark-muted hover:text-primary"
                  >
                    {open ? <CaretUp size={16} aria-hidden="true" /> : <CaretDown size={16} aria-hidden="true" />}
                  </button>
                )}
              </div>
              {open && (
                <div className="flex flex-wrap gap-1.5 border-t border-[#D5C29A]/60 px-3 py-2">
                  {chips.map((c) => (
                    <span key={c} className="max-w-full truncate rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary-dark">{c}</span>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
