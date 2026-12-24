import { SealCheck as BadgeCheck } from '@phosphor-icons/react';
import type { PdfCtx } from './context';
import type { RGB, PdfTrip } from './shared';
import type { ButtonLabelsConfig } from '../../../types/types-index';
import { BRAND, MARGIN, PAGE_W, PAGE_H, COLORS, money, heroMoneyRupee, rgbToHex, loadCoverCroppedImage } from './shared';
import { formatDateRange, formatDate, getActivePrice, earlyBirdSeatsLabelWhenLow, getStrikeThroughPrice, publicSeatsLeft, formatDuration } from '../../utils-index';
import { withBasicPricing } from '../../tripOptions';
import { sanitizeForPdf } from '../../pdfText';

import { RESPONSE_TIME } from '../../../constants/site';

// Deep-terracotta panel palette (the site's primary-900 / primary-800 / amber
// tints) used for the "Your trip captain" half of the slide.
const DEEP: RGB = [74, 39, 16];
const DEEP_SOFT: RGB = [107, 55, 24];
const ON_DEEP: RGB = [242, 235, 224];
const AMBER_SOFT: RGB = [244, 205, 152];
const AMBER_EYEBROW: RGB = [235, 178, 101];

/** Renders "Trip Leader & Booking" as a two-tone editorial split: a deep
 *  terracotta panel on the left holding the trip leader (photo ring, name,
 *  full bio) and a clean typographic booking column on the right (price,
 *  hairline trip facts, one CTA, a single contact line). */
