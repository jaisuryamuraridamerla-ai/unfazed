import { useMemo, useState } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';
import { Badge } from '../common/Field.jsx';
import { fmtDateTime } from '../../utils/format.js';

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }), getDay, locales: { 'en-US': enUS } });

const colors = { booked: '#0d9488', completed: '#64748b', no_show: '#f59e0b', cancelled: '#cbd5e1' };

// Therapist's calendar of sessions. Click one to mark it completed / no-show / cancelled.
export default function CalendarView({ sessions, tz, onStatus }) {
  const [selected, setSelected] = useState(null);

  const events = useMemo(
    () => sessions.filter((s) => s.status !== 'cancelled').map((s) => ({
      id: s._id,
      title: `${s.client_id ? s.client_id.name : 'Client'}${s.payment_status === 'pending' ? ' (unpaid)' : ''}`,
      start: new Date(s.start),
      end: new Date(s.end),
      session: s,
    })),
    [sessions]
  );

  return (
    <>
      <Calendar
        localizer={localizer}
        events={events}
        defaultView="week"
        views={['month', 'week', 'day']}
        style={{ height: 600 }}
        onSelectEvent={(e) => setSelected(e.session)}
        eventPropGetter={(e) => ({ style: { backgroundColor: colors[e.session.status], border: 'none' } })}
      />
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Session">
        {selected && (
          <div className="space-y-3 text-sm">
            <p><b>{selected.client_id && selected.client_id.name}</b> · {selected.serviceTitle}</p>
            <p>{fmtDateTime(selected.start, tz)} · {selected.durationMin} min</p>
            <p className="flex gap-2"><Badge tone="teal">{selected.status.replace('_', ' ')}</Badge><Badge>{selected.payment_status}</Badge></p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button onClick={() => { onStatus(selected._id, 'completed'); setSelected(null); }}>Mark completed</Button>
              <Button variant="secondary" onClick={() => { onStatus(selected._id, 'no_show'); setSelected(null); }}>No-show</Button>
              <Button variant="danger" onClick={() => { onStatus(selected._id, 'cancelled'); setSelected(null); }}>Cancel session</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
