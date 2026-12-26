import { getSessionRole } from '../../context/permissions';
import { useToast } from '../../components/ui/useToast';
import AssignPicker from './AssignPicker';
import { assignEnquiry, takeEnquiry, useOwnership, useTeam } from './ownership';

const chip = 'inline-flex items-center rounded-md px-1.5 py-0.5 text-2xs font-button font-semibold whitespace-nowrap ';

/** show: 'action' = only what a salesperson acts on (Take, or whose lead it is if not theirs);
 *  'referral' = only the referral and claim chips; 'details' = everything. */
export default function OwnershipChip({ id, show = 'details' }: { id: string; show?: 'action' | 'details' | 'referral' }) {
  const o = useOwnership(id);
  const toast = useToast();
  const isAdmin = getSessionRole() === 'admin';
  const team = useTeam(isAdmin);
  if (!o) return null;
  // Salespeople and admins can both take an enquiry nobody is handling yet.
  const role = getSessionRole();
  const canTake = role === 'sales' || role === 'admin';
  const sales = role === 'sales';
  const take = async (ev: { preventDefault: () => void; stopPropagation: () => void }) => {
    ev.preventDefault();
    ev.stopPropagation();
    try { await takeEnquiry(id); toast.success('You are handling this enquiry.'); }
    catch (err) { toast.error((err as Error).message); }
  };
  const assign = async (userId: string | null) => {
    try {
      await assignEnquiry(id, userId);
      toast.success(userId ? `Assigned to ${team.find(t => t.user_id === userId)?.name ?? 'salesperson'}.` : 'Moved back to unassigned.');
    } catch (err) { toast.error((err as Error).message); }
  };
  const takeMe = async () => {
    try { await takeEnquiry(id); toast.success('You are handling this enquiry.'); }
    catch (err) { toast.error((err as Error).message); }
  };
  // Admin: the chip is a compact picker so enquiries can be handed to a salesperson right from the table.
  const adminPicker = <AssignPicker handler={o.handler} team={team} onAssign={id => { void assign(id); }} onTakeMe={o.handler ? undefined : () => { void takeMe(); }} />;
  if (show === 'action' && o.mine) return null;
  return (
    <>
      {show === 'referral' ? null : isAdmin ? adminPicker : o.handler
        ? <span className={chip + (o.mine ? 'bg-primary/10 text-primary' : 'bg-background-warm text-dark-muted')}>{o.mine ? 'Yours' : `With ${o.handler}`}</span>
        : canTake && <span role="button" tabIndex={0} onClick={take} onKeyDown={ev => { if (ev.key === 'Enter') void take(ev); }}
            className={chip + 'border border-primary text-primary hover:bg-primary hover:text-white cursor-pointer'}>Take</span>}
      {show !== 'action' && o.seller && <span className={chip + 'bg-success-bg text-success-fg'}>Referred · {o.seller}</span>}
      {show !== 'action' && !o.seller && o.pending && (!sales || o.claim_mine) && <span className={chip + 'bg-warning-bg text-warning-fg'}>Claim pending</span>}
    </>
  );
}
