import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle, DownloadSimple, Envelope, Phone } from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import SectionTitle from '../../components/ui/SectionTitle';
import { COLORS_BASE as C } from '../../utils/pdf/shared';
import { getCompletedTrips } from '../../services/api/trips';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_E164, SITE_ORIGIN } from '../../constants/site';
import { formatDateRange } from '../../utils/utils-index';
import { PARENTS_POINTS } from '../../utils/parentsInfo';
import type { UpcomingTrip } from '../../types/types-index';

export default function TripParentsSection({ trip }: { trip: UpcomingTrip }) {
  const ref = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  const [past, setPast] = useState('');
  const confidence = (trip.confidence_items ?? []).map(i => i.description);
  const points = [...PARENTS_POINTS, ...confidence];

  useEffect(() => {
    getCompletedTrips().then(rows => setPast(rows.map(r => r.title).join(', '))).catch(() => { /* the list is optional */ });
  }, []);
  const visible = hash === '#parents';
  useEffect(() => {
    if (!visible) return;
    // A short wait lets the content above settle before scrolling.
    const timer = setTimeout(() => ref.current?.scrollIntoView(), 400);
    return () => clearTimeout(timer);
  }, [visible]);

  const download = async () => {
    const [{ jsPDF }, { PARISIENNE_FONT_BASE64 }] = await Promise.all([import('jspdf'), import('../../utils/parisienneFont')]);
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.addFileToVFS('Parisienne-Regular.ttf', PARISIENNE_FONT_BASE64);
    doc.addFont('Parisienne-Regular.ttf', 'Parisienne', 'normal');
    // The built-in PDF font has Latin characters only, so emoji and other symbols are dropped.
    const clean = (t: string) => t.replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D]/g, '').trim();
    const page = () => { doc.setFillColor(...C.cream).rect(0, 0, 595, 842, 'F'); };
    let y = 175;
    const room = (h: number) => { if (y + h > 790) { doc.addPage(); page(); y = 56; } };
    const lines = (t: string, width: number, size: number) => {
      doc.setFont('helvetica', 'normal').setFontSize(size);
      return doc.splitTextToSize(clean(t), width) as string[];
    };

    page();
    doc.setFillColor(...C.primary).rect(0, 0, 595, 135, 'F');
    doc.setTextColor(...C.white).setFont('Parisienne', 'normal').setFontSize(30).text('Ulaa', 48, 46);
    doc.setFont('helvetica', 'bold').setFontSize(22).text('For parents and family', 48, 84);
    doc.setFont('helvetica', 'normal').setFontSize(11).text(clean(`${trip.title}  |  ${formatDateRange(trip.start_date, trip.end_date)}`), 48, 108);

    for (const point of points) {
      const text = lines(point, 455, 11);
      const h = text.length * 15 + 18;
      room(h);
      doc.setFillColor(...C.backgroundWarm).roundedRect(48, y, 499, h, 8, 8, 'F');
      doc.setFillColor(...C.primary).circle(66, y + h / 2, 3.5, 'F');
      doc.setTextColor(...C.dark).text(text, 80, y + 20);
      y += h + 8;
    }
    if (past) {
      const text = lines(past, 499, 11);
      room(40 + text.length * 15);
      doc.setTextColor(...C.primary).setFont('Parisienne', 'normal').setFontSize(22).text('Our past trips', 48, y + 24);
      doc.setTextColor(...C.darkMuted).setFont('helvetica', 'normal').setFontSize(11).text(text, 48, y + 44);
      y += 44 + text.length * 15;
    }
    room(90);
    doc.setDrawColor(...C.grayLine).line(48, y + 10, 547, y + 10);
    doc.setTextColor(...C.primary).setFont('Parisienne', 'normal').setFontSize(22).text('Talk to us', 48, y + 38);
    doc.setTextColor(...C.dark).setFont('helvetica', 'normal').setFontSize(11);
    doc.text(`Phone / WhatsApp: ${CONTACT_PHONE_DISPLAY}   |   ${CONTACT_EMAIL}`, 48, y + 58);
    doc.text(`${SITE_ORIGIN}/trips/${trip.slug}`, 48, y + 74);
    doc.save('Ulaa-parents-note.pdf');
  };

  if (!visible) return null;
  const contact = 'inline-flex items-center gap-1.5 font-semibold text-primary break-all';
  return (
    <section id="parents" ref={ref} className="scroll-mt-44 my-8 bg-white rounded-lg shadow-warm-lg border border-background-warm p-5 py-6 sm:p-8">
      <SectionTitle variant="plain" align="left" label="Travel with peace of mind" title="For Parents and Family" titleClassName="mb-4" />
      <ul className="grid gap-2 sm:grid-cols-2">
        {points.map(p => (
          <li key={p} className="flex items-center gap-2 rounded-lg bg-background-warm/60 px-3 py-2.5 text-body font-medium leading-snug text-dark">
            <CheckCircle size={18} weight="fill" aria-hidden="true" className="shrink-0 text-primary" />{p}
          </li>
        ))}
      </ul>
      {past && <p className="mt-4 text-body leading-relaxed text-dark-muted"><span className="font-semibold text-dark">Our past trips:</span> {past}</p>}
      <div className="mt-4 pt-4 border-t border-background-warm flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <a className={contact} href={`tel:${CONTACT_PHONE_E164}`}><Phone size={16} className="shrink-0 text-contact-phone" aria-hidden="true" />{CONTACT_PHONE_DISPLAY}</a>
          <a className={contact} href={`mailto:${CONTACT_EMAIL}`}><Envelope size={16} className="shrink-0 text-contact-mail" aria-hidden="true" />{CONTACT_EMAIL}</a>
        </div>
        <Button variant="outline" size="sm" onClick={() => void download()}><DownloadSimple size={16} aria-hidden="true" /> Download parents note</Button>
      </div>
    </section>
  );
}
