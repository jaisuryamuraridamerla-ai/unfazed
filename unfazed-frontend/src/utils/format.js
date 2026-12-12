import { formatInTimeZone } from 'date-fns-tz';

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const fmtDateTime = (iso, tz) => formatInTimeZone(new Date(iso), tz || 'Asia/Kolkata', 'EEE, d MMM yyyy · h:mm a');
export const fmtTime = (iso, tz) => formatInTimeZone(new Date(iso), tz || 'Asia/Kolkata', 'h:mm a');
export const fmtDay = (iso, tz) => formatInTimeZone(new Date(iso), tz || 'Asia/Kolkata', 'EEE, d MMM');
export const localDateKey = (iso, tz) => formatInTimeZone(new Date(iso), tz, 'yyyy-MM-dd');

export const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

export const TIMEZONES = [
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Dhaka', 'Asia/Karachi',
  'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Australia/Sydney', 'Pacific/Auckland', 'UTC',
];

export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
