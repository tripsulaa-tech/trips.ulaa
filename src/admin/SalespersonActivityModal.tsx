import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { supabase } from '../services/supabase';
import { formatDate, formatTime } from '../utils/utils-index';

const PAGE = 50;

interface Entry {
  id: string;
  enquiry_id: string;
  action: string;
  details: string | null;
  created_at: string;
  enquiries: { full_name: string; trip_title: string | null } | null;
}

interface Props {
  person: { user_id: string; name: string };
  onClose: () => void;
}

/** Everything one salesperson has done on enquiries, newest first. The database
 *  stamps who did it (see add_activity_actor_and_notification_reads.sql). */
export default function SalespersonActivityModal({ person, onClose }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback((from: number) => {
    void supabase
      .from('activity_log')
      .select('id, enquiry_id, action, details, created_at, enquiries(full_name, trip_title)', { count: 'exact' })
      .eq('actor_id', person.user_id)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE - 1)
      .then(({ data, error, count }) => {
        if (error) {
          console.error(error);
          setFailed(true);
        } else {
          const rows = data as unknown as Entry[];
          setEntries(prev => (from === 0 ? rows : [...prev, ...rows]));
          setTotal(count ?? 0);
          setFailed(false);
        }
        setLoading(false);
      });
  }, [person.user_id]);

  useEffect(() => { load(0); }, [load]);

  const more = () => { setLoading(true); load(entries.length); };

  return (
    <Modal isOpen onClose={onClose} title={`${person.name}'s activity`} size="lg">
      {!loading && !failed && entries.length === 0 && (
        <p className="text-sm text-dark-muted">No activity yet.</p>
      )}
      {entries.length > 0 && (
        <p className="text-xs text-dark-muted mb-3">Showing {entries.length} of {total}</p>
      )}
      <ul className="space-y-3">
        {entries.map(entry => (
          <li key={entry.id} className="border-b border-background-warm pb-3">
            <p className="text-sm font-medium text-dark break-words">{entry.action}</p>
            {entry.details && <p className="text-sm text-dark-muted break-words">{entry.details}</p>}
            <p className="text-xs text-dark-muted mt-1">
              {formatDate(entry.created_at)}, {formatTime(entry.created_at)}
              {' · '}
              <Link to={`/admin/enquiries/${entry.enquiry_id}`} className="text-primary underline underline-offset-2">
                {entry.enquiries?.full_name ?? 'Open enquiry'}
              </Link>
              {entry.enquiries?.trip_title && ` · ${entry.enquiries.trip_title}`}
            </p>
          </li>
        ))}
      </ul>
      {loading && <p className="text-sm text-dark-muted mt-3">Loading…</p>}
      {failed && <p role="alert" className="text-sm text-danger-fg mt-3">Couldn't load the activity. Close and try again.</p>}
      {!loading && entries.length < total && (
        <div className="mt-4 text-center">
          <Button variant="outline" size="sm" onClick={more}>Load more</Button>
        </div>
      )}
    </Modal>
  );
}
