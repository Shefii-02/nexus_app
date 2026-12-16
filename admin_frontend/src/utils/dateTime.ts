import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(relativeTime);
dayjs.extend(localizedFormat);
dayjs.extend(utc);
dayjs.extend(timezone);

// All dates are shown in Indian time regardless of the browser's timezone.
dayjs.tz.setDefault('Asia/Kolkata');

/** dayjs in IST; returns null for empty or epoch-zero (1970) dates. */
const toIst = (date?: string | Date | null) => {
  if (!date) return null;
  // plain calendar dates (no time) must not be shifted between timezones
  const d =
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? dayjs(date)
      : dayjs(date).tz('Asia/Kolkata');
  return d.isValid() && d.year() > 1970 ? d : null;
};

/**
 * Jul 15, 2026
 */
export const formatDate = (
  date?: string | Date | null,
  format = 'DD MMM YYYY'
): string => {
  const d = toIst(date);
  return d ? d.format(format) : '-';
};

/**
 * 11:30 PM
 */
export const formatTime = (
  date?: string | Date | null,
  format = 'hh:mm A'
): string => {
  const d = toIst(date);
  return d ? d.format(format) : '-';
};

/**
 * Jul 15, 2026 11:30 PM
 */
export const formatDateTime = (
  date?: string | Date | null,
  format = 'DD MMM YYYY, hh:mm A'
): string => {
  const d = toIst(date);
  return d ? d.format(format) : '-';
};

/**
 * 2 minutes ago
 * 5 hours ago
 * 3 days ago
 */
export const timeAgo = (date?: string | Date | null): string => {
  const d = toIst(date);
  return d ? d.fromNow() : '-';
};

/**
 * Today
 * Yesterday
 * Jul 15, 2026
 */
export const humanDate = (date?: string | Date | null): string => {
  const d = toIst(date);
  if (!d) return '-';

  if (d.isSame(dayjs().tz('Asia/Kolkata'), 'day')) {
    return `Today ${d.format('hh:mm A')}`;
  }

  if (d.isSame(dayjs().tz('Asia/Kolkata').subtract(1, 'day'), 'day')) {
    return `Yesterday ${d.format('hh:mm A')}`;
  }

  return d.format('DD MMM YYYY, hh:mm A');
};