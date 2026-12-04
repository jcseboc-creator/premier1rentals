import flatpickr from 'flatpickr';
import 'flatpickr/dist/flatpickr.min.css';
import '../styles/flatpickr-theme.css';
import { isDayDisabled } from '../lib/booking/dates';

// Local YYYY-MM-DD from a picker Date (picker dates are local midnight; never use toISOString here).
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dateRange(
  input: HTMLInputElement,
  opts: { defaultDate?: string[]; onRange?: (checkIn: string, checkOut: string) => void; inline?: boolean; months?: number } = {},
) {
  let blocked = new Set<string>();
  let pendingCheckIn: string | null = null;
  const fp = flatpickr(input, {
    mode: 'range',
    minDate: 'today',
    dateFormat: 'Y-m-d',
    altInput: true,
    altFormat: 'M j',
    showMonths: opts.months ?? (matchMedia('(min-width: 760px)').matches ? 2 : 1),
    disable: [(d: Date) => isDayDisabled(ymd(d), blocked, pendingCheckIn)],
    defaultDate: opts.defaultDate,
    inline: opts.inline,
    locale: { rangeSeparator: ' → ', firstDayOfWeek: 0 },
    onChange(dates) {
      pendingCheckIn = dates.length === 1 ? ymd(dates[0]) : null;
      fp.redraw();
      if (dates.length === 2 && opts.onRange) opts.onRange(ymd(dates[0]), ymd(dates[1]));
    },
  });
  return {
    picker: fp,
    /** Booked nights from Guesty; the night a stay starts can still be someone else's check-out. */
    setBlocked(nights: string[]) { blocked = new Set(nights); fp.redraw(); },
  };
}
