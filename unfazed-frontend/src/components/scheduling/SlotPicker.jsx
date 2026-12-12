import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../../api/axiosInstance.js';
import { Alert } from '../common/Field.jsx';
import Loader from '../common/Loader.jsx';
import Button from '../common/Button.jsx';
import { browserTz, fmtTime, localDateKey } from '../../utils/format.js';
import { formatInTimeZone } from 'date-fns-tz';

/**
 * Visual calendar of open slots. The server sends UTC instants; everything shown
 * here is converted to the CLIENT's timezone.
 */
export default function SlotPicker({ slug, durationMin, clientTz, selected, onSelect, refreshKey }) {
  const tz = clientTz || browserTz();
  const [offset, setOffset] = useState(0); // pages of 14 days
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [activeDate, setActiveDate] = useState(null);
  const [waitMsg, setWaitMsg] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    const from = new Date(Date.now() + offset * 14 * 86400000);
    const to = new Date(from.getTime() + 13 * 86400000);
    const iso = (d) => d.toISOString().slice(0, 10);
    api
      .get(`/scheduling/public/${slug}/slots`, { params: { from: iso(from), to: iso(to), duration: durationMin } })
      .then((r) => setData(r.data))
      .catch((e) => setError(errMsg(e)));
  }, [slug, durationMin, offset, refreshKey]);

  const byDate = useMemo(() => {
    const m = {};
    (data ? data.slots : []).forEach((s) => {
      const k = localDateKey(s.start, tz);
      (m[k] = m[k] || []).push(s);
    });
    return m;
  }, [data, tz]);

  const fullDates = useMemo(() => new Set((data ? data.days : []).filter((d) => d.total > 0 && d.open === 0).map((d) => d.date)), [data]);

  // 14 calendar cells starting from the window's first day
  const cells = useMemo(() => {
    const start = new Date(Date.now() + offset * 14 * 86400000);
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(start.getTime() + i * 86400000);
      return { key: localDateKey(d.toISOString(), tz), date: d };
    });
  }, [offset, tz]);

  useEffect(() => {
    if (!activeDate) {
      const first = cells.find((c) => byDate[c.key]);
      if (first) setActiveDate(first.key);
    }
  }, [cells, byDate, activeDate]);

  const joinWaitlist = async (date) => {
    setWaitMsg('');
    try {
      await api.post('/scheduling/waitlist', { date });
      setWaitMsg("You're on the waitlist. We'll notify you if a slot opens.");
    } catch (e) {
      setWaitMsg(errMsg(e));
    }
  };

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loader label="Finding open slots…" />;

  const slotsForDay = byDate[activeDate] || [];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">Times shown in your timezone: <b>{tz}</b></p>
      <div className="flex items-center justify-between">
        <Button variant="secondary" disabled={offset === 0} onClick={() => { setOffset(offset - 1); setActiveDate(null); }}>← Earlier</Button>
        <span className="text-sm font-medium">{formatInTimeZone(cells[0].date, tz, 'd MMM')} – {formatInTimeZone(cells[13].date, tz, 'd MMM yyyy')}</span>
        <Button variant="secondary" disabled={offset >= 2} onClick={() => { setOffset(offset + 1); setActiveDate(null); }}>Later →</Button>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((c) => {
          const n = (byDate[c.key] || []).length;
          const full = fullDates.has(c.key);
          const active = activeDate === c.key;
          return (
            <button
              key={c.key}
              onClick={() => setActiveDate(c.key)}
              disabled={!n && !full}
              className={`rounded-lg border p-2 text-center text-xs transition ${
                active ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white'
              } ${!n && !full ? 'cursor-not-allowed opacity-40' : 'hover:border-teal-400'}`}
            >
              <div className="text-slate-500">{formatInTimeZone(c.date, tz, 'EEE')}</div>
              <div className="text-base font-semibold">{formatInTimeZone(c.date, tz, 'd')}</div>
              <div className={full ? 'text-amber-600' : 'text-emerald-600'}>{full ? 'Full' : n ? `${n} open` : '–'}</div>
            </button>
          );
        })}
      </div>

      <div>
        {fullDates.has(activeDate) && !slotsForDay.length && (
          <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            This day is fully booked.{' '}
            <button className="font-medium underline" onClick={() => joinWaitlist(activeDate)}>Join the waitlist</button>
            {waitMsg && <p className="mt-1">{waitMsg}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {slotsForDay.map((s) => (
            <button
              key={s.start}
              onClick={() => onSelect(s)}
              className={`rounded-lg border px-3 py-2 text-sm ${selected && selected.start === s.start ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 bg-white hover:border-teal-500'}`}
            >
              {fmtTime(s.start, tz)}
            </button>
          ))}
          {!slotsForDay.length && !fullDates.has(activeDate) && <p className="text-sm text-slate-500">No open slots in this period.</p>}
        </div>
      </div>
    </div>
  );
}
