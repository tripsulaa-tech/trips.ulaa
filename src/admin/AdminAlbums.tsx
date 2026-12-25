import ListSkeleton from '../components/ui/ListSkeleton';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { pillBtn, pillGroup } from '../components/ui/pillTabs';
import { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  PencilSimple as Edit2,
  Trash as Trash2,
  Eye,
  EyeSlash as EyeOff,
  CaretLeft,
  CaretRight,
  MagnifyingGlass,
  X,
} from '@phosphor-icons/react';
import AdminLayout from './AdminLayout';
import Button from '../components/ui/Button';
import AddFab from '../components/ui/AddFab';
import Modal from '../components/ui/Modal';
import ImageUploadField from '../components/ui/ImageUploadField';
import MultiImageUploadField from '../components/ui/MultiImageUploadField';
import DatePicker from '../components/ui/DatePicker';
import Select from '../components/ui/Select';
import { getAllCompletedTripsAdmin, createCompletedTrip, updateCompletedTrip, deleteCompletedTripCascade, getCompletedTripDeletionImpact, deleteImageByUrl, COVER_IMAGE_TARGET_SIZE_BYTES } from '../services/api';

import { useConfirm } from '../components/ui/useConfirm';
import DraftConflictNotice from './DraftConflictNotice';
import {
  useDraftKeeper, modalDraftBase, resolveModalDraft, settleDraft, discardDraft, stableStringify, type ModalDraftValue,
} from '../hooks/useSessionDraft';
import type { CompletedTrip } from '../types/types-index';
import { formatDate, slugify, formatBatchLabel, formatBatchShortLabel } from '../utils/utils-index';
import { FORM_INPUT_CLASS as inputClass } from '../constants/formStyles';
import { STORAGE_BUCKET } from '../constants/storage';
import { isManagedUrl } from '../utils/storageUrls';
import { safeHref } from '../utils/safeUrl';
import { useAlert } from '../components/ui/useAlert';
import { useToast } from '../components/ui/useToast';
import LoadErrorState from '../components/ui/LoadErrorState';

interface AlbumForm {
  title: string;
  destination: string;
  map_url: string;
  trip_date: string;
  description: string;
  batch: string;
  participants: number;
  cover_image: string;
  gallery_images: string[];
  is_published: boolean;
}

const ALBUM_DRAFT_KEY = 'album-form';

const EMPTY_ALBUM_FORM: AlbumForm = {
  title: '', destination: '', map_url: '', trip_date: '', description: '', batch: '', participants: 10, cover_image: '', gallery_images: [], is_published: false,
};

function albumToForm(album: CompletedTrip): AlbumForm {
  return {
    title: album.title, destination: album.destination, map_url: album.map_url || '', trip_date: album.trip_date,
    description: album.description, batch: album.batch || '', participants: album.participants,
    cover_image: album.cover_image || '', gallery_images: album.gallery_images || [], is_published: album.is_published,
  };
}

type AlbumFormErrors = Partial<Record<'title' | 'destination' | 'trip_date' | 'description', string>>;

// Same title+batch duplicate check handleSave used to only run after the
// fact via alert() — pulled out so the modal can also compute it live, as
// the admin types, instead of only surfacing behind an alert() after
// clicking Save. All the data this needs (the full album list) is already
// on the page, so there's no reason it has to wait for a save attempt.
function findDuplicateAlbum(form: AlbumForm, albums: CompletedTrip[], editingId: string | undefined): CompletedTrip | null {
  const titleNorm = form.title.trim().toLowerCase();
  if (!titleNorm) return null;
  const batchNorm = form.batch.trim().toLowerCase();
  return albums.find(a =>
    a.id !== editingId &&
    a.title.trim().toLowerCase() === titleNorm &&
    (a.batch || '').trim().toLowerCase() === batchNorm
  ) || null;
}

