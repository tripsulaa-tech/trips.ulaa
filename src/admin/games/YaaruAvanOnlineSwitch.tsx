import ListSkeleton from '../../components/ui/ListSkeleton';
import { useEffect, useState } from 'react';
import { useToast } from '../../components/ui/useToast';
import { useConfirm } from '../../components/ui/useConfirm';
import { getYaaruAvanOnlineOpen, setYaaruAvanOnlineOpen } from '../../services/api/yaaruAvanOnlineSwitch';
import { smallBtn, primaryBtn } from './GameCard';

// Admin -> Games -> Yaaru Avan?: one switch for online play. Closed (the
// default): only an admin can create a room. Open: anyone with the link can
// create or join one. Closing ends every open room. Rules live in
// supabase/migration/add_yaaru_avan_online_switch.sql.
const MIGRATION = 'add_yaaru_avan_online_switch.sql';

export default function YaaruAvanOnlineSwitch() {
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    getYaaruAvanOnlineOpen()
      .then(v => { if (live) setOpen(v); })
      .catch(err => { console.error(err); toast.error(`Couldn't load the online switch. Has ${MIGRATION} been run in Supabase?`); });
    return () => { live = false; };
  // toast is a stable provider value; load once.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flip = async () => {
    if (busy || open === null) return;
    const next = !open;
    if (!next && !(await confirm({ message: 'Close online play? Every room that is open right now will end.', confirmLabel: 'Close online play' }))) return;
    setBusy(true);
    try {
      await setYaaruAvanOnlineOpen(next);
      setOpen(next);
      toast.success(next ? 'Online play is open.' : 'Online play is closed.');
    } catch (err) {
      console.error(err);
      toast.error(`Couldn't change it. Has ${MIGRATION} been run in Supabase?`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-background-warm bg-background-warm/30 p-3 text-xs text-dark-muted">
      <p className="font-button font-semibold text-dark text-sm">Online play for players</p>
      {open === null ? (
        <ListSkeleton rows={2} />
      ) : (
        <>
          <p className="mt-1" role="status">
            {open
              ? 'Open: anyone with the link can host or join a room.'
              : 'Closed: players can\'t host. Only you can, from here.'}
          </p>
          <div className="mt-2">
            <button type="button" onClick={() => void flip()} disabled={busy} className={`${(open ? smallBtn : primaryBtn)} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}>
              {busy ? 'Saving…' : open ? 'Close online play' : 'Open online play'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
