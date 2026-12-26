import { Offer } from '../types';
import { formatDate } from './format';
import { getEffectiveOfferStatus } from './offers';

function pdfSafe(value: string): string {
  return value
    .replace(/₹/g, 'INR ')
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-');
}

function safeFileName(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'offer';
}

/** Generates a text-based PDF locally in the browser. No data leaves the device. */
export async function downloadOfferPdf(offer: Offer): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin - 26) {
      doc.addPage();
      y = margin;
    }
  };

  const writeWrapped = (text: string, options?: { bold?: boolean; size?: number; color?: [number, number, number]; gap?: number }) => {
    const size = options?.size ?? 11;
    const lineHeight = size * 1.5;
    doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const color = options?.color ?? [30, 41, 59];
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(pdfSafe(text), contentWidth) as string[];
    ensureSpace(lines.length * lineHeight + 4);
    doc.text(lines, margin, y);
    y += lines.length * lineHeight + (options?.gap ?? 0);
  };

  // Header band
  doc.setFillColor(15, 42, 86);
  doc.rect(0, 0, pageWidth, 96, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pdfSafe(offer.company).toUpperCase(), margin, 43);
  doc.setFontSize(22);
  doc.text('Offer of Employment', margin, 72);
  y = 128;

  const status = getEffectiveOfferStatus(offer);
  writeWrapped(`Offer reference: ${offer.id}   |   Issued: ${formatDate(offer.sentAt)}   |   Status: ${status}`, {
    size: 9,
    color: [93, 114, 153],
    gap: 16,
  });

  writeWrapped(`Dear ${offer.candidateName},`, { bold: true, size: 12, gap: 8 });
  writeWrapped(
    `We are delighted to offer you the position of ${offer.jobTitle} at ${offer.company}. This letter summarises the key terms of our offer, which remains open for your response until ${formatDate(offer.expiresAt)}.`,
    { gap: 18 },
  );

  // Terms panel
  const terms: [string, string][] = [
    ['Position', offer.jobTitle],
    ['Company', offer.company],
    ['Annual compensation', offer.compensation],
    ['Work mode & location', offer.workMode],
    ['Expected joining date', formatDate(offer.joiningDate)],
    ['Offer valid until', formatDate(offer.expiresAt)],
  ];
  const rowHeight = 27;
  ensureSpace(terms.length * rowHeight + 24);
  doc.setDrawColor(219, 234, 254);
  doc.setFillColor(248, 251, 255);
  doc.roundedRect(margin, y, contentWidth, terms.length * rowHeight + 16, 8, 8, 'FD');
  let rowY = y + 16;
  terms.forEach(([label, value]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(93, 114, 153);
    doc.text(pdfSafe(label), margin + 16, rowY + 8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 42, 86);
    doc.text(doc.splitTextToSize(pdfSafe(value), contentWidth - 190)[0] ?? '', margin + 170, rowY + 8);
    rowY += rowHeight;
  });
  y += terms.length * rowHeight + 34;

  writeWrapped('Additional terms and notes', { bold: true, size: 11.5, gap: 4 });
  writeWrapped(offer.notes || 'Standard terms apply as discussed with the hiring team.', { gap: 16 });

  writeWrapped('Next steps', { bold: true, size: 11.5, gap: 4 });
  writeWrapped(
    `To accept this offer, sign in to the candidate portal and choose "Accept Offer" before ${formatDate(offer.expiresAt)}. You may also decline the offer from the same page. If the offer passes its expiry date without a response, it will be marked as expired.`,
    { gap: 20 },
  );

  ensureSpace(88);
  doc.setDrawColor(191, 219, 254);
  doc.line(margin, y, margin + 170, y);
  doc.line(margin + contentWidth - 170, y, margin + contentWidth, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Authorised signatory', margin, y);
  doc.text(pdfSafe(offer.candidateName), margin + contentWidth - 170, y);
  y += 13;
  doc.setTextColor(93, 114, 153);
  doc.text(pdfSafe(`${offer.company} · Talent Acquisition`), margin, y);
  doc.text('Candidate acceptance', margin + contentWidth - 170, y);

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 138, 170);
    doc.text(`Demo offer letter generated locally · ${offer.id}`, margin, pageHeight - 24);
    doc.text(`Page ${page} of ${pages}`, pageWidth - margin, pageHeight - 24, { align: 'right' });
  }

  doc.save(`Offer_${safeFileName(offer.candidateName)}_${safeFileName(offer.jobTitle)}.pdf`);
}
