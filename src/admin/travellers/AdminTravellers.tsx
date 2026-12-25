import { useState } from 'react';
import { AddressBook, Repeat, Briefcase, XCircle } from '@phosphor-icons/react';
import AdminLayout from '../AdminLayout';
import { KpiCards, KpiCarousel } from '../../components/ui/KpiCards';
import { TableHeaderBar, TablePagination } from '../../components/ui/DataTableChrome';
import { paginate } from '../../components/ui/dataTableUtils';
import { useTravellers } from './useTravellers';
import AdminTravellerCard from './AdminTravellerCard';
import AdminTravellersDesktopTable from './AdminTravellersDesktopTable';
import AdminEditTravellerModal from './AdminEditTravellerModal';
import AdminMergeTravellerModal from './AdminMergeTravellerModal';
import AdminSharedPhoneAlert from './AdminSharedPhoneAlert';
import AdminTravellerProfilePanel from './AdminTravellerProfilePanel';
import { useTravellerWaitlist } from './useTravellerWaitlist';
import LoadErrorState from '../../components/ui/LoadErrorState';

// Shared by both the mobile filter card and the desktop bar above the
// table — same button, just two different places to sit depending on
// viewport (see the two usages below).
function RepeatToggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 text-xs font-button font-semibold px-3 py-1.5 rounded-md border-2 transition-colors ${
        active
          ? 'bg-primary border-primary text-white'
          : 'border-background-warm text-dark-muted hover:border-primary/30'
      } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
    >
      <Repeat size={12} aria-hidden="true" /> Repeat travellers only
    </button>
  );
}

/** Contact Book — one card per contact (grouped across every trip or
 *  enquiry they've logged, however many separate enquiry rows that came
 *  from), so an admin can look someone up by name/phone/trip without
 *  digging through the trip-by-trip Enquiries list. Shows every contact
 *  we've saved a phone number for, whether they went on to book a trip or
 *  not. See ./travellerContacts.ts for how rows get collapsed into one
 *  contact, and ./useTravellers.ts for the data/search/filter/pagination
 *  state this page renders. */
