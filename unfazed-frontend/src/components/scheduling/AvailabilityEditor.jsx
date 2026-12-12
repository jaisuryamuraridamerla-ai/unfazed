import { useState } from 'react';
import Button from '../common/Button.jsx';
import { Alert, Card, Field, inputClass } from '../common/Field.jsx';
import api, { errMsg } from '../../api/axiosInstance.js';
import { DAYS } from '../../utils/format.js';

const DURATIONS = [30, 45, 60, 90];
const toLocalInput = (iso) => {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Weekly template + buffer + durations + one-time overrides + blocked time
export default function AvailabilityEditor({ initial, onSaved }) {
  const [a, setA] = useState(() => ({
    ...initial,
    weekly: DAYS.map((_, dow) => (initial.weekly.find((w) => w.dayOfWeek === dow) || { dayOfWeek: dow, windows: [] })),
    overrides: initial.overrides || [],
    blocked: initial.blocked || [],
  }));
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [newOverride, setNewOverride] = useState({ date: '', off: true, start: '10:00', end: '13:00' });
  const [newBlock, setNewBlock] = useState({ start: '', end: '', reason: '' });

  const setWindow = (dow, i, key, value) =>
    setA((p) => ({ ...p, weekly: p.weekly.map((d) => (d.dayOfWeek !== dow ? d : { ...d, windows: d.windows.map((w, j) => (j === i ? { ...w, [key]: value } : w)) })) }));
  const addWindow = (dow) =>
    setA((p) => ({ ...p, weekly: p.weekly.map((d) => (d.dayOfWeek === dow ? { ...d, windows: [...d.windows, { start: '10:00', end: '13:00' }] } : d)) }));
  const removeWindow = (dow, i) =>
    setA((p) => ({ ...p, weekly: p.weekly.map((d) => (d.dayOfWeek === dow ? { ...d, windows: d.windows.filter((_, j) => j !== i) } : d)) }));
  const toggleDuration = (d) =>
    setA((p) => ({ ...p, sessionDurations: p.sessionDurations.includes(d) ? p.sessionDurations.filter((x) => x !== d) : [...p.sessionDurations, d].sort((x, y) => x - y) }));

  const save = async () => {
    setSaving(true);
    setMsg({ kind: '', text: '' });
    try {
      const { data } = await api.put('/scheduling/availability', {
        weekly: a.weekly.filter((d) => d.windows.length),
        overrides: a.overrides,
        blocked: a.blocked,
        bufferMin: Number(a.bufferMin),
        sessionDurations: a.sessionDurations,
        minNoticeHours: Number(a.minNoticeHours),
        bookingWindowDays: Number(a.bookingWindowDays),
      });
      setMsg({ kind: 'success', text: 'Availability saved.' });
      onSaved && onSaved(data.availability);
    } catch (e) {
      setMsg({ kind: 'error', text: errMsg(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Alert kind={msg.kind || 'info'}>{msg.text}</Alert>
      <Card title={`Weekly hours (${a.timezone})`}>
        <div className="space-y-3">
          {a.weekly.map((d) => (
            <div key={d.dayOfWeek} className="flex flex-wrap items-start gap-3 border-b border-slate-100 pb-3 last:border-0">
              <span className="w-24 pt-2 text-sm font-medium">{DAYS[d.dayOfWeek]}</span>
              <div className="flex-1 space-y-2">
                {!d.windows.length && <span className="text-sm text-slate-400">Unavailable</span>}
                {d.windows.map((w, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" className={`${inputClass} max-w-[8rem]`} value={w.start} onChange={(e) => setWindow(d.dayOfWeek, i, 'start', e.target.value)} />
                    <span>to</span>
                    <input type="time" className={`${inputClass} max-w-[8rem]`} value={w.end} onChange={(e) => setWindow(d.dayOfWeek, i, 'end', e.target.value)} />
                    <button className="text-sm text-red-600" onClick={() => removeWindow(d.dayOfWeek, i)}>Remove</button>
                  </div>
                ))}
              </div>
              <button className="pt-2 text-sm text-teal-700" onClick={() => addWindow(d.dayOfWeek)}>+ Add hours</button>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Session settings">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Buffer between sessions (min)" type="number" min="0" max="60" value={a.bufferMin} onChange={(e) => setA({ ...a, bufferMin: e.target.value })} />
          <Field label="Minimum notice (hours)" type="number" min="0" value={a.minNoticeHours} onChange={(e) => setA({ ...a, minNoticeHours: e.target.value })} />
          <Field label="Bookable up to (days ahead)" type="number" min="1" max="120" value={a.bookingWindowDays} onChange={(e) => setA({ ...a, bookingWindowDays: e.target.value })} />
        </div>
        <p className="mb-1 mt-4 text-sm font-medium">Session durations you offer</p>
        <div className="flex gap-4">
          {DURATIONS.map((d) => (
            <label key={d} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={a.sessionDurations.includes(d)} onChange={() => toggleDuration(d)} />{d} min</label>
          ))}
        </div>
      </Card>

      <Card title="One-time changes (specific dates)">
        {a.overrides.map((o, i) => (
          <p key={i} className="flex items-center gap-3 text-sm">
            <b>{o.date}</b> {o.windows.length ? o.windows.map((w) => `${w.start}-${w.end}`).join(', ') : 'Day off'}
            <button className="text-red-600" onClick={() => setA({ ...a, overrides: a.overrides.filter((_, j) => j !== i) })}>Remove</button>
          </p>
        ))}
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Date" type="date" value={newOverride.date} onChange={(e) => setNewOverride({ ...newOverride, date: e.target.value })} />
          <label className="flex items-center gap-1.5 pb-2 text-sm"><input type="checkbox" checked={newOverride.off} onChange={(e) => setNewOverride({ ...newOverride, off: e.target.checked })} />Day off</label>
          {!newOverride.off && (
            <>
              <Field label="From" type="time" value={newOverride.start} onChange={(e) => setNewOverride({ ...newOverride, start: e.target.value })} />
              <Field label="To" type="time" value={newOverride.end} onChange={(e) => setNewOverride({ ...newOverride, end: e.target.value })} />
            </>
          )}
          <Button variant="secondary" disabled={!newOverride.date} onClick={() => {
            setA({ ...a, overrides: [...a.overrides.filter((o) => o.date !== newOverride.date), { date: newOverride.date, windows: newOverride.off ? [] : [{ start: newOverride.start, end: newOverride.end }] }] });
            setNewOverride({ ...newOverride, date: '' });
          }}>Add</Button>
        </div>
      </Card>

      <Card title="Blocked time (leave, appointments)">
        {a.blocked.map((b, i) => (
          <p key={b._id || i} className="flex items-center gap-3 text-sm">
            {new Date(b.start).toLocaleString()} → {new Date(b.end).toLocaleString()} {b.reason && `(${b.reason})`}
            <button className="text-red-600" onClick={() => setA({ ...a, blocked: a.blocked.filter((_, j) => j !== i) })}>Remove</button>
          </p>
        ))}
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="From" type="datetime-local" value={newBlock.start} onChange={(e) => setNewBlock({ ...newBlock, start: e.target.value })} />
          <Field label="To" type="datetime-local" value={newBlock.end} onChange={(e) => setNewBlock({ ...newBlock, end: e.target.value })} />
          <Field label="Reason" value={newBlock.reason} onChange={(e) => setNewBlock({ ...newBlock, reason: e.target.value })} />
          <Button variant="secondary" disabled={!newBlock.start || !newBlock.end || newBlock.end <= newBlock.start} onClick={() => {
            setA({ ...a, blocked: [...a.blocked, { start: new Date(newBlock.start).toISOString(), end: new Date(newBlock.end).toISOString(), reason: newBlock.reason }] });
            setNewBlock({ start: '', end: '', reason: '' });
          }}>Block</Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Blocked times use your browser's timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
      </Card>

      <Button onClick={save} loading={saving}>Save availability</Button>
    </div>
  );
}

export { toLocalInput };