export default function AdminAlbums() {
  const alert = useAlert();
  const toast = useToast();
  const confirm = useConfirm();
  const [albums, setAlbums] = useState<CompletedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompletedTrip | null>(null);
  const [viewing, setViewing] = useState<CompletedTrip | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<AlbumFormErrors>({});
  const [form, setForm] = useState<AlbumForm>(EMPTY_ALBUM_FORM);
  // The form as it was when the pop-up opened (blank, or built from the saved album): what the
  // kept draft is measured against.
  const [baseline, setBaseline] = useState<AlbumForm | null>(null);
  // A kept draft whose album changed after the draft was started: held until the admin chooses.
  const [heldDraft, setHeldDraft] = useState<{ recordId: string | null; form: AlbumForm; baseline: AlbumForm } | null>(null);

  const [loadError, setLoadError] = useState(false);

  const load = () => {
    getAllCompletedTripsAdmin()
      .then(data => { setAlbums(data); setLoadError(false); })
      .catch(err => {
        console.error(err);
        setLoadError(true);
        toast.error("Couldn't load the completed trips. Please try again.");
      })
      .finally(() => setLoading(false));
  };

  const retryLoad = () => { setLoading(true); load(); };

  useEffect(() => { load(); }, []);

  // Live: album edits, publishing and trips that just finished show up at once.
  useLiveRefresh(['completed_trips'], () => getAllCompletedTripsAdmin().then(data => { setAlbums(data); setLoadError(false); }), { enabled: !loading && !loadError });

  // Tracks the set of image URLs that were already in the form when the
  // modal opened. Any storage URL present at close-time that was NOT in this
  // snapshot was uploaded during the session but never saved — delete it
  // best-effort so it doesn't sit around as an orphan in the bucket.
  const initialModalUrlsRef = useRef<Set<string>>(new Set());

  const collectAlbumFormUrls = (f: AlbumForm): Set<string> => {
    const urls = new Set<string>();
    const add = (u?: string) => { if (u) urls.add(u); };
    add(f.cover_image);
    f.gallery_images?.forEach(u => add(u));
    return urls;
  };

  const isStorageUrl = (url: string) => isManagedUrl(url);

  // Changes whenever the pop-up is opened or closed, so a save that finishes late
  // can't pull the admin back to an album they have already left.
  const modalSessionRef = useRef(0);

  const openCreate = () => {
    modalSessionRef.current += 1;
    setEditing(null);
    setErrors({});
    setForm(EMPTY_ALBUM_FORM);
    setBaseline(EMPTY_ALBUM_FORM);
    initialModalUrlsRef.current = collectAlbumFormUrls(EMPTY_ALBUM_FORM);
    setModalOpen(true);
  };

  const openEdit = (album: CompletedTrip) => {
    modalSessionRef.current += 1;
    setEditing(album);
    setErrors({});
    const editForm = albumToForm(album);
    setForm(editForm);
    setBaseline(editForm);
    initialModalUrlsRef.current = collectAlbumFormUrls(editForm);
    setModalOpen(true);
  };

  const openFromDraft = (recordId: string | null, draftForm: AlbumForm, draftBaseline: AlbumForm) => {
    modalSessionRef.current += 1;
    setEditing(recordId ? albums.find(a => a.id === recordId) ?? null : null);
    setErrors({});
    setForm(draftForm);
    setBaseline(draftBaseline);
    initialModalUrlsRef.current = collectAlbumFormUrls(draftBaseline);
    setModalOpen(true);
  };

  // Reopens the pop-up as it was left when this page is opened again in the same browser tab
  // (or puts the draft on hold if the album changed since the draft was started).
  const resumeKeptDraft = () => {
    const result = resolveModalDraft<AlbumForm>(ALBUM_DRAFT_KEY, id => {
      if (id === null) return EMPTY_ALBUM_FORM;
      const album = albums.find(a => a.id === id);
      return album ? albumToForm(album) : null;
    });
    if (result.status === 'none') return;
    const merged = { ...EMPTY_ALBUM_FORM, ...result.form };
    if (result.status === 'stale') {
      setHeldDraft({ recordId: result.recordId, form: merged, baseline: result.baseline });
      return;
    }
    openFromDraft(result.recordId, merged, result.baseline);
  };
  const resumedRef = useRef(false);
  useEffect(() => {
    if (loading || resumedRef.current) return;
    resumedRef.current = true;
    resumeKeptDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, albums]);

  // Keep the pop-up's unsaved edits while they differ from where it started.
  const draftValue = useMemo<ModalDraftValue<AlbumForm>>(() => ({ recordId: editing?.id ?? null, form }), [editing, form]);
  useDraftKeeper({
    key: ALBUM_DRAFT_KEY,
    value: draftValue,
    base: modalOpen && baseline ? modalDraftBase(editing?.id ?? null, baseline) : null,
  });

  const validate = (): AlbumFormErrors => {
    const next: AlbumFormErrors = {};
    if (!form.title.trim()) next.title = 'Album title is required.';
    if (!form.destination.trim()) next.destination = 'Destination is required.';
    if (!form.trip_date.trim()) next.trip_date = 'Trip date is required.';
    if (!form.description.trim()) next.description = 'Description is required.';
    return next;
  };

  const handleSave = async () => {
    const fieldErrors = validate();
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setErrors({});

    const batch = form.batch.trim() || undefined;
    const duplicate = findDuplicateAlbum(form, albums, editing?.id);
    if (duplicate) {
      alert('An album with this title already exists' + (batch ? ' for this batch' : '') + '. Use a different batch, or change the title.');
      return;
    }

    try {
      setSaving(true);
      // The slug is a storage-folder path (see the `albums/{slug}/...`
      // pathPrefixes used throughout this form), so it must stay stable
      // once an album exists -- recomputing it from the title/batch on
      // every save would silently point the album at a new, empty
      // folder while its photos stay behind in the old one. Only set it
      // on create; on edit, the existing slug column is left untouched.
      const slugSource = batch ? `${form.title} ${batch}` : form.title;
      const data = { ...form, batch, ...(editing ? {} : { slug: slugify(slugSource) }) };
      const session = modalSessionRef.current;
      const saved = editing ? await updateCompletedTrip(editing.id, data) : await createCompletedTrip(data);
      // All uploads committed to DB — nothing to clean up on close. Photos that were uploaded
      // and then replaced before saving are deleted now.
      settleDraft(ALBUM_DRAFT_KEY, collectAlbumFormUrls(form));
      setAlbums(list => editing ? list.map(a => a.id === saved.id ? saved : a) : [saved, ...list]);
      // Stay on this album: what was just saved is now the starting point.
      if (modalSessionRef.current === session) {
        const savedForm = albumToForm(saved);
        initialModalUrlsRef.current = collectAlbumFormUrls(savedForm);
        setEditing(saved);
        setBaseline(savedForm);
        // Keep anything typed while the save was still running.
        setForm(current => current === form ? savedForm : current);
      }
      toast.success(editing ? 'Changes saved.' : 'Album created.');
      load();
    } catch { toast.error("Couldn't save the album. Check your connection.", { action: { label: 'Try again', onClick: () => { void handleSave(); } } }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (album: CompletedTrip) => {
    const impact = await getCompletedTripDeletionImpact(album.id).catch(() => null);
    const parts: string[] = [];
    if (impact) {
      if (impact.enquiries > 0) parts.push(`${impact.enquiries} ${impact.enquiries === 1 ? 'enquiry' : 'enquiries'}`);
      if (impact.waitlist > 0) parts.push(`${impact.waitlist} waitlist ${impact.waitlist === 1 ? 'entry' : 'entries'}`);
      if (impact.photos > 0) parts.push(`${impact.photos} ${impact.photos === 1 ? 'photo' : 'photos'}`);
    }
    const message = parts.length
      ? `Deleting "${album.title}" also permanently removes ${parts.join(', ')} linked to it. This cannot be undone.`
      : `This will permanently delete "${album.title}". This cannot be undone.`;
    if (!(await confirm({ title: 'Delete this album?', message, confirmLabel: 'Delete everything' }))) return;
    await deleteCompletedTripCascade(album);
    load();
  };

  const togglePublish = async (album: CompletedTrip) => {
    await updateCompletedTrip(album.id, { is_published: !album.is_published });
    load();
  };

  // Deletes photos uploaded in the pop-up that were never saved.
  const dropUnsavedUploads = () => {
    const currentUrls = collectAlbumFormUrls(form);
    const initial = initialModalUrlsRef.current;
    for (const url of currentUrls) {
      if (!initial.has(url) && isStorageUrl(url)) {
        deleteImageByUrl(STORAGE_BUCKET, url).catch(() => {});
      }
    }
    initialModalUrlsRef.current = new Set();
    discardDraft(ALBUM_DRAFT_KEY);
  };

  const closeModal = () => {
    modalSessionRef.current += 1;
    setModalOpen(false);
    dropUnsavedUploads();
  };

  // Live, as the admin types — recomputed on every render so a
  // title+batch clash shows up immediately instead of only behind an
  // alert() after Save.
  const duplicateAlbum = findDuplicateAlbum(form, albums, editing?.id);

  // List filters (search + status) — they only change what is shown.
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const isFiltered = query.trim() !== '' || statusFilter !== 'all';
  const q = query.trim().toLowerCase();
  const visibleAlbums = albums.filter(a =>
    (statusFilter === 'all' || (statusFilter === 'published') === a.is_published) &&
    (q === '' || `${a.title} ${a.destination ?? ''} ${a.batch ?? ''}`.toLowerCase().includes(q)),
  );
  const publishedCount = albums.filter(a => a.is_published).length;
  const clearFilters = () => { setQuery(''); setStatusFilter('all'); };

  // Previous / next inside the edit pop-up, in the order of the list behind it.
  const position = editing ? visibleAlbums.findIndex(a => a.id === editing.id) : -1;
  const bodyRef = useRef<HTMLDivElement>(null);

  const changed = !!baseline && stableStringify(form) !== stableStringify(baseline);

  // The dropdown follows the list's filters, but always includes the album that is open.
  const pickerAlbums = editing && position < 0 ? [editing, ...visibleAlbums] : visibleAlbums;

  const switchAlbum = async (album: CompletedTrip) => {
    if (changed && !(await confirm({ title: 'Discard unsaved changes?', message: `Your changes to "${form.title || 'this album'}" haven't been saved.`, confirmLabel: 'Discard changes' }))) return;
    dropUnsavedUploads();
    openEdit(album);
    bodyRef.current?.scrollTo({ top: 0 });
  };

  // An upload can finish after the admin has moved to another album: that photo must not land there.
  const openAlbumRef = useRef<string | null>(null);
  useEffect(() => { openAlbumRef.current = editing?.id ?? null; }, [editing]);
  const uploadOwner = editing?.id ?? null;
  const stillOpen = (urls: string[]) => {
    if (openAlbumRef.current === uploadOwner) return true;
    const known = new Set(albums.flatMap(a => [a.cover_image, ...(a.gallery_images || [])]));
    urls.filter(u => u && !known.has(u) && isStorageUrl(u)).forEach(u => { deleteImageByUrl(STORAGE_BUCKET, u).catch(() => {}); });
    return false;
  };

  return (
    <AdminLayout title="Completed Trips" scrollRestorationReady={!loading}>
      <div className="space-y-6">
        {heldDraft && (
          <DraftConflictNotice
            subject={`the album "${heldDraft.form.title || 'New album'}"`}
            onRestore={() => { openFromDraft(heldDraft.recordId, heldDraft.form, heldDraft.baseline); setHeldDraft(null); }}
            onDiscard={() => { discardDraft(ALBUM_DRAFT_KEY); setHeldDraft(null); }}
          />
        )}
        <div className="flex justify-between items-center">
          <p className="text-dark-muted">{isFiltered ? `${visibleAlbums.length} of ${albums.length} albums` : `${albums.length} albums`}</p>
          <div className="hidden sm:block">
            <Button variant="primary" size="sm" onClick={openCreate}><Plus size={16} aria-hidden="true" /> Add Album</Button>
          </div>
        </div>
        <AddFab onClick={openCreate} label="Add album" />

        {albums.length > 1 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search albums by name, destination or batch"
                aria-label="Search albums"
                className="w-full bg-white rounded-lg shadow-card pl-9 pr-9 py-2.5 text-sm text-dark placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-dark-muted hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[36px] min-w-[36px]">
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className={pillGroup} role="group" aria-label="Filter by status">
              {([
                ['all', `All ${albums.length}`],
                ['published', `${publishedCount} Published`],
                ['draft', `${albums.length - publishedCount} Draft`],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                  className={pillBtn(statusFilter === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <ListSkeleton rows={4} />
        ) : loadError && albums.length === 0 ? (
          <LoadErrorState what="the completed trips" onRetry={retryLoad} />
        ) : visibleAlbums.length === 0 && isFiltered ? (
          <div className="text-center py-12 bg-white rounded-lg shadow-card">
            <p className="text-dark-muted mb-3">No albums match your filters.</p>
            <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
          </div>
        ) : (
          <>
            {/* Mobile (below sm): a card per album — the desktop table's
                hidden md/lg columns (destination, date, participants,
                photos) meant a phone was left with only a cramped
                title/status/actions row, so this gives every field room to
                breathe instead. Same pattern as AdminTripLeaders. */}
            <div className="sm:hidden space-y-3">
              {visibleAlbums.map(album => (
                <motion.div
                  key={album.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-white rounded-lg shadow-card p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {album.cover_image ? (
                        <img src={album.cover_image} alt={album.title} className="w-12 h-12 rounded-md object-cover flex-shrink-0" loading="lazy" decoding="async" />
                      ) : (
                        <div className="w-12 h-12 rounded-md bg-background-warm flex-shrink-0" />
                      )}
                      <div className="min-w-0">
                        <button
                          onClick={() => setViewing(album)}
                          className="text-sm font-medium text-dark text-left leading-snug w-full line-clamp-2 break-words hover:text-primary hover:underline underline-offset-2 block outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-h-[44px] sm:min-h-[36px]"
                          aria-label={`View details for ${album.title}`}
                        >
                          {album.title}
                        </button>
                        <p className="text-xs text-dark-muted truncate">{album.destination}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 text-2xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${album.is_published ? 'bg-success-bg text-success-fg' : 'bg-background-warm text-dark-muted'}`}>
                      {album.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {album.batch && (
                      <span className="text-xs font-button font-medium text-primary bg-background-warm px-2 py-0.5 rounded-md whitespace-nowrap">
                        {formatBatchLabel(album.batch)}
                      </span>
                    )}
                    <span className="text-xs text-dark-muted whitespace-nowrap">{formatDate(album.trip_date, { month: 'long', year: 'numeric' })}</span>
                    <span className="text-xs text-dark-muted whitespace-nowrap">{album.participants} participants</span>
                    <span className="text-xs text-dark-muted whitespace-nowrap">{album.gallery_images?.length || 0} photos</span>
                  </div>

                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-background-warm">
                    <button
                      onClick={() => togglePublish(album)}
                      aria-pressed={album.is_published}
                      aria-label={album.is_published ? `Unpublish ${album.title}` : `Publish ${album.title}`}
                      className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"
                    >
                      {album.is_published ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                    <button onClick={() => openEdit(album)} aria-label={`Edit ${album.title}`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><Edit2 size={16} aria-hidden="true" /></button>
                    <button onClick={() => handleDelete(album)} aria-label={`Delete ${album.title}`} className="p-2 rounded-full hover:bg-primary/5 text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Desktop (sm and up): the full table. */}
            <div className="hidden sm:block bg-white rounded-lg shadow-card overflow-hidden">
              <div className="overflow-x-auto scrollbar-hide">
                <table className="w-full text-sm">
                  <thead className="bg-background-warm text-dark font-medium">
                    <tr>
                      <th className="px-4 py-4 text-left">Album</th>
                      <th className="px-4 py-4 text-left hidden md:table-cell">Destination</th>
                      <th className="px-4 py-4 text-left hidden md:table-cell">Date</th>
                      <th className="px-3 py-4 text-left hidden xl:table-cell">Participants</th>
                      <th className="px-3 py-4 text-left hidden xl:table-cell">Photos</th>
                      <th className="px-2 py-4 text-center whitespace-nowrap">Status</th>
                      <th className="px-3 py-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-warm">
                    {visibleAlbums.map(album => (
                      <motion.tr key={album.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-background/50">
                        <td className="px-4 py-4 font-medium text-dark max-w-[150px] sm:max-w-none">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              onClick={() => setViewing(album)}
                              className="text-left break-words line-clamp-2 hover:text-primary hover:underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center min-h-[44px] sm:min-h-[36px] rounded-md"
                              aria-label={`View details for ${album.title}`}
                            >
                              {album.title}
                            </button>
                            {album.batch && (
                              <span className="shrink-0 text-xs font-button font-medium text-primary bg-background-warm px-2 py-0.5 rounded-md whitespace-nowrap">
                                <span className="sm:hidden">{formatBatchShortLabel(album.batch)}</span>
                                <span className="hidden sm:inline">{formatBatchLabel(album.batch)}</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-dark-muted hidden md:table-cell">
                          <div className="max-w-[10rem] xl:max-w-[14rem] truncate" title={album.destination}>{album.destination}</div>
                        </td>
                        <td className="px-4 py-4 text-dark-muted hidden md:table-cell whitespace-nowrap">{formatDate(album.trip_date, { month: 'short', year: 'numeric' })}</td>
                        <td className="px-3 py-4 text-dark-muted hidden xl:table-cell">{album.participants}</td>
                        <td className="px-3 py-4 text-dark-muted hidden xl:table-cell">{album.gallery_images?.length || 0}</td>
                        <td className="px-2 py-4 text-center">
                          <span className={`text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${album.is_published ? 'bg-success-bg text-success-fg' : 'bg-background-warm text-dark-muted'}`}>
                            {album.is_published ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="pl-4 pr-3 py-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => togglePublish(album)}
                              aria-pressed={album.is_published}
                              aria-label={album.is_published ? `Unpublish ${album.title}` : `Publish ${album.title}`}
                              className="p-1.5 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"
                            >
                              {album.is_published ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                            </button>
                            <button onClick={() => openEdit(album)} aria-label={`Edit ${album.title}`} className="p-1.5 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><Edit2 size={15} aria-hidden="true" /></button>
                            <button onClick={() => handleDelete(album)} aria-label={`Delete ${album.title}`} className="p-1.5 rounded-full hover:bg-primary/5 text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><Trash2 size={15} aria-hidden="true" /></button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit Album' : 'Add Album'}
        size="2xl"
        compactHeader
        bodyRef={bodyRef}
        footer={(
        <div className="flex gap-3 sm:justify-end">
          <Button variant="outline" size="md" className="flex-1 sm:flex-none max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={closeModal}>{editing && !changed ? 'Close' : 'Cancel'}</Button>
          <Button
            variant="primary"
            size="md"
            className="flex-1 sm:flex-none max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]"
            onClick={handleSave}
            loading={saving}
            disabled={!!duplicateAlbum}
            title={duplicateAlbum ? 'Fix the highlighted fields before saving' : undefined}
          >
            {editing ? 'Save Changes' : 'Create Album'}
          </Button>
        </div>
        )}
        headerContent={editing && pickerAlbums.length > 1 ? (
          <div className="flex items-center justify-end gap-1 w-full min-w-0">
            <div className="flex-1 min-w-0 max-w-xs">
              <Select
                value={editing.id}
                onChange={id => {
                  const next = pickerAlbums.find(a => a.id === id);
                  if (next && next.id !== editing.id) void switchAlbum(next);
                }}
                options={pickerAlbums.map(a => ({ value: a.id, label: a.batch ? `${a.title} (${formatBatchLabel(a.batch)})` : a.title }))}
                disabled={saving}
                title="Select trip"
              />
            </div>
            <button
              type="button"
              onClick={() => void switchAlbum(visibleAlbums[position - 1])}
              disabled={saving || position <= 0}
              aria-label="Previous album"
              className="p-2.5 rounded-full text-dark-muted hover:bg-background hover:text-dark transition-colors disabled:opacity-30 disabled:pointer-events-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"
            >
              <CaretLeft size={18} aria-hidden="true" />
            </button>
            <span className="text-xs text-dark-muted tabular-nums whitespace-nowrap" aria-live="polite">{position >= 0 ? `${position + 1} of ${visibleAlbums.length}` : ''}</span>
            <button
              type="button"
              onClick={() => void switchAlbum(visibleAlbums[position + 1])}
              disabled={saving || position < 0 || position === visibleAlbums.length - 1}
              aria-label="Next album"
              className="p-2.5 rounded-full text-dark-muted hover:bg-background hover:text-dark transition-colors disabled:opacity-30 disabled:pointer-events-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"
            >
              <CaretRight size={18} aria-hidden="true" />
            </button>
          </div>
        ) : undefined}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="album-title" className="block text-sm font-medium text-dark mb-1">Album Title *</label>
            <input
              id="album-title"
              value={form.title}
              onChange={e => { setForm(f => ({ ...f, title: e.target.value })); setErrors(err => ({ ...err, title: undefined })); }}
              className={`${inputClass} ${errors.title ? '!border-danger-border' : ''}`}
              placeholder="e.g. Magical Meghalaya"
            />
            {errors.title && <p role="alert" className="text-xs text-danger-fg mt-1">{errors.title}</p>}
          </div>
          <div>
            <label htmlFor="album-trip-date" className="block text-sm font-medium text-dark mb-1">Trip Date *</label>
            <DatePicker
              id="album-trip-date"
              value={form.trip_date}
              onChange={trip_date => { setForm(f => ({ ...f, trip_date })); setErrors(err => ({ ...err, trip_date: undefined })); }}
              className={errors.trip_date ? '!border-danger-border' : ''}
            />
            {errors.trip_date && <p role="alert" className="text-xs text-danger-fg mt-1">{errors.trip_date}</p>}
          </div>
          <div>
            <label htmlFor="album-destination" className="block text-sm font-medium text-dark mb-1">Destination *</label>
            <div className="flex gap-2">
              <input
                id="album-destination"
                value={form.destination}
                onChange={e => { setForm(f => ({ ...f, destination: e.target.value })); setErrors(err => ({ ...err, destination: undefined })); }}
                className={`${inputClass} ${errors.destination ? '!border-danger-border' : ''}`}
              />
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.destination)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={e => { if (!form.destination.trim()) e.preventDefault(); }}
                className="shrink-0 flex items-center gap-1.5 px-3 rounded-md border-2 border-background-warm bg-background text-dark text-sm font-medium hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
                title="Opens Google Maps in a new tab, already searching for this"
              >
                Find on Maps ↗
              </a>
            </div>
            {errors.destination && <p role="alert" className="text-xs text-danger-fg mt-1">{errors.destination}</p>}
          </div>
          <div>
            <label htmlFor="album-map-url" className="block text-sm font-medium text-dark mb-1">Destination - Google Maps Link</label>
            <input
              id="album-map-url"
              value={form.map_url}
              onChange={e => setForm(f => ({ ...f, map_url: e.target.value }))}
              className={inputClass}
              placeholder="Paste the link here"
            />
            <p className="text-xs text-dark-muted mt-1.5">
              Optional. On Google Maps: confirm the pin → <span className="font-medium text-dark">Share</span> → <span className="font-medium text-dark">Copy link</span> → paste here. Without it, the album page searches the destination by text.
              {form.map_url.trim() && (
                <>
                  {' '}
                  <a href={safeHref(form.map_url)} target="_blank" rel="noopener noreferrer" className="text-primary font-medium hover:underline">
                    Open this link ↗
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="md:col-span-2 lg:col-span-1 grid grid-cols-2 gap-4 content-start">
            <div>
              <label htmlFor="album-batch" className="block text-sm font-medium text-dark mb-1">Batch (optional)</label>
              <input id="album-batch" value={form.batch} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} className={`${inputClass} ${duplicateAlbum ? '!border-danger-border' : ''}`} placeholder="e.g. 1 (shows as 'Batch 1')" />
              <p className="text-xs text-dark-muted mt-1">Use when the same trip ran in more than one batch.</p>
              {duplicateAlbum && (
                <p role="alert" className="text-xs text-danger-fg mt-1">
                  An album with this title already exists{form.batch.trim() ? ' for this batch' : ''}. Use a different batch, or change the title.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="album-participants" className="block text-sm font-medium text-dark mb-1">Participants</label>
              <input id="album-participants" type="number" value={form.participants} onChange={e => setForm(f => ({ ...f, participants: +e.target.value }))} className={inputClass} aria-describedby="album-participants-hint" />
              <p id="album-participants-hint" className="text-xs text-dark-muted mt-1">Number of travelers on this trip.</p>
            </div>
          </div>
          <div>
            <ImageUploadField
              key={uploadOwner ?? 'new'}
              label="Cover Image"
              value={form.cover_image}
              onChange={url => { if (stillOpen([url])) setForm(f => ({ ...f, cover_image: url })); }}
              bucket={STORAGE_BUCKET}
              pathPrefix="album-covers"
              fileNamePrefix={editing ? editing.slug : (slugify(form.title) || undefined)}
              maxSizeBytes={COVER_IMAGE_TARGET_SIZE_BYTES}
              hint="Wide landscape, min 1600×1200px. Shown as the album hero banner."
            />
          </div>
          <div className="md:col-span-2">
            <MultiImageUploadField
              key={uploadOwner ?? 'new'}
              label="Album Photos"
              value={form.gallery_images}
              onChange={urls => { if (stillOpen(urls)) setForm(f => ({ ...f, gallery_images: urls })); }}
              bucket={STORAGE_BUCKET}
              // Folder name is the album's slug (e.g. "attapadi") rather than
              // its UUID, so storage stays human-readable. For an existing
              // album we use its saved slug; for a brand-new one (not saved
              // yet, so no slug exists) we derive one live from the title
              // being typed, falling back to "new" only if the title is
              // still empty.
              pathPrefix={`albums/${editing ? editing.slug : (slugify(form.title) || 'new')}`}
              hint="Any orientation, min 800px on the shortest side. Shown uncropped in a grid."
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label htmlFor="album-description" className="block text-sm font-medium text-dark mb-1">Description *</label>
            <textarea
              id="album-description"
              value={form.description}
              onChange={e => { setForm(f => ({ ...f, description: e.target.value })); setErrors(err => ({ ...err, description: undefined })); }}
              rows={3}
              className={`${inputClass} resize-none ${errors.description ? '!border-danger-border' : ''}`}
            />
            {errors.description && <p role="alert" className="text-xs text-danger-fg mt-1">{errors.description}</p>}
          </div>
          <div className="md:col-span-2 lg:col-span-3 flex items-center gap-3">
            <input type="checkbox" id="pub" checked={form.is_published} onChange={e => setForm(f => ({ ...f, is_published: e.target.checked }))} className="w-4 h-4 accent-primary" />
            <label htmlFor="pub" className="text-sm font-medium text-dark">Publish immediately</label>
            <span className="text-xs text-dark-muted">Leave unchecked to save as a draft.</span>
          </div>
        </div>
      </Modal>

      {/* View-only details popup — no editable fields, just a clean read-out */}
      <Modal isOpen={!!viewing} onClose={() => setViewing(null)} title={viewing?.title || 'Album Details'} size="lg">
        {viewing && (
          <div className="space-y-5">
            {viewing.cover_image && (
              <img src={viewing.cover_image} alt={viewing.title} className="w-full h-48 object-cover rounded-md" loading="lazy" decoding="async" />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${viewing.is_published ? 'bg-success-bg text-success-fg' : 'bg-background-warm text-dark-muted'}`}>
                {viewing.is_published ? 'Published' : 'Draft'}
              </span>
              {viewing.batch && (
                <span className="text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap bg-background-warm text-dark-muted">
                  {formatBatchLabel(viewing.batch)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-dark-muted mb-0.5">Destination</p>
                <p className="text-dark">{viewing.destination}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-dark-muted mb-0.5">Trip Date</p>
                <p className="text-dark">{formatDate(viewing.trip_date, { month: 'long', year: 'numeric' })}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-dark-muted mb-0.5">Participants</p>
                <p className="text-dark">{viewing.participants}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-dark-muted mb-0.5">Photos</p>
                <p className="text-dark">{viewing.gallery_images?.length || 0}</p>
              </div>
            </div>

            {viewing.description && (
              <div>
                <p className="text-xs font-medium text-dark-muted mb-1">Description</p>
                <p className="text-sm text-dark whitespace-pre-line">{viewing.description}</p>
              </div>
            )}

            {viewing.gallery_images?.length > 0 && (
              <div>
                <p className="text-xs font-medium text-dark-muted mb-1">Gallery ({viewing.gallery_images.length})</p>
                <div className="grid grid-cols-4 gap-2">
                  {viewing.gallery_images.slice(0, 8).map((url, i) => (
                    <img key={i} src={url} alt="" className="w-full h-16 object-cover rounded-md" loading="lazy" decoding="async" />
                  ))}
                </div>
              </div>
            )}

            {(viewing.original_itinerary?.length || viewing.original_highlight_cards?.length || viewing.original_highlights?.length
              || viewing.original_included_items?.length || viewing.original_included?.length || viewing.original_not_included?.length) ? (
              <details className="group">
                <summary className="text-xs font-medium text-dark-muted mb-1 cursor-pointer select-none list-none flex items-center gap-1">
                  <span className="transition-transform group-open:rotate-90">▶</span> Original Trip Plan
                  <span className="text-dark-muted/75 font-normal">(from Upcoming Trips; admin reference only)</span>
                </summary>
                <div className="mt-2 bg-background rounded-md p-3 max-h-80 overflow-y-auto app-scroll space-y-4">
                  {viewing.original_highlight_cards?.length ? (
                    <div>
                      <p className="text-xs font-medium text-dark-muted mb-1">Highlights</p>
                      <div className="flex flex-wrap gap-1.5">
                        {viewing.original_highlight_cards.map((h, i) => (
                          <span key={i} className="text-xs bg-white text-dark px-2 py-1 rounded-md">{h.icon ? `${h.icon} ` : ''}{h.heading}</span>
                        ))}
                      </div>
                    </div>
                  ) : viewing.original_highlights?.length ? (
                    <div>
                      <p className="text-xs font-medium text-dark-muted mb-1">Highlights</p>
                      <div className="flex flex-wrap gap-1.5">
                        {viewing.original_highlights.map((h, i) => (
                          <span key={i} className="text-xs bg-white text-dark px-2 py-1 rounded-md">{h}</span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {viewing.original_itinerary?.length ? (
                    <div>
                      <p className="text-xs font-medium text-dark-muted mb-1">Itinerary</p>
                      <div className="space-y-2">
                        {viewing.original_itinerary.map((d, i) => (
                          <div key={i} className="text-sm">
                            <p className="font-medium text-dark">Day {d.day || i + 1}: {d.title}</p>
                            {d.description && <p className="text-dark-muted text-xs mt-0.5">{d.description}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {(viewing.original_included_items?.length || viewing.original_included?.length || viewing.original_not_included?.length) ? (
                    <div className="grid grid-cols-2 gap-4">
                      {viewing.original_included_items?.length ? (
                        <div>
                          <p className="text-xs font-medium text-dark-muted mb-1">What's Included</p>
                          <ul className="text-sm text-dark list-disc list-inside space-y-0.5">
                            {viewing.original_included_items.map((item, i) => <li key={i}>{item.icon ? `${item.icon} ` : ''}{item.description}</li>)}
                          </ul>
                        </div>
                      ) : viewing.original_included?.length ? (
                        <div>
                          <p className="text-xs font-medium text-dark-muted mb-1">What's Included</p>
                          <ul className="text-sm text-dark list-disc list-inside space-y-0.5">
                            {viewing.original_included.map((item, i) => <li key={i}>{item}</li>)}
                          </ul>
                        </div>
                      ) : null}
                      {viewing.original_not_included?.length ? (
                        <div>
                          <p className="text-xs font-medium text-dark-muted mb-1">Not Included</p>
                          <ul className="text-sm text-dark list-disc list-inside space-y-0.5">
                            {viewing.original_not_included.map((item, i) => <li key={i}>{item}</li>)}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </details>
            ) : null}

            <div className="flex gap-3 pt-2 border-t border-background-warm">
              <Button
                variant="primary"
                size="md"
                className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]"
                onClick={() => { const a = viewing; setViewing(null); openEdit(a); }}
              >
                Edit Album
              </Button>
              <Button variant="outline" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={() => setViewing(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
