import type { SavedTraveller } from '../services/api/myProfile';

/** The small details shown as chips when a saved friend is opened (only the ones that are filled in). */
export function friendDetailChips(t: SavedTraveller): string[] {
  return [
    t.age.trim() ? `Age ${t.age.trim()}` : '',
    t.phone.trim(),
    t.city.trim(),
    t.email.trim(),
    t.emergency_contact.trim() ? `Emergency ${t.emergency_contact.trim()}` : '',
  ].filter(Boolean);
}

/**
 * The line added to the enquiry message so our team gets every selected friend's details even though
 * the form itself only shows their names. Kept inside what is left of the 2000-character message limit.
 */
export function groupFriendsNote(friends: SavedTraveller[], existingMessage: string): string {
  if (friends.length === 0) return '';
  const body = friends
    .map((t) => {
      const chips = friendDetailChips(t);
      return chips.length ? `${t.full_name.trim()} (${chips.join(', ')})` : t.full_name.trim();
    })
    .join('; ');
  const note = `Travelling with: ${body}.`;
  const room = 2000 - (existingMessage ? existingMessage.length + 1 : 0);
  if (note.length <= room) return note;
  // Too long: fall back to the names only, then cut as a last resort.
  const namesOnly = `Travelling with: ${friends.map((t) => t.full_name.trim()).join(', ')}.`;
  return (namesOnly.length <= room ? namesOnly : namesOnly.slice(0, Math.max(room - 1, 0)) + '…');
}
