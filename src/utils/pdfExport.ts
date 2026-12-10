import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  JerseyReservation,
  computeAdminOrderSummary,
} from './reservation';
import {
  SIZE_SPECS,
  UnitSystem,
  formatBadgeNumber,
  formatMeasureWithUnit,
} from './sizing';

export function buildPdfSummaryMetrics(orders: JerseyReservation[]) {
  const summary = computeAdminOrderSummary(orders);
  const sizeLine = (['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const)
    .map((sz) => `${sz}: ${summary.bySize[sz]}`)
    .join('  |  ');
  const finishLine = `Gold Foil: ${summary.byFinish.gold}  |  Matte: ${summary.byFinish.matte}`;
  return { summary, sizeLine, finishLine };
}

export function downloadAllOrdersPdf(
  orders: JerseyReservation[],
  unit: UnitSystem = 'IN',
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const { sizeLine, finishLine } = buildPdfSummaryMetrics(orders);

  // Header Banner
  doc.setFillColor(3, 9, 23);
  doc.rect(0, 0, pageW, 88, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 86, pageW, 3, 'F');

  doc.setTextColor(147, 197, 253);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('ROTARACT NIBM  •  OFFICIAL CLUB MERCHANDISE 2026', 36, 30);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('Jersey Orders & Production Registry', 36, 54);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const exportedStr = `Exported: ${new Date().toLocaleString()}   |   Total Orders: ${orders.length} / 100   |   Units: ${unit}`;
  doc.text(exportedStr, 36, 72);

  // Summary Strip
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(36, 102, pageW - 72, 46, 5, 5, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`SIZE MIX:  ${sizeLine}`, 48, 120);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`PRINT FINISH:  ${finishLine}`, 48, 136);

  // Orders Table
  const sorted = [...orders].sort((a, b) => a.number - b.number);
  const body = sorted.map((order) => {
    const spec = SIZE_SPECS[order.size];
    const dims = `${order.size} (W ${formatMeasureWithUnit(spec.chestIn, unit)} × H ${formatMeasureWithUnit(spec.lengthIn, unit)})`;
    const contact = [order.email, order.phone].filter(Boolean).join('\n') || '—';
    return [
      order.orderCode,
      `#${formatBadgeNumber(order.number)}`,
      order.fullName,
      order.jerseyName,
      dims,
      order.finish === 'gold' ? 'Gold Foil' : 'Matte',
      contact,
      order.notes || '—',
      order.status,
      order.reservedAt,
    ];
  });

  autoTable(doc, {
    startY: 162,
    margin: { left: 36, right: 36, bottom: 32 },
    tableWidth: pageW - 72,
    head: [
      [
        'Order ID',
        'No.',
        'Full Name',
        'Nameplate',
        'Size & W×H',
        'Finish',
        'Contact Details',
        'Notes',
        'Status',
        'Date',
      ],
    ],
    body,
    styles: {
      fontSize: 7.8,
      cellPadding: 4.5,
      textColor: [15, 23, 42],
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [9, 24, 51],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 68, fontStyle: 'bold' },
      1: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 82 },
      3: { cellWidth: 66, fontStyle: 'bold' },
      4: { cellWidth: 74 },
      5: { cellWidth: 48 },
      6: { cellWidth: 122 },
      7: { cellWidth: 'auto' },
      8: { cellWidth: 68 },
      9: { cellWidth: 56 },
    },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`racnibm-jersey-orders-${dateTag}.pdf`);
}

export function downloadSingleOrderPdf(
  order: JerseyReservation,
  unit: UnitSystem = 'IN',
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const spec = SIZE_SPECS[order.size];

  // Header
  doc.setFillColor(3, 9, 23);
  doc.rect(0, 0, pageW, 105, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 103, pageW, 3, 'F');

  doc.setTextColor(147, 197, 253);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('ROTARACT NIBM  •  OFFICIAL MERCHANDISE 2026', 40, 34);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(21);
  doc.text(`Jersey Order Sheet  •  ${order.orderCode}`, 40, 62);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Status: ${order.status}   |   Reserved Date: ${order.reservedAt}   |   Print Finish: ${order.finish === 'gold' ? 'Metallic Gold Foil' : 'Standard Matte'}`,
    40,
    84,
  );

  // Squad Preview Badge Box
  doc.setFillColor(9, 24, 51);
  doc.roundedRect(40, 126, pageW - 80, 92, 8, 8, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('BACK PRINT SPECIFICATION', 58, 148);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(`${order.jerseyName}   #${formatBadgeNumber(order.number)}`, 58, 178);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(191, 219, 254);
  doc.setFontSize(10);
  doc.text(
    `Size ${spec.code} (${spec.label})  •  ${spec.fitNote}`,
    58,
    200,
  );

  // Detail Table
  autoTable(doc, {
    startY: 236,
    margin: { left: 40, right: 40 },
    head: [['Order Attribute', 'Specification / Value']],
    body: [
      ['Order Reference', order.orderCode],
      ['Customer Full Name', order.fullName],
      ['Back Nameplate', order.jerseyName],
      ['Squad Number', `#${formatBadgeNumber(order.number)} (Single-Owner Locked)`],
      ['Garment Size', `${spec.code} — ${spec.label}`],
      ['Chest Width (W)', formatMeasureWithUnit(spec.chestIn, unit)],
      ['T-Shirt Height (H)', formatMeasureWithUnit(spec.lengthIn, unit)],
      ['Sleeve Drop Length', formatMeasureWithUnit(spec.sleeveIn, unit)],
      ['Print Finish', order.finish === 'gold' ? 'Metallic Gold Foil' : 'Standard Matte'],
      ['Email Address', order.email || 'Not provided'],
      ['Phone / WhatsApp', order.phone || 'Not provided'],
      ['Order Notes', order.notes || 'None'],
      ['Current Status', order.status],
      ['Created Timestamp', order.createdAt],
      ['Last Updated', order.updatedAt],
    ],
    styles: {
      fontSize: 9.5,
      cellPadding: 7,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 170, fontStyle: 'bold', fillColor: [241, 245, 249] },
      1: { cellWidth: 'auto' },
    },
  });

  doc.save(`order-${order.orderCode}.pdf`);
}