export default function AdminTravellers() {
  const {
    loading,
    loadError,
    retryLoad,
    contacts,
    totalCount,
    searchQuery, setSearchQuery,
    repeatOnly, setRepeatOnly,
    page, setPage, pageSize,
    kpis,
    editTarget, setEditTarget,
    savingEdit,
    handleSaveEdit,
    deletingKey,
    handleDelete,
    allContacts,
    mergeTarget, mergeOtherKey, openMerge, closeMerge,
    sharedPhoneGroups, sharedPhoneKeys,
    merging,
    handleMerge,
  } = useTravellers();

  const { pageItems, totalPages, safePage, rangeStart, rangeEnd } = paginate(contacts, page, pageSize);

  // Traveller profile panel. Only the key is stored and the contact is looked
  // up fresh from allContacts each render, so an edit/merge that reloads the
  // data updates the open profile in place — and a deleted or merged-away
  // contact simply stops resolving, which closes the panel.
  const [profileKey, setProfileKey] = useState<string | null>(null);
  const profileContact = profileKey ? allContacts.find(c => c.key === profileKey) ?? null : null;
  // Prev/next walk the current filtered list (across pages), not just the
  // visible page, so reviewing travellers one by one doesn't stop at a page edge.
  const profileIndex = profileContact ? contacts.findIndex(c => c.key === profileContact.key) : -1;
  const openAt = (i: number) => { if (contacts[i]) setProfileKey(contacts[i].key); };
  const waitlist = useTravellerWaitlist(!!profileContact);

  const KPI_CARDS = [
    { label: 'Contacts', value: kpis.total, sub: 'Everyone we have a phone number for, waitlist included', icon: AddressBook },
    { label: 'Repeat Travellers', value: kpis.repeat, sub: 'Joined 2 or more trips', icon: Repeat },
    { label: 'Trips', value: kpis.tripsBooked, sub: 'Distinct trips travellers joined', icon: Briefcase },
    { label: 'Cancelled Bookings', value: kpis.cancelledTrips, sub: 'Bookings that fell through', icon: XCircle },
  ] as const;

  return (
    <AdminLayout title="Travellers" subtitle="Every contact you've saved a phone number for - whether they've booked a trip yet, or are only on a waitlist." scrollRestorationReady={!loading}>
      <div className="space-y-4 sm:space-y-6">
        <KpiCards cards={KPI_CARDS} columns={4} />
        <KpiCarousel cards={KPI_CARDS} />

        {!loading && !loadError && <AdminSharedPhoneAlert groups={sharedPhoneGroups} onReview={openMerge} />}

        {/* Mobile (below sm): filter card with its own search + toggle,
            above the stacked card list. */}
        <div className="sm:hidden bg-white rounded-lg shadow-card overflow-hidden">
          <TableHeaderBar
            title="Contact Book"
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            total={contacts.length}
            itemLabel="contacts"
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search name, phone, email, trip..."
          />
          <div className="px-4 pb-4 flex items-center gap-2">
            <RepeatToggle active={repeatOnly} onToggle={() => setRepeatOnly(v => !v)} />
          </div>
        </div>

        {/* Desktop (sm and up): just the toggle — title/search already
            live inside AdminTravellersDesktopTable's own TableHeaderBar. */}
        <div className="hidden sm:flex items-center gap-2">
          <RepeatToggle active={repeatOnly} onToggle={() => setRepeatOnly(v => !v)} />
        </div>

        {loading ? (
          <div className="text-center py-16 text-dark-muted bg-white rounded-lg shadow-card">Loading contacts&hellip;</div>
        ) : loadError && totalCount === 0 ? (
          <LoadErrorState what="the travellers" onRetry={retryLoad} />
        ) : pageItems.length === 0 ? (
          totalCount === 0 ? (
            <div className="text-center py-16 text-dark-muted bg-white rounded-lg shadow-card">
              No contacts yet - once someone enquires with a phone number, they'll show up here.
            </div>
          ) : (
            <>
              {/* The desktop search box lives in the table's header bar, and the
                  table isn't rendered when nothing matches. Keep a search bar
                  here (desktop; mobile already has its own above) so the search
                  can always be edited or cleared. The query is also remembered
                  across reloads, so without this a no-match search got stuck. */}
              <div className="hidden sm:block bg-white rounded-lg shadow-card overflow-hidden">
                <TableHeaderBar
                  title="Contact Book"
                  pageSizeKey="travellers"
                  rangeStart={0}
                  rangeEnd={0}
                  total={0}
                  itemLabel="contacts"
                  searchValue={searchQuery}
                  onSearchChange={setSearchQuery}
                  searchPlaceholder="Search name, phone, email, trip..."
                />
              </div>
              <div className="text-center py-16 text-dark-muted bg-white rounded-lg shadow-card space-y-3">
                <p>No contacts match your {repeatOnly && !searchQuery.trim() ? 'filter' : 'search'}.</p>
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); setRepeatOnly(false); }}
                  className="text-sm font-button font-semibold text-primary hover:underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  Clear search and filters
                </button>
              </div>
            </>
          )
        ) : (
          <>
            {/* Mobile (below sm): a card per contact. */}
            <div className="sm:hidden space-y-3">
              {pageItems.map((contact) => (
                <AdminTravellerCard
                  key={contact.key}
                  contact={contact}
                  onOpenProfile={() => setProfileKey(contact.key)}
                  onEdit={() => setEditTarget(contact)}
                  onMerge={() => openMerge(contact)}
                  onDelete={() => handleDelete(contact)}
                  deleting={deletingKey === contact.key}
                  sharedPhone={sharedPhoneKeys.has(contact.key)}
                />
              ))}
            </div>

            {/* Desktop (sm and up): the full table. */}
            <AdminTravellersDesktopTable
              pageItems={pageItems}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              total={contacts.length}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              safePage={safePage}
              totalPages={totalPages}
              setPage={setPage}
              onEdit={setEditTarget}
              onMerge={c => openMerge(c)}
              onDelete={handleDelete}
              onOpenProfile={c => setProfileKey(c.key)}
              selectedKey={profileContact?.key ?? null}
              deletingKey={deletingKey}
              sharedPhoneKeys={sharedPhoneKeys}
            />
          </>
        )}

        {!loading && pageItems.length > 0 && (
          <div className="sm:hidden bg-white rounded-lg shadow-card overflow-hidden">
            <TablePagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </div>

      <AdminTravellerProfilePanel
        contact={profileContact}
        position={profileIndex + 1}
        total={contacts.length}
        onPrev={profileIndex > 0 ? () => openAt(profileIndex - 1) : undefined}
        onNext={profileIndex >= 0 && profileIndex < contacts.length - 1 ? () => openAt(profileIndex + 1) : undefined}
        onClose={() => setProfileKey(null)}
        onEdit={setEditTarget}
        waitlist={waitlist.state}
        onRetryWaitlist={waitlist.retry}
      />

      <AdminEditTravellerModal
        key={editTarget?.key ?? 'none'}
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSave={handleSaveEdit}
        saving={savingEdit}
      />

      <AdminMergeTravellerModal
        key={`${mergeTarget?.key ?? 'none'}|${mergeOtherKey ?? ''}`}
        source={mergeTarget}
        initialOtherKey={mergeOtherKey}
        allContacts={allContacts.filter(c => !c.waitlistOnly)}
        onClose={() => { if (!merging) closeMerge(); }}
        onMerge={handleMerge}
        merging={merging}
      />
    </AdminLayout>
  );
}
