import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { SERVER_ROOT } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEntitlement } from '../../hooks/useEntitlement.js';
import Loader from '../../components/common/Loader.jsx';
import { Badge, Card } from '../../components/common/Field.jsx';
import StatCard from '../../components/analytics/StatCard.jsx';
import { fmtDateTime, inr } from '../../utils/format.js';

export default function Dashboard() {
  const { user } = useAuth();
  const { summary } = useEntitlement();
  const [sessions, setSessions] = useState(null);
  const [stats, setStats] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.get('/scheduling/sessions', { params: { from: new Date().toISOString(), status: 'booked' } }).then((r) => setSessions(r.data.sessions));
    api.get('/analytics/overview').then((r) => setStats(r.data));
  }, []);

  if (!sessions || !stats || !summary) return <Loader />;

  const link = `${window.location.origin}/${user.slug}`;
  const cap = summary.usage.activeClients;
  const thisMonth = stats.revenueTrend[stats.revenueTrend.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back, {user.name.split(' ').slice(0, 2).join(' ')}</h1>
        <p className="text-sm text-slate-600">Here's your practice at a glance.</p>
      </div>

      <Card>
        <p className="text-sm text-slate-500">Your branded link</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <code className="rounded bg-slate-100 px-3 py-1.5 text-sm">{link}</code>
          <button className="text-sm text-teal-700 hover:underline" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied!' : 'Copy'}</button>
          <a className="text-sm text-slate-500 hover:underline" href={`${SERVER_ROOT}/og/${user.slug}`} target="_blank" rel="noreferrer">Link with rich preview ↗</a>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active clients" value={cap.limit == null ? cap.current : `${cap.current} / ${cap.limit}`} sub={cap.limit == null ? 'Unlimited on your plan' : 'Plan limit'} />
        <StatCard label="Upcoming sessions" value={sessions.length} />
        <StatCard label="This month's revenue" value={inr(thisMonth ? thisMonth.gross : 0)} />
        <StatCard label="No-show rate" value={`${stats.sessions.noShowRate}%`} />
      </div>

      <Card title="Upcoming sessions" action={<Link className="text-sm text-teal-700" to="/dashboard/schedule">Open calendar →</Link>}>
        {!sessions.length && <p className="text-sm text-slate-500">No upcoming sessions. Share your link to get bookings.</p>}
        <ul className="divide-y divide-slate-100">
          {sessions.slice(0, 8).map((s) => (
            <li key={s._id} className="flex items-center justify-between py-2 text-sm">
              <span><b>{s.client_id && s.client_id.name}</b> · {fmtDateTime(s.start, user.timezone)}</span>
              <Badge tone={s.payment_status === 'pending' ? 'amber' : 'green'}>{s.payment_status === 'pending' ? 'awaiting payment' : 'confirmed'}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
