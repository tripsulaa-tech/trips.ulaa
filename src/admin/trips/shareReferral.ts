import { supabase } from '../../services/supabase';
import { SITE_ORIGIN } from '../../constants/site';

let code: string | undefined;

// Shares (or copies) the signed-in salesperson's referral link for one trip.
export async function shareTripReferral(slug: string, title: string): Promise<'shared' | 'copied'> {
  if (!code) {
    const { data, error } = await supabase.rpc('my_referral_code');
    if (error || !data) throw new Error('No active referral code on your account.');
    code = data as string;
  }
  const url = `${SITE_ORIGIN}/trips/${slug}?ref=${code}`;
  const text = `Join me on ${title} with Ulaa`;
  if (typeof navigator.share === 'function') {
    try { await navigator.share({ title, text, url }); return 'shared'; }
    catch (err) { if ((err as Error).name === 'AbortError') return 'shared'; }
  }
  await navigator.clipboard.writeText(`${text}: ${url}`);
  return 'copied';
}
