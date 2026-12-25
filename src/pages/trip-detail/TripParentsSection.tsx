import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Button from '../../components/ui/Button';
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
  useEffect(() => {
    if (hash === '#parents') ref.current?.scrollIntoView();
  }, [hash]);

  const download = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 56;
    const write = (text: string, size = 11, bold = false) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
      // The built-in PDF font has Latin characters only, so emoji and other symbols are dropped.
      const clean = text.replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D]/g, '').trim();
      for (const line of doc.splitTextToSize(clean, 483) as string[]) {
        if (y > 790) { doc.addPage(); y = 56; }
        doc.text(line, 56, y);
        y += size * 1.45;
      }
      y += 6;
    };
    write('For parents and family', 20, true);
    write(`${trip.title} | ${formatDateRange(trip.start_date, trip.end_date)}`, 12, true);
    points.forEach(p => write(`• ${p}`.replace('•', '-')));
    if (past) write(`Our past trips: ${past}`);
    write('Talk to us', 13, true);
    write(`Phone / WhatsApp: ${CONTACT_PHONE_DISPLAY}`);
    write(`Email: ${CONTACT_EMAIL}`);
    write(`${SITE_ORIGIN}/trips/${trip.slug}`);
    doc.save('Ulaa-parents-note.pdf');
  };

  return (
    <section id="parents" ref={ref} className="scroll-mt-24 my-8 rounded-lg bg-white p-5 sm:p-6 shadow-card">
      <h2 className="font-display text-xl font-bold text-dark">For parents and family</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-dark-muted">
        {points.map(p => <li key={p}>{p}</li>)}
      </ul>
      {past && <p className="mt-3 text-sm text-dark-muted"><span className="font-semibold text-dark">Our past trips:</span> {past}</p>}
      <p className="mt-3 text-sm text-dark-muted">
        Talk to us: <a className="text-primary font-semibold" href={`tel:${CONTACT_PHONE_E164}`}>{CONTACT_PHONE_DISPLAY}</a> · <a className="text-primary font-semibold break-all" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
      <Button variant="outline" size="sm" className="mt-4" onClick={() => void download()}>Download parents note</Button>
    </section>
  );
}