export async function renderTripLeaderAndBooking(ctx: PdfCtx, trip: PdfTrip, buttonLabels: ButtonLabelsConfig): Promise<void> {
  const { doc, setFill, setText, setDraw, newSlide, clampLines, icons, drawLucideIcon, drawArrowRight, drawMixedLine } = ctx;

  newSlide();

  const TOP = 100;
  const PANEL_W = 440;
  const PANEL_PAD = 40;

  /** Small letter-spaced uppercase label ("YOUR TRIP CAPTAIN"). */
  function eyebrow(label: string, x: number, y: number, color: RGB) {
    setText(color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(label.toUpperCase(), x, y, { charSpace: 1.2 });
  }

  // ===========================================================================
  // LEFT — deep panel: Your trip captain
  // ===========================================================================
  setFill(DEEP);
  doc.rect(0, 0, PANEL_W, PAGE_H, 'F');

  const photoD = 112;
  const photoX = PANEL_PAD + 4;
  const photoY = TOP;
  const textX = photoX + photoD + 22;
  const textW = PANEL_W - PANEL_PAD - textX;
  const bioW = PANEL_W - photoX - PANEL_PAD;

  const founder = trip.trip_leader;
  if (founder && (founder.name || founder.photo)) {
    let photoDrawn = false;
    if (founder.photo) {
      const cropped = await loadCoverCroppedImage(founder.photo, photoD, photoD, photoD / 2, rgbToHex(DEEP));
      if (cropped) {
        try {
          doc.addImage(cropped, 'JPEG', photoX, photoY, photoD, photoD);
          photoDrawn = true;
        } catch {
          photoDrawn = false;
        }
      }
    }
    const pcx = photoX + photoD / 2;
    const pcy = photoY + photoD / 2;
    if (!photoDrawn) {
      setFill(DEEP_SOFT);
      doc.circle(pcx, pcy, photoD / 2, 'F');
      setText(AMBER_SOFT);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(40);
      doc.text((founder.name || '?').charAt(0).toUpperCase(), pcx, pcy + 14, { align: 'center' });
    }
    // Gap ring in the panel colour, then a gold ring just outside it.
    setDraw(DEEP);
    doc.setLineWidth(4);
    doc.circle(pcx, pcy, photoD / 2, 'S');
    setDraw(COLORS.gold);
    doc.setLineWidth(2.5);
    doc.circle(pcx, pcy, photoD / 2 + 3, 'S');

    eyebrow('Your trip captain', textX, photoY + 20, AMBER_EYEBROW);
    let ny = photoY + 50;
    setText(COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    const nameLines = clampLines(founder.name || '', textW, 2);
    doc.text(nameLines, textX, ny);
    ny += (nameLines.length - 1) * 25 + 20;
    setText(AMBER_SOFT);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(founder.designation || 'Trip Leader', textX, ny);

    // Short gold rule, then the full bio at a comfortable reading size.
    const ruleY = photoY + photoD + 28;
    setDraw(COLORS.gold);
    doc.setLineWidth(2);
    doc.line(photoX, ruleY, photoX + 36, ruleY);

    const paragraphs = (founder.description || '').split(/\n+/).map(p => p.trim()).filter(Boolean);
    const bioFont = 11.5;
    const lineH = 18;
    const paraGap = 8;
    const bioTop = ruleY + 26;
    const bioBottom = 494;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(bioFont);
    const bioLines: { text: string; gapBefore: number }[] = [];
    paragraphs.forEach((para, pi) => {
      const lines: string[] = doc.splitTextToSize(para, bioW);
      lines.forEach((text, li) => bioLines.push({ text, gapBefore: li === 0 && pi > 0 ? paraGap : 0 }));
    });
    setText(ON_DEEP);
    let by = bioTop;
    for (let i = 0; i < bioLines.length; i++) {
      by += bioLines[i].gapBefore;
      if (by > bioBottom) break;
      const isLastFitting = by + lineH + (bioLines[i + 1]?.gapBefore ?? 0) > bioBottom && i < bioLines.length - 1;
      let text = bioLines[i].text;
      if (isLastFitting) {
        while (doc.getTextWidth(`${text}\u2026`) > bioW && text.includes(' ')) text = text.slice(0, text.lastIndexOf(' ')).trimEnd();
        text = `${text}\u2026`;
      }
      doc.text(text, photoX, by);
      by += lineH;
    }
  } else {
    eyebrow('Your trip captain', photoX, photoY + 20, AMBER_EYEBROW);
    setDraw(COLORS.gold);
    doc.setLineWidth(2);
    doc.line(photoX, photoY + 36, photoX + 36, photoY + 36);
    setText(ON_DEEP);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    doc.text('Trip leader details coming soon.', photoX, photoY + 66);
  }

  // ===========================================================================
  // RIGHT — booking column (typographic, no card shell)
  // ===========================================================================
  const RX = PANEL_W + 44;
  const RR = PAGE_W - MARGIN;
  const RW = RR - RX;
  const RCX = RX + RW / 2;

  eyebrow('Secure your spot', RX, TOP + 9, COLORS.primary);

  // Basic (first package) price when the trip has packages.
  const priced = withBasicPricing(trip);
  const { activePrice, isEarlyBird, deadlinePassed, isSpecialOffer } = getActivePrice(priced.price, priced.early_bird_price, priced.early_bird_deadline, priced.special_offer_price, priced.special_offer_date, priced.special_offer_end_date, priced.early_bird_seats, priced.early_bird_seats_taken);
  const strikeThroughPrice = getStrikeThroughPrice(activePrice, priced.price, isEarlyBird, trip.strike_through_price, isSpecialOffer);
  const remaining = publicSeatsLeft(trip.total_seats, trip.seats_booked, trip.waitlist_reserved || 0);
  const isFull = remaining === 0;
  const isAlmostFull = remaining > 0 && remaining <= 5;
  const remainingAfterAdvance =
    activePrice != null && trip.advance_amount != null ? Math.max(0, activePrice - trip.advance_amount) : null;

  let ry = TOP + 56;

  // Hero price (real ₹ via the embedded RupeeSans subset) + strike-through.
  if (activePrice != null) {
    const priceStr = heroMoneyRupee(activePrice);
    setText(COLORS.primary);
    doc.setFont('RupeeSans', 'bold');
    doc.setFontSize(38);
    doc.text(priceStr, RX, ry);
    const priceW = doc.getTextWidth(priceStr);
    if (strikeThroughPrice != null) {
      const strikeStr = heroMoneyRupee(strikeThroughPrice);
      const sx = RX + priceW + 12;
      setText(COLORS.darkMuted);
      doc.setFont('RupeeSans', 'normal');
      doc.setFontSize(14);
      doc.text(strikeStr, sx, ry);
      const strikeW = doc.getTextWidth(strikeStr);
      setDraw(COLORS.darkMuted);
      doc.setLineWidth(1);
      doc.line(sx, ry - 5, sx + strikeW, ry - 5);
    }
    ry += 20;
    setText(COLORS.darkMuted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('per person', RX, ry);
    ry += 18;

    const earlyNote = isEarlyBird
      ? (earlyBirdSeatsLabelWhenLow(priced) ?? (trip.early_bird_deadline ? `Offer ends ${formatDate(trip.early_bird_deadline, { day: 'numeric', month: 'long', year: 'numeric' })}` : null))
      : null;
    // A live named offer (e.g. Christmas): its name and last day, on its own line.
    if (isSpecialOffer) {
      const endDate = trip.special_offer_end_date || trip.special_offer_date;
      const offer = [
        sanitizeForPdf(trip.special_offer_name || 'Special Offer').trim(),
        endDate ? `Offer ends ${formatDate(endDate, { day: 'numeric', month: 'long', year: 'numeric' })}` : '',
      ].filter(Boolean).join('  |  ');
      setText(COLORS.primary);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const offerLines: string[] = clampLines(offer, RW, 2);
      doc.text(offerLines, RX, ry);
      ry += offerLines.length * 13 + 4;
    }
    const noteParts: string[] = [];
    if (strikeThroughPrice != null && activePrice != null) noteParts.push(`Save ${money(strikeThroughPrice - activePrice)}`);
    // Same "PLUS offer" as the website: saving against the regular price, when it differs from "Save".
    const plusOff = isSpecialOffer && !trip.hide_special_offer_promo && priced.price != null ? priced.price - activePrice : 0;
    if (plusOff > 0 && plusOff !== (strikeThroughPrice ?? 0) - activePrice) noteParts.push(`PLUS ${money(plusOff)} OFFER`);
    if (earlyNote) noteParts.push(earlyNote);
    if (noteParts.length) {
      const label = noteParts.join('  |  ');
      icons.clock(RX, ry + 1, 11, COLORS.primary);
      setText(COLORS.primary);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(label, RX + 16, ry);
      ry += 18;
    } else if (deadlinePassed) {
      setText(COLORS.darkMuted);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Early-bird offer has ended', RX, ry);
      ry += 18;
    }
  }

  // Availability notice (only when it needs attention).
  if (isFull) {
    setText(COLORS.red);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Sold out. Join the waitlist below.', RX, ry);
    ry += 18;
  } else if (isAlmostFull) {
    setText([180, 120, 20] as RGB);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(`Only ${remaining} seats left - almost full!`, RX, ry);
    ry += 18;
  }

  // Trip facts as hairline rows: muted label left, bold value right.
  ry += 6;
  const facts: { label: string; value: string; accent?: boolean }[] = [
    { label: 'Dates', value: formatDateRange(trip.start_date, trip.end_date) },
    { label: 'Duration', value: formatDuration(trip.duration) },
    { label: 'Group size', value: `Max ${trip.total_seats}` },
  ];
  if (trip.advance_amount != null && !isFull) {
    facts.push({ label: 'Reserve today with', value: money(trip.advance_amount), accent: true });
  }
  const FACT_H = 28;
  setDraw(COLORS.grayLine);
  doc.setLineWidth(0.75);
  for (const f of facts) {
    doc.line(RX, ry, RR, ry);
    setText(COLORS.darkMuted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(f.label, RX, ry + 18);
    setText(f.accent ? COLORS.primary : COLORS.dark);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(f.value, RR, ry + 18, { align: 'right' });
    ry += FACT_H;
  }
  doc.line(RX, ry, RR, ry);
  ry += 22;

  // CTA — full column width, label + arrow, whole area clickable.
  const showAdvance = trip.advance_amount != null && !isFull;
  const btnH = showAdvance ? 42 : 36;
  const btnY = ry;
  setFill(COLORS.primary);
  doc.roundedRect(RX, btnY, RW, btnH, 4, 4, 'F');
  setText(COLORS.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  const ctaLabel = isFull ? buttonLabels.waitlistCta : buttonLabels.primaryCta;
  const ctaLabelW = doc.getTextWidth(ctaLabel);
  const ctaTextY = showAdvance ? btnY + 18 : btnY + btnH / 2 + 4;
  const ctaStartX = RCX - (ctaLabelW + 8 + 12) / 2;
  doc.text(ctaLabel, ctaStartX, ctaTextY);
  drawArrowRight(ctaStartX + ctaLabelW + 14, ctaTextY - 4, 12, COLORS.white);
  if (showAdvance) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.text(`At only ${money(trip.advance_amount as number)} today`, RCX, btnY + 32, { align: 'center' });
  }
  // Opens this trip's page with its booking form pre-opened (?book=1).
  doc.link(RX, btnY, RW, btnH, {
    url: `https://${BRAND.website.replace('www.', '')}/trips/${trip.slug}?book=1`,
  });
  ry = btnY + btnH + 18;

  if (remainingAfterAdvance != null && !isFull) {
    drawMixedLine(RX, ry, [
      { text: 'Remaining ', color: COLORS.darkMuted },
      { text: money(remainingAfterAdvance), color: COLORS.dark, bold: true },
      { text: ' payable before the trip.', color: COLORS.darkMuted },
    ], 9);
    ry += 16;
  }

  // Reassurance note with a small check icon.
  setText(COLORS.darkMuted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const noteLines: string[] = doc.splitTextToSize(`No payment required to enquire. We'll contact you ${RESPONSE_TIME}.`, RW - 16);
  await drawLucideIcon(BadgeCheck, RX, ry + 3, 10, COLORS.green);
  noteLines.forEach((line, i) => {
    doc.text(line, RX + 16, ry + i * 11);
  });

  // ---- One-line contact row (all links stay clickable) ----
  const CONTACT_LINE_Y = 470;
  const CONTACT_TEXT_Y = 490;
  setDraw(COLORS.grayLineSoft);
  doc.setLineWidth(0.75);
  doc.line(RX, CONTACT_LINE_Y, RR, CONTACT_LINE_Y);

  const siteDomain = BRAND.website.replace('www.', '');
  const contactItems: { value: string; url: string }[] = [
    { value: BRAND.phone, url: `https://wa.me/${BRAND.phone.replace(/\D/g, '')}` },
    { value: BRAND.email, url: `mailto:${BRAND.email}` },
    { value: BRAND.website, url: `https://${siteDomain}` },
    { value: BRAND.instagram, url: `https://instagram.com/${BRAND.instagram.replace('@', '')}` },
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const widths = contactItems.map(c => doc.getTextWidth(c.value));
  const gaps = Math.max(10, Math.min(18, (RW - widths.reduce((a, b) => a + b, 0)) / (contactItems.length - 1)));
  let cx = RX;
  setText(COLORS.primary);
  contactItems.forEach((c, i) => {
    doc.text(c.value, cx, CONTACT_TEXT_Y);
    doc.link(cx, CONTACT_TEXT_Y - 10, widths[i], 14, { url: c.url });
    cx += widths[i] + gaps;
  });
}
