import { supabase } from '../supabase';
import type { AdminNotification } from '../../types/types-index';

// =============================================
// Notifications
// =============================================
// Read state is per person: `my_notifications` is the notifications table with
// is_read meaning "read by the signed-in user", and each person's read marks
// live in `notification_reads` (see add_activity_actor_and_notification_reads.sql).
// One person opening a notification no longer marks it read for anyone else.
export async function getNotifications(limit = 20): Promise<AdminNotification[]> {
  const { data, error } = await supabase
    .from('my_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getUnreadNotificationCount(): Promise<number> {
  const { count, error } = await supabase
    .from('my_notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);
  if (error) throw error;
  return count || 0;
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from('notification_reads')
    .upsert({ notification_id: id }, { onConflict: 'notification_id,user_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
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

// Clears the signed-in person's bell. Stored on their own read marks, so it never removes
// anything for anyone else (see add_notification_clear_and_hide_deleted.sql).
export async function clearAllNotifications(): Promise<void> {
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
