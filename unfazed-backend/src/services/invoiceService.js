const PDFDocument = require('pdfkit');
const Payment = require('../models/Payment');

const gstPercent = () => Number(process.env.GST_PERCENT ?? 18);

// Amounts are stored GST-inclusive. Split them for the invoice.
function splitGst(total, percent = gstPercent()) {
  const taxable = Math.round((total / (1 + percent / 100)) * 100) / 100;
  const gst = Math.round((total - taxable) * 100) / 100;
  return { taxable, gst, cgst: Math.round((gst / 2) * 100) / 100, sgst: Math.round((gst / 2) * 100) / 100, total, percent };
}

async function nextInvoiceNumber() {
  const prefix = `INV-${new Date().getFullYear()}-`;
  const last = await Payment.findOne({ invoice_number: new RegExp(`^${prefix}`) }).sort({ invoice_number: -1 }).select('invoice_number');
  const n = last ? parseInt(last.invoice_number.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(n).padStart(5, '0')}`;
}

const inr = (n) => `Rs ${Number(n).toFixed(2)}`;

// Returns a Buffer containing a GST-style invoice PDF
function generateInvoicePdf({ payment, therapist, client }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const g = splitGst(payment.amount);

    doc.fontSize(20).text('TAX INVOICE', { align: 'right' });
    doc.fontSize(10).fillColor('#555').text(`Invoice No: ${payment.invoice_number}`, { align: 'right' });
    doc.text(`Date: ${(payment.paidAt || new Date()).toDateString()}`, { align: 'right' });
    doc.moveDown();

    doc.fillColor('#000').fontSize(12).text(therapist.name, { continued: false });
    doc.fontSize(10).fillColor('#555').text(`${therapist.title || ''}`);
    doc.text(`Billed via ${process.env.PLATFORM_NAME || 'Unfazed'} (GSTIN: ${process.env.PLATFORM_GSTIN || 'N/A'})`);
    doc.moveDown();

    doc.fillColor('#000').fontSize(11).text('Billed to');
    doc.fontSize(10).fillColor('#555').text(client.name).text(client.email);
    if (client.phone) doc.text(client.phone);
    doc.moveDown(1.5);

    const y = doc.y;
    doc.fillColor('#000').fontSize(10).text('Description', 50, y).text('Amount', 450, y, { width: 90, align: 'right' });
    doc.moveTo(50, y + 14).lineTo(545, y + 14).strokeColor('#ccc').stroke();
    doc.text(payment.description || 'Therapy session', 50, y + 22, { width: 380 });
    doc.text(inr(g.taxable), 450, y + 22, { width: 90, align: 'right' });

    let row = y + 60;
    const line = (label, value, bold) => {
      doc.fontSize(bold ? 11 : 10).fillColor('#000').text(label, 300, row, { width: 140, align: 'right' });
      doc.text(value, 450, row, { width: 90, align: 'right' });
      row += 18;
    };
    line(`CGST (${g.percent / 2}%)`, inr(g.cgst));
    line(`SGST (${g.percent / 2}%)`, inr(g.sgst));
    line('Total', inr(g.total), true);

    doc.fontSize(9).fillColor('#777').text(
      `Payment ID: ${payment.gateway_transaction_id || '-'}  |  Status: ${payment.status.toUpperCase()}`,
      50,
      row + 30
    );
    doc.text('This is a computer-generated invoice.', 50, row + 44);
    doc.end();
  });
}

module.exports = { generateInvoicePdf, nextInvoiceNumber, splitGst };
