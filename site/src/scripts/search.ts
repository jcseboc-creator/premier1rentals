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
