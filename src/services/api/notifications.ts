import { supabase } from '../supabase';
import type { AdminNotification } from '../../types/types-index';

// =============================================
// Notifications
// =============================================
// Read state is per person: `my_notifications` is the notifications table with
// is_read meaning "read by the signed-in user", and each person's read marks
// live in `notification_reads` (see add_activity_actor_and_notification_reads.sql).
// One person opening a notification no longer marks it read for anyone else.

// Read marks still being saved. Every admin page mounts its own bell, so without
// waiting for these, the next page counts before the save lands and the badge
// for something just read comes back.
let saving: Promise<unknown> = Promise.resolve();
function track<T>(write: Promise<T>): Promise<T> {
  saving = Promise.allSettled([saving, write]);
  return write;
}

export async function getNotifications(limit = 20): Promise<AdminNotification[]> {
  await saving;
  const { data, error } = await supabase
    .from('my_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getUnreadNotificationCount(): Promise<number> {
  await saving;
  const { count, error } = await supabase
    .from('my_notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);
  if (error) throw error;
  return count || 0;
}

async function saveRead(id: string): Promise<void> {
  const { error } = await supabase
    .from('notification_reads')
    .upsert({ notification_id: id }, { onConflict: 'notification_id,user_id', ignoreDuplicates: true });
  if (error) throw error;
}

async function saveAllRead(): Promise<void> {
  const { data, error } = await supabase
    .from('my_notifications')
    .select('id')
    .eq('is_read', false);
  if (error) throw error;
  const rows = (data || []).map(r => ({ notification_id: r.id as string }));
  if (rows.length === 0) return;
  const { error: upsertError } = await supabase
    .from('notification_reads')
    .upsert(rows, { onConflict: 'notification_id,user_id', ignoreDuplicates: true });
  if (upsertError) throw upsertError;
}

// Opening the thing a notification points to counts as reading it, however the
// person got there.
async function saveReadForPage(pathname: string, search: string): Promise<void> {
  const id = `${pathname}${search}`.match(/(?:\/admin\/enquiries\/|enquiry=|customer=)([0-9a-fA-F-]{36})/)?.[1];
  const page = ['/admin/waitlist', '/admin/change-requests'].find(p => p === pathname);
  if (!id && !page) return;
  const { data, error } = await supabase
    .from('my_notifications')
    .select('id')
    .eq('is_read', false)
    .like('link', id ? `%${id}%` : `${page}%`);
  if (error) throw error;
  const rows = (data || []).map(r => ({ notification_id: r.id as string }));
  if (rows.length === 0) return;
  const { error: upsertError } = await supabase
    .from('notification_reads')
    .upsert(rows, { onConflict: 'notification_id,user_id', ignoreDuplicates: true });
  if (upsertError) throw upsertError;
}

export const markNotificationRead = (id: string) => track(saveRead(id));
export const markAllNotificationsRead = () => track(saveAllRead());
export const clearAllNotifications = () => track(saveClearAll());
export const markPageNotificationsRead = (pathname: string, search: string) => track(saveReadForPage(pathname, search));

// Clears the signed-in person's bell. Stored on their own read marks, so it never removes
// anything for anyone else (see add_notification_clear_and_hide_deleted.sql).
async function saveClearAll(): Promise<void> {
  const { data, error } = await supabase.from('my_notifications').select('id');
  if (error) throw error;
  const at = new Date().toISOString();
  const rows = (data || []).map(r => ({ notification_id: r.id as string, cleared_at: at }));
  if (rows.length === 0) return;
  const { error: upsertError } = await supabase
    .from('notification_reads')
    .upsert(rows, { onConflict: 'notification_id,user_id' });
  if (upsertError) throw upsertError;
}
