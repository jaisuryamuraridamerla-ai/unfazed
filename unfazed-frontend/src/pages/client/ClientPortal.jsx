import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert, Badge, Card } from '../../components/common/Field.jsx';
import ChatWindow from '../../components/chat/ChatWindow.jsx';
import InvoiceView from '../../components/payments/InvoiceView.jsx';
import { fmtDateTime, inr } from '../../utils/format.js';
import { sanitizeHtml } from '../../utils/sanitize.js';

const TABS = ['Sessions', 'Packages', 'Notes', 'Messages', 'Payments'];
const statusTone = { booked: 'teal', completed: 'green', cancelled: 'red', no_show: 'amber' };

export default function ClientPortal() {
  const { slug } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('Sessions');
  const [error, setError] = useState('');

  const load = () => api.get('/clients/portal/me').then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => {
    load();
    api.get(`/therapists/public/${slug}`).then((r) => setProfile(r.data));
  }, [slug]);

  if (!data || !profile) return <Loader />;
  const tz = data.client.timezone;
  const now = Date.now();
  const upcoming = data.sessions.filter((s) => s.status === 'booked' && new Date(s.end) > now);
  const past = data.sessions.filter((s) => !upcoming.includes(s));

  const cancel = async (id) => {
    if (!window.confirm('Cancel this session?')) return;
    try {
      await api.post(`/scheduling/sessions/${id}/cancel`);
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div>
      <Navbar brand={profile.therapist.name} brandTo={`/${slug}`} slug={slug} />
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Hi {user.name.split(' ')[0]} 👋</h1>
            <p className="text-sm text-slate-600">Your portal with {profile.therapist.name}</p>
          </div>
          <Link to={`/${slug}/book`}><Button>Book a session</Button></Link>
        </div>

        {location.state && location.state.paid && <Alert kind="success">Payment received - your session is confirmed. An invoice is in the Payments tab.</Alert>}
        {location.state && location.state.booked && <Alert kind="success">Your session is booked!</Alert>}
        {(!data.client.hasConsented || !data.client.intakeComplete) && (
          <Alert kind="info">Please <Link className="underline" to={`/${slug}/onboarding`}>complete your intake form and consent</Link> before your first session.</Alert>
        )}
        <Alert>{error}</Alert>

        <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap px-4 py-2 text-sm ${tab === t ? 'border-b-2 border-teal-600 font-medium text-teal-700' : 'text-slate-500'}`}>{t}</button>
          ))}
        </div>

        {tab === 'Sessions' && (
          <div className="space-y-4">
            <Card title="Upcoming">
              {!upcoming.length && <p className="text-sm text-slate-500">Nothing booked yet.</p>}
              <ul className="divide-y divide-slate-100">
                {upcoming.map((s) => (
                  <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium">{s.serviceTitle}</p>
                      <p className="text-sm text-slate-600">{fmtDateTime(s.start, tz)} · {s.durationMin} min</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.payment_status === 'pending' ? <Link to={`/${slug}/pay/session/${s._id}`}><Button>Pay now</Button></Link> : <Badge tone="green">Confirmed</Badge>}
                      <Button variant="secondary" onClick={() => cancel(s._id)}>Cancel</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Past sessions">
              {!past.length && <p className="text-sm text-slate-500">No past sessions.</p>}
              <ul className="divide-y divide-slate-100">
                {past.map((s) => (
                  <li key={s._id} className="flex items-center justify-between py-2 text-sm">
                    <span>{fmtDateTime(s.start, tz)} · {s.serviceTitle}</span>
                    <Badge tone={statusTone[s.status]}>{s.status.replace('_', ' ')}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {tab === 'Packages' && (
          <div className="space-y-4">
            {data.packages.map((p) => (
              <Card key={p._id}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm text-slate-600">{p.sessionsRemaining} of {p.sessionsTotal} sessions left{p.expiresAt ? ` · expires ${new Date(p.expiresAt).toLocaleDateString()}` : ''}</p>
                  </div>
                  <Badge tone={p.status === 'active' ? 'green' : 'slate'}>{p.status}</Badge>
                </div>
              </Card>
            ))}
            {!data.packages.length && <p className="text-sm text-slate-500">No packages yet.</p>}
            {profile.packages.length > 0 && (
              <Card title="Buy a package">
                <div className="space-y-2">
                  {profile.packages.map((p) => (
                    <div key={p._id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                      <span className="text-sm"><b>{p.name}</b> · {p.sessionCount} sessions · {inr(p.totalPrice)}</span>
                      <Link to={`/${slug}/pay/package/${p._id}`}><Button variant="secondary">Buy</Button></Link>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {tab === 'Notes' && (
          <Card title="Notes shared with you">
            {!data.notes.length && <p className="text-sm text-slate-500">Your therapist has not shared any notes yet.</p>}
            <div className="space-y-4">
              {data.notes.map((n) => (
                <article key={n._id} className="rounded-lg border border-slate-200 p-4">
                  <h4 className="font-medium">{n.title || 'Note'}</h4>
                  <p className="text-xs text-slate-400">{fmtDateTime(n.createdAt, tz)}</p>
                  {n.content && <div className="prose mt-2 text-sm" dangerouslySetInnerHTML={{ __html: sanitizeHtml(n.content) }} />}
                  {n.fields && Object.entries(n.fields).filter(([, v]) => v).map(([k, v]) => (
                    <p key={k} className="mt-2 text-sm"><b className="capitalize">{k}: </b>{v}</p>
                  ))}
                </article>
              ))}
            </div>
          </Card>
        )}

        {tab === 'Messages' && (profile.features.chat ? <ChatWindow tz={tz} /> : <Alert kind="info">Chat isn't enabled for this therapist.</Alert>)}

        {tab === 'Payments' && (
          <Card title="Payments & invoices">
            {!data.payments.length && <p className="text-sm text-slate-500">No payments yet.</p>}
            <ul className="divide-y divide-slate-100">
              {data.payments.map((p) => (
                <li key={p._id} className="flex items-center justify-between py-2 text-sm">
                  <span>{p.description} · {new Date(p.paidAt).toLocaleDateString()}</span>
                  <span className="flex items-center gap-4"><b>{inr(p.amount)}</b><InvoiceView payment={p} /></span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
