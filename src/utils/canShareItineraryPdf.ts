// Kept apart from tripItineraryPdf so the trip page can ask this without loading jsPDF.
/** True only when the browser can actually hand a file to the native OS
 *  share sheet (iOS Safari 15+, Chrome/Android, some desktop browsers with
 *  a registered share target). Most desktop browsers return false here —
 *  callers should treat that as "just download, no sharing option to offer". */
export function canShareItineraryPdf(): boolean {
  if (typeof navigator === 'undefined' || !navigator.canShare) return false;
  try {
    const probe = new File([''], 'probe.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}
