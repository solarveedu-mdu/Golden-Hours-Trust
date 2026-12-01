import PDFDocument from 'pdfkit';
import { formatDateTime } from '../utils/format.js';

export interface ReceiptData {
  organizationName: string;
  organizationAddress: string | null;
  organizationEmail: string | null;
  organizationPan: string | null;
  registration: { type: string | null; number: string | null } | null;
  taxExemption: { verified: boolean; details: string | null };
  receiptNumber: string;
  referenceId: string;
  donorName: string;
  donorEmail: string;
  amount: number;
  /** Refunded so far (partially refunded donations still get a receipt showing the net amount). */
  amountRefunded: number;
  currency: string;
  purpose: string;
  paymentId: string;
  orderId: string;
  paymentMethod: string | null;
  paidAt: Date;
  isTestPayment: boolean;
}

const GREEN = '#123B2A';
const GOLD = '#B8933F';
const GREY = '#6B6B6B';

// PDFKit's built-in fonts cannot render the ₹ glyph, so the receipt uses the ISO code.
const money = (n: number, currency: string) =>
  `${currency} ${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`;

/** Render a one-page A4 donation receipt and resolve with the PDF bytes. */
export function renderReceiptPdf(d: ReceiptData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Donation receipt ${d.receiptNumber}`, Author: d.organizationName } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;

    // Header band
    doc.rect(0, 0, W, 120).fill(GREEN);
    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(10).text(d.organizationName.toUpperCase(), 50, 40, { characterSpacing: 3, width: W - 260 });
    doc.fillColor('#FFFFFF').font('Times-Roman').fontSize(26).text('Donation Receipt', 50, 58);
    doc.font('Helvetica').fontSize(9).fillColor('#E9E3D3').text(`Receipt No. ${d.receiptNumber}`, 50, 40, { align: 'right', width: W - 100 });

    if (d.isTestPayment) {
      doc.font('Helvetica-Bold').fontSize(9).fillColor(GOLD).text('RAZORPAY TEST MODE — NOT A VALID RECEIPT', 50, 92, { align: 'right', width: W - 100 });
    }

    let y = 150;
    doc.fillColor('#222').font('Helvetica').fontSize(11);
    doc.text(`Dear ${d.donorName},`, 50, y);
    y += 22;
    doc
      .fillColor(GREY)
      .fontSize(10)
      .text(
        `Thank you for your generous contribution to ${d.organizationName}. This receipt confirms that your payment was captured by our payment partner, Razorpay.`,
        50,
        y,
        { width: W - 100 },
      );
    y = doc.y + 24;

    // Amount highlight
    doc.roundedRect(50, y, W - 100, 70, 10).fill('#FAF8F2');
    const net = Math.round((d.amount - d.amountRefunded) * 100) / 100;
    doc.fillColor(GREY).fontSize(9).text(d.amountRefunded > 0 ? 'NET AMOUNT RECEIVED (AFTER REFUND)' : 'AMOUNT RECEIVED', 70, y + 16, { characterSpacing: 1.5 });
    doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(22).text(money(net, d.currency), 70, y + 32);
    y += 95;

    const rows: [string, string][] = [
      ['Donor name', d.donorName],
      ['Donor email', d.donorEmail],
      ['Donation purpose', d.purpose],
      ['Date & time', formatDateTime(d.paidAt)],
      ['Reference ID', d.referenceId],
      ['Payment ID', d.paymentId],
      ['Gateway order ID', d.orderId],
      ...(d.amountRefunded > 0
        ? ([
            ['Amount paid', money(d.amount, d.currency)],
            ['Amount refunded', money(d.amountRefunded, d.currency)],
          ] as [string, string][])
        : []),
      ['Payment method', d.paymentMethod ? d.paymentMethod.toUpperCase() : '—'],
    ];
    if (d.registration?.number) rows.push([d.registration.type ?? 'Registration', d.registration.number]);
    if (d.organizationPan) rows.push(['Organisation PAN', d.organizationPan]);

    doc.font('Helvetica').fontSize(10);
    for (const [k, v] of rows) {
      doc.fillColor(GREY).text(k, 50, y, { width: 160 });
      doc.fillColor('#222').font('Helvetica-Bold').text(v, 220, y, { width: W - 270 });
      doc.font('Helvetica');
      y = Math.max(doc.y, y + 14) + 8;
      doc.moveTo(50, y - 4).lineTo(W - 50, y - 4).lineWidth(0.5).strokeColor('#EEEEEE').stroke();
    }

    y += 16;
    doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(10).text('Tax exemption', 50, y);
    y = doc.y + 4;
    const taxText = d.taxExemption.verified && d.taxExemption.details
      ? d.taxExemption.details
      : 'Tax exemption is applicable only if the organisation holds a valid approval under the applicable law (for example Section 80G of the Income Tax Act, 1961). No such approval is stated on this receipt, so this receipt should not be used to claim a tax deduction.';
    doc.fillColor(GREY).font('Helvetica').fontSize(9).text(taxText, 50, y, { width: W - 100 });

    // Footer
    const footerY = doc.page.height - 110;
    doc.moveTo(50, footerY).lineTo(W - 50, footerY).lineWidth(1).strokeColor(GOLD).stroke();
    doc
      .fillColor(GREY)
      .fontSize(8.5)
      .text(
        [d.organizationName, d.organizationAddress, d.organizationEmail].filter(Boolean).join('  ·  '),
        50,
        footerY + 12,
        { width: W - 100, align: 'center' },
      )
      .text('This is a computer-generated receipt and does not require a signature.', { width: W - 100, align: 'center' });

    doc.end();
  });
}
