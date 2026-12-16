// Names of people who have signed in on this device, so the sign-in screen can
// greet them as they type their email. Kept in this browser only: looking a
// name up on the server before sign-in would let anyone test which emails have
// an account and who they belong to.
const KEY = 'ulaa-signin-names';

const read = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
};

export function rememberName(email: string, name: unknown): void {
  if (typeof name !== 'string' || !name.trim()) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [email.trim().toLowerCase()]: name.trim() }));
  } catch {
    // Storage blocked or full: the greeting just stays generic.
  }
}

/** The name for a full or partly typed email. A partial one needs at least 3
 *  characters and must fit only one person who has signed in on this device. */
export function rememberedName(email: string): string | null {
  const typed = email.trim().toLowerCase();
  if (typed.length < 3) return null;
  const matches = Object.entries(read()).filter(([known]) => known.startsWith(typed));
  return matches.length === 1 ? matches[0][1] : null;
}

export function greeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}
