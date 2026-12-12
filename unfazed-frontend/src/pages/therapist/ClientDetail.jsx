import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Loader from '../../components/common/Loader.jsx';
import { Alert, Badge, Card, inputClass } from '../../components/common/Field.jsx';
import ClientCard from '../../components/crm/ClientCard.jsx';
import InvoiceView from '../../components/payments/InvoiceView.jsx';
import { fmtDateTime, inr } from '../../utils/format.js';
import { sanitizeHtml } from '../../utils/sanitize.js';

// One page that aggregates session history + payment history + notes for a client
export default function ClientDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get(`/clients/${id}`).then((r) => setD(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = async (status) => {
    try {
      await api.patch(`/clients/${id}`, { status });
      load();
    } catch (e) {
      setError(errMsg(e)); // an UPGRADE_REQUIRED here is also shown as the upgrade modal
    }
  };

  if (error && !d) return <Alert>{error}</Alert>;
  if (!d) return <Loader />;
  const { client, sessions, payments, notes, packages } = d;
  const tz = user.timezone;

  return (
    <div className="space-y-5">
      <Link to="/dashboard/clients" className="text-sm text-slate-500 hover:underline">← All clients</Link>
      <ClientCard client={client} />
      <Alert>{error}</Alert>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Status">
          <select className={`${inputClass} max-w-[12rem]`} value={client.status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Active</option><option value="paused">Paused</option><option value="discharged">Discharged</option><option value="lead">Lead</option>
          </select>
        </Card>
        <Card title="Consent record (audit trail)">
          {!client.consents.length && <p className="text-sm text-slate-500">No consent recorded yet.</p>}
          {client.consents.map((c) => (
            <p key={c._id} className="text-sm">✓ Agreed ({c.version}) on {fmtDateTime(c.agreedAt, tz)}{c.ip ? ` · IP ${c.ip}` : ''}</p>
          ))}
        </Card>
      </div>

      {client.intake && (
        <Card title="Intake form">
          <dl className="grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">
            {[['Main concern', client.intake.presentingConcern], ['Duration', client.intake.concernDuration], ['Goals', client.intake.goals], ['Previous therapy', client.intake.previousTherapy ? 'Yes' : 'No'], ['Medical history', client.intake.medicalHistory], ['Medications', client.intake.medications], ['Occupation', client.intake.occupation], ['Emergency contact', [client.intake.emergencyContactName, client.intake.emergencyContactPhone].filter(Boolean).join(' · ')]]
              .filter(([, v]) => v)
              .map(([k, v]) => (<div key={k}><dt className="text-slate-500">{k}</dt><dd>{v}</dd></div>))}
          </dl>
        </Card>
      )}

      <Card title="Session history">
        <ul className="divide-y divide-slate-100 text-sm">
          {sessions.map((s) => (
            <li key={s._id} className="flex items-center justify-between py-2">
              <span>{fmtDateTime(s.start, tz)} · {s.serviceTitle}</span>
              <span className="flex gap-2"><Badge tone={s.status === 'completed' ? 'green' : s.status === 'booked' ? 'teal' : 'amber'}>{s.status.replace('_', ' ')}</Badge><Badge>{s.payment_status}</Badge></span>
            </li>
          ))}
          {!sessions.length && <li className="py-2 text-slate-500">No sessions yet.</li>}
        </ul>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Payment history">
          <ul className="divide-y divide-slate-100 text-sm">
            {payments.map((p) => (
              <li key={p._id} className="flex items-center justify-between py-2">
                <span>{p.description} <Badge tone={p.status === 'paid' ? 'green' : 'slate'}>{p.status}</Badge></span>
                <span className="flex items-center gap-3"><b>{inr(p.amount)}</b>{p.status === 'paid' && <InvoiceView payment={p} label="Invoice" />}</span>
              </li>
            ))}
            {!payments.length && <li className="py-2 text-slate-500">No payments yet.</li>}
          </ul>
          {packages.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-3 text-sm">
              {packages.map((p) => <p key={p._id}>{p.name}: {p.sessionsTotal - p.sessionsUsed}/{p.sessionsTotal} left <Badge>{p.status}</Badge></p>)}
            </div>
          )}
        </Card>

        <Card title="Notes" action={<Link className="text-sm text-teal-700" to={`/dashboard/notes?client=${client._id}`}>Write a note →</Link>}>
          <ul className="space-y-3 text-sm">
            {notes.map((n) => (
              <li key={n._id} className="rounded-lg border border-slate-200 p-3">
                <div className="mb-1 flex items-center justify-between">
                  <b>{n.title || 'Untitled note'}</b>
                  <Badge tone={n.type === 'private' ? 'red' : 'green'}>{n.type}</Badge>
                </div>
                {n.content && <div className="line-clamp-3 text-slate-600" dangerouslySetInnerHTML={{ __html: sanitizeHtml(n.content) }} />}
              </li>
            ))}
            {!notes.length && <li className="text-slate-500">No notes yet.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
