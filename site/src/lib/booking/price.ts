import type { Quote } from '../guesty/types';

export function formatMoney(amount: number, currency: string): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency,
    minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}

/** Guesty sends some fees as internal codes (e.g. TRANSIENT_OCCUPANCY_TAX); guests see plain words. */
const KNOWN_LABELS: Record<string, string> = {
  TBID: 'Tourism district assessment',
  TRANSIENT_OCCUPANCY_TAX: 'Occupancy tax',
};
export function feeLabel(label: string): string {
  if (KNOWN_LABELS[label]) return KNOWN_LABELS[label];
  if (!/^[A-Z0-9_]+$/.test(label)) return label;
  const words = label.toLowerCase().replace(/_+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface PriceSummary {
  perNightLabel: string;
  lines: { label: string; amount: string }[];
  total: string;
}

export function summarize(q: Quote): PriceSummary {
  const fare = q.lines.find((l) => /accommodation|fare|rent/i.test(l.label))?.amount ?? q.total;
  const avg = q.nights > 0 ? Math.round(fare / q.nights) : fare;
  return {
    perNightLabel: `${formatMoney(avg, q.currency)} avg × ${q.nights} night${q.nights === 1 ? '' : 's'}`,
    lines: q.lines.map((l) => ({ label: feeLabel(l.label), amount: formatMoney(l.amount, q.currency) })),
    total: formatMoney(q.total, q.currency),
  };
}
