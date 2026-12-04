import type { Collection } from '../config/properties';

export interface SearchQuery {
  destination: Collection | 'any';
  checkIn?: string;
  checkOut?: string;
  guests?: number;
}

export function buildSearchUrl(q: SearchQuery): string {
  const p = new URLSearchParams();
  if (q.destination !== 'any') p.set('dest', q.destination);
  if (q.checkIn && q.checkOut) { p.set('in', q.checkIn); p.set('out', q.checkOut); }
  if (q.guests) p.set('guests', String(q.guests));
  const s = p.toString();
  return s ? `/stays?${s}` : '/stays';
}

import { isIsoDate } from '../lib/booking/dates';

export interface ParsedSearch { dest: Collection | 'any'; checkIn?: string; checkOut?: string; guests?: number }
const COLLECTIONS: Collection[] = ['Mountain', 'Desert', 'River'];

export function parseSearchParams(p: URLSearchParams): ParsedSearch {
  const out: ParsedSearch = { dest: 'any' };
  const dest = p.get('dest') as Collection;
  if (COLLECTIONS.includes(dest)) out.dest = dest;
  const a = p.get('in'); const b = p.get('out');
  if (isIsoDate(a) && isIsoDate(b) && b > a) { out.checkIn = a; out.checkOut = b; }
  const g = Number(p.get('guests'));
  if (Number.isInteger(g) && g >= 1 && g <= 50) out.guests = g;
  return out;
}

export function filterHomes<T extends { accommodates: number; brand: { collection: Collection } }>(homes: T[], q: ParsedSearch): T[] {
  return homes.filter((h) => (q.dest === 'any' || h.brand.collection === q.dest) && (!q.guests || h.accommodates >= q.guests));
}
