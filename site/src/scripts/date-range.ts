import flatpickr from 'flatpickr';
import 'flatpickr/dist/flatpickr.min.css';
import '../styles/flatpickr-theme.css';

// Local YYYY-MM-DD from a picker Date (picker dates are local midnight; never use toISOString here).
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dateRange(
  input: HTMLInputElement,
  opts: { disable?: string[]; defaultDate?: string[]; onRange?: (checkIn: string, checkOut: string) => void; inline?: boolean; months?: number } = {},
) {
  return flatpickr(input, {
    mode: 'range',
    minDate: 'today',
    dateFormat: 'Y-m-d',
    altInput: true,
    altFormat: 'M j',
    showMonths: opts.months ?? (matchMedia('(min-width: 760px)').matches ? 2 : 1),
    disable: opts.disable ?? [],
    defaultDate: opts.defaultDate,
    inline: opts.inline,
    locale: { rangeSeparator: ' → ', firstDayOfWeek: 0 },
    onChange(dates) {
      if (dates.length === 2 && opts.onRange) opts.onRange(ymd(dates[0]), ymd(dates[1]));
    },
  });
}
