import ListSkeleton from '../components/ui/ListSkeleton';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { supabase } from '../services/supabase';
import { formatDate, formatTime } from '../utils/utils-index';

const PAGE = 50;

interface Entry {
  action: string;
  details: string | null;
  created_at: string;
  enquiry_id: string | null;
  customer: string | null;
  trip: string | null;
  total: number;
}

interface Props {
  person: { user_id: string; name: string };
  onClose: () => void;
}

/** One salesperson's enquiry actions and account events, newest first
 *  (see add_salesperson_history.sql). */
export default function SalespersonActivityModal({ person, onClose }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback((from: number) => {
    void supabase
      .rpc('admin_salesperson_activity', { p_user: person.user_id, p_limit: PAGE, p_offset: from })
      .then(({ data, error }) => {
        if (error) {
          console.error(error);
          setFailed(true);
        } else {
          const rows = data as Entry[];
          setEntries(prev => (from === 0 ? rows : [...prev, ...rows]));
          setTotal(rows[0]?.total ?? from);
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
        {entries.map((entry, i) => (
          <li key={i} className="border-b border-background-warm pb-3">
            <p className="text-sm font-medium text-dark break-words">{entry.action}</p>
            {entry.details && <p className="text-sm text-dark-muted break-words">{entry.details}</p>}
            <p className="text-xs text-dark-muted mt-1">
              {formatDate(entry.created_at)}, {formatTime(entry.created_at)}
              {entry.enquiry_id && (
                <>
                  {' · '}
                  <Link to={`/admin/enquiries/${entry.enquiry_id}`} className="text-primary underline underline-offset-2">
                    {entry.customer ?? 'Open enquiry'}
                  </Link>
                  {entry.trip && ` · ${entry.trip}`}
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
      {loading && <ListSkeleton rows={2} />}
      {failed && <p role="alert" className="text-sm text-danger-fg mt-3">Couldn't load the activity. Close and try again.</p>}
      {!loading && entries.length < total && (
        <div className="mt-4 text-center">
          <Button variant="outline" size="sm" onClick={more}>Load more</Button>
        </div>
      )}
    </Modal>
  );
}
