import type { Customer, Followup, Property } from '../types/crm';
import { COMMISSION_RATE_LABELS } from './i18n';

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCustomersCsv(customers: Customer[]) {
  const headers = [
    'ID',
    'Name',
    'Phone',
    'Email',
    'Secondary Contact',
    'Client Type',
    'Stage',
    'Budget (Lakhs)',
    'Preferred Township',
    'Ward',
    'Property Interest',
    'Source',
    'Next Follow-up',
    'Notes',
  ];
  const rows = customers.map((c) => [
    c.id,
    c.name,
    c.phone,
    c.email,
    c.secondaryContact,
    c.clientType,
    c.stage,
    c.budgetLakhs,
    c.preferredTownship,
    c.ward,
    c.propertyInterest,
    c.source,
    c.nextFollowupDate,
    c.notes,
  ]);
  const csv =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob(csv, `santhitmyay-clients-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportPropertiesCsv(properties: Property[]) {
  const headers = [
    'ID',
    'Title',
    'Property Code (ID)',
    'Type',
    'Land Type',
    'Facing',
    'Listing Mode',
    'Price (Lakhs)',
    'Commission',
    'Township',
    'Ward',
    'Area Size',
    'Square Feet',
    'Price per Sqft',
    'Bedrooms',
    'Seller Name',
    'Seller Phone',
    'Status',
    'Description',
    'Recorded By',
  ];
  const rows = properties.map((p) => [
    p.id,
    p.title,
    p.propertyCode || '',
    p.propertyType,
    p.landType || '',
    p.facing || '',
    p.listingMode,
    p.priceLakhs,
    p.commissionRate ? (COMMISSION_RATE_LABELS[p.commissionRate]?.my ?? p.commissionRate) : '',
    p.township,
    p.ward || '',
    p.areaSize,
    p.squareFeet || '',
    p.pricePerSqft || '',
    p.bedrooms,
    p.sellerName,
    p.sellerPhone,
    p.status,
    p.description,
    p.recordedBy || '',
  ]);
  const csv =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadBlob(csv, `santhitmyay-properties-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportFullBackupJson(
  customers: Customer[],
  properties: Property[],
  followups: Followup[]
) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'SanThitMyay Real Estate CRM',
    counts: {
      customers: customers.length,
      properties: properties.length,
      followups: followups.length,
    },
    customers,
    properties,
    followups,
  };
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `santhitmyay-backup-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json;charset=utf-8;'
  );
}
