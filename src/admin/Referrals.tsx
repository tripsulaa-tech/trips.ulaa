import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import AdminLayout from './AdminLayout';
import { supabase } from '../services/supabase';
import { SITE_ORIGIN } from '../constants/site';
import {
  action,
  card,
  field,
  money,
  primary,
  type Hub,
  type Credit,
} from './salesCredit';

function Links({ hub }: { hub: Hub }) {
  const [slug, setSlug] = useState(hub.trips[0]?.slug);
  const [code, setCode] = useState(
    hub.team.find((t) => t.enabled)?.referral_code,
  );
  const [message, setMessage] = useState('');
  if (!code) return <p>No active referral code.</p>;
  const link = SITE_ORIGIN + '/trips/' + slug + '?ref=' + code;
  function download() {
    const a = document.createElement('a');
    a.href = (
      document.getElementById('referral-qr') as HTMLCanvasElement
    ).toDataURL();
    a.download = slug + '-' + code + '.png';
    a.click();
  }
  return (
    <div className={card + ' flex flex-wrap items-center gap-5'}>
      <div className="flex-1 min-w-0 space-y-3">
        <strong className="text-lg">{code}</strong>
        <p>
          Share your trip link or QR code. Customers can also enter this code on
          the enquiry form.
        </p>
        {hub.admin && (
          <select
            aria-label="Salesperson"
            className={field}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            {hub.team
              .filter((t) => t.enabled)
              .map((t) => (
                <option key={t.user_id} value={t.referral_code}>
                  {t.name}
                </option>
              ))}
          </select>
        )}
        {slug ? (
          <>
            <select
              aria-label="Trip"
              className={field + ' w-full'}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            >
              {hub.trips.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title} · {t.date}
                </option>
              ))}
            </select>
            <p className="break-all text-dark-muted">{link}</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setMessage('Copied');
                  } catch {
                    setMessage('Select and copy the link above.');
                  }
                }}
              >
                Copy link
              </button>
              <a
                className={action}
                target="_blank"
                rel="noreferrer"
                href={'https://wa.me/?text=' + encodeURIComponent(link)}
              >
                WhatsApp
              </a>
              <button className={action} onClick={download}>
                Download QR
              </button>
            </div>
            <p role="status">{message}</p>
          </>
        ) : (
          <p>No live trips available.</p>
        )}
      </div>
      {slug && (
        <QRCodeCanvas
          id="referral-qr"
          value={link}
          size={512}
          marginSize={4}
          style={{ width: 156, height: 156 }}
        />
      )}
    </div>
  );
}
function Review({
  r,
  hub,
  refresh,
}: {
  r: Credit;
  hub: Hub;
  refresh: () => void;
}) {
  const [operation, setOperation] = useState(
    r.decision === 'Pending'
      ? 'Approve'
      : r.state === 'Ready'
        ? 'Settle'
        : 'Change credit',
  );
  const [user, setUser] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const select =
    operation === 'Change credit' || operation === 'Assign handler';
  async function save() {
    if (
      !confirm(
        operation +
          ' for ' +
          r.full_name +
          '? ' +
          (operation === 'Settle'
            ? 'Confirm you have already paid ' +
              money(r.amount) +
              '. This locks the record.'
            : ''),
      )
    )
      return;
    setBusy(true);
    const result = await supabase.rpc('sales_action', {
      p_id: r.id,
      p_action: operation,
      p_note: note,
      p_user: select && user !== 'none' ? user : null,
    });
    setBusy(false);
    if (result.error) setError(result.error.message);
    else refresh();
  }
  return (
    <form
      className="space-y-2 border-t border-stone-100 pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <select
          className={field}
          value={operation}
          aria-label="Review action"
          onChange={(e) => {
            setOperation(e.target.value);
            setUser('');
          }}
        >
          {r.decision === 'Pending' && (
            <>
              <option>Approve</option>
              <option>Reject</option>
            </>
          )}
          {r.state === 'Ready' && (
            <option value="Settle">Mark commission paid</option>
          )}
          <option>Change credit</option>
          <option>Assign handler</option>
        </select>
        {select && (
          <select
            required
            className={field}
            value={user}
            aria-label="Recipient"
            onChange={(e) => setUser(e.target.value)}
          >
            <option value="">Choose person</option>
            <option value="none">
              {operation === 'Change credit' ? 'Remove credit' : 'Team queue'}
            </option>
            {hub.team
              .filter((t) => t.enabled)
              .map((t) => (
                <option key={t.user_id} value={t.user_id}>
                  {t.name}
                </option>
              ))}
          </select>
        )}
        <input
          className={field + ' flex-auto'}
          aria-label="Reason or payout reference"
          required
          minLength={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            operation === 'Settle' ? 'Payout reference' : 'Reason for decision'
          }
        />
        <button disabled={busy} className={primary}>
          Save
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export default function Referrals() {
  const [params, setParams] = useSearchParams();
  const customer = params.get('customer');
  const [hub, setHub] = useState<Hub>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [seller, setSeller] = useState('');
  const [tab, setTab] = useState('Customers');
  const [limit, setLimit] = useState(30);
  useEffect(() => {
    let active = true;
    supabase.rpc('sales_hub').then(({ data, error }) => {
      if (!active) return;
      if (error) setError(error.message);
      else setHub(data);
    });
    return () => {
      active = false;
    };
  }, [version]);
  function refresh() {
    setError('');
    setHub(undefined);
    setVersion((v) => v + 1);
  }
  function name(id: string) {
    return hub?.team.find((t) => t.user_id === id)?.name || id || '—';
  }
  const rows = (hub?.rows ?? []).filter(
    (r) =>
      !seller ||
      r.seller === seller ||
      (r.claimant === seller && r.decision === 'Pending'),
  );
  const credited = rows.filter(
    (r) => r.seller && (hub?.admin || r.seller === hub?.me),
  );
  const claims = rows.filter((r) => r.claimant);
  const ready = credited.filter((r) => r.state === 'Ready');
  const paid = credited.filter((r) => r.state === 'Paid');
  const estimates = credited.filter((r) => r.state === 'Estimate');
  const sum = (list: Credit[]) => money(list.reduce((a, r) => a + r.amount, 0));
  const groups: Record<string, Credit[]> = {
    Customers: rows,
    Claims: claims,
    Earnings: credited,
    Payable: ready,
    Paid: paid,
  };
  const list = (groups[tab] ?? []).filter((r) =>
    customer
      ? r.id === customer
      : [r.full_name, r.trip_title, r.booking_id, name(r.seller), r.state]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
  );
  return (
    <AdminLayout
      title="Referrals & earnings"
      subtitle="Customer credit, trip profit and commission payments"
    >
      <div className="space-y-4 max-w-6xl mx-auto">
        <div className="flex gap-2 items-center flex-wrap">
          <button className={action} onClick={refresh}>
            Refresh
          </button>
          {hub?.admin && (
            <>
              <Link to="/admin/trip-finance" className={action}>
                Trip Finance
              </Link>
              <select
                className={field}
                aria-label="Filter salesperson"
                value={seller}
                onChange={(e) => {
                  setSeller(e.target.value);
                  setParams({});
                }}
              >
                <option value="">All salespeople</option>
                {hub.team.map((t) => (
                  <option key={t.user_id} value={t.user_id}>
                    {t.name}
                    {!t.enabled ? ' · inactive' : ''}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : !hub ? (
          <p>Loading referrals…</p>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                [
                  'Credited travellers',
                  credited.filter((r) => r.state !== 'Excluded').length,
                ],
                ['Estimated', sum(estimates)],
                ['Ready to pay', sum(ready)],
                ['Paid', sum(paid)],
              ].map(([k, v]) => (
                <div className={card} key={k}>
                  <span className="text-dark-muted">{k}</span>
                  <p className="text-xl font-semibold">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[...Object.keys(groups), 'Share links'].map((t) => (
                <button
                  key={t}
                  className={tab === t ? primary : action}
                  onClick={() => {
                    setTab(t);
                    setParams({});
                    setQuery('');
                    setLimit(30);
                  }}
                >
                  {t}{' '}
                  {t === 'Claims'
                    ? claims.filter((r) => r.decision === 'Pending').length
                    : groups[t]?.length}
                </button>
              ))}
            </div>
            {tab === 'Share links' ? (
              <Links hub={hub} />
            ) : (
              <>
                <p className="text-sm text-dark-muted">
                  {hub.admin
                    ? 'Publish estimates and finalise figures in Trip Finance. Mark commissions paid only after transferring the money.'
                    : 'Open an enquiry to request referral credit. Handling calls or collecting money earns no automatic credit.'}{' '}
                  Domestic 30% · International 15% of positive profit per booked
                  traveller. Payment requires final figures, full payment and
                  confirmed attendance.
                </p>
                {customer ? (
                  <button className={action} onClick={() => setParams({})}>
                    Show all customers
                  </button>
                ) : (
                  <input
                    className={field + ' w-full'}
                    type="search"
                    placeholder="Search customer, trip, booking ID or status"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                )}
                {!list.length && (
                  <p className={card}>
                    No matching records.{' '}
                    <Link className="text-primary" to="/admin/enquiries">
                      Open enquiries
                    </Link>
                  </p>
                )}
                {list.slice(0, limit).map((r) => (
                  <article key={r.id} className={card}>
                    <div className="flex justify-between gap-3 flex-wrap">
                      <div>
                        <Link
                          className="font-semibold text-base text-primary underline"
                          to={'/admin/enquiries/' + r.id}
                        >
                          {r.full_name}
                        </Link>
                        {r.group_size &&
                          ' · Seat ' + r.group_seq + ' of ' + r.group_size}
                        <p>
                          {r.trip_title} · {r.booking_id || 'Enquiry'}
                        </p>
                      </div>
                      <strong className="rounded-lg bg-background-warm p-2 self-start">
                        {r.state}{' '}
                        {['Paid', 'Ready', 'Estimate'].includes(r.state) &&
                          r.amount != null &&
                          money(r.amount)}
                      </strong>
                    </div>
                    <p>
                      {r.origin} · Credit {name(r.seller)} · Handler{' '}
                      {name(r.handler)}
                    </p>
                    {hub.admin && (
                      <p className="text-xs break-all">
                        Created by {name(r.creator)}
                      </p>
                    )}
                    {r.claimant && (
                      <p className="break-words">
                        {r.decision} · {name(r.claimant)} · {r.claim}
                      </p>
                    )}
                    {r.finance && <FinanceLine f={r.finance} />}
                    {r.settled && (
                      <p>
                        Paid {new Date(r.settled).toLocaleDateString('en-IN')} ·{' '}
                        {r.reference}
                      </p>
                    )}
                    {hub.admin && !r.paid && (
                      <Review r={r} hub={hub} refresh={refresh} />
                    )}
                    {r.events?.length && (
                      <details>
                        <summary className="cursor-pointer text-primary">
                          History
                        </summary>
                        {r.events.map((v, i) => (
                          <p className="mt-2 break-words" key={i}>
                            {new Date(v.happened).toLocaleString('en-IN')} ·{' '}
                            {v.action} · {name(v.actor)} → {name(v.target)} ·{' '}
                            {v.note}
                          </p>
                        ))}
                      </details>
                    )}
                  </article>
                ))}
                {list.length > limit && (
                  <button
                    className={action}
                    onClick={() => setLimit(limit + 30)}
                  >
                    Show more
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
function FinanceLine({ f }: { f: NonNullable<Credit['finance']> }) {
  return (
    <div className="rounded-md bg-stone-50 p-3 leading-6">
      <strong>
        {f.final ? 'Final' : 'Estimate'} ·{' '}
        {new Date(f.published).toLocaleDateString('en-IN')}
      </strong>
      <p>
        Revenue {money(f.revenue)} · Costs {money(f.costs)} · Profit{' '}
        {money(f.revenue - f.costs)}
      </p>
      <p>
        {f.seats} booked · {money((f.revenue - f.costs) / f.seats)} per person ·{' '}
        {f.rate}% commission
      </p>
    </div>
  );
}
