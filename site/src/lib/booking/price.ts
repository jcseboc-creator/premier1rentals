import type { Quote } from '../guesty/types';

export function formatMoney(amount: number, currency: string): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency,
    minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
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
    lines: q.lines.map((l) => ({ label: l.label, amount: formatMoney(l.amount, q.currency) })),
    total: formatMoney(q.total, q.currency),
  };
}
