import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useEntitlement } from '../../hooks/useEntitlement.js';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert, Card } from '../../components/common/Field.jsx';
import StatCard from '../../components/analytics/StatCard.jsx';
import RevenueChart from '../../components/analytics/RevenueChart.jsx';
import { inr } from '../../utils/format.js';

export default function Analytics() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const { promptUpgrade } = useEntitlement();

  useEffect(() => {
    api.get('/analytics/overview').then((r) => setD(r.data)).catch((e) => setError(errMsg(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!d) return <Loader />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Analytics</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={`Revenue (last ${d.months} months)`} value={inr(d.totals.revenue)} sub={`${inr(d.totals.net)} after platform fees`} />
        <StatCard label="Active clients" value={d.activeClients} />
        <StatCard label="No-show rate" value={`${d.sessions.noShowRate}%`} sub={`${d.sessions.noShow} of ${d.sessions.completed + d.sessions.noShow} sessions`} />
        <StatCard label="Sessions completed" value={d.sessions.completed} />
      </div>

      <Card title="Revenue trend"><RevenueChart data={d.revenueTrend} /></Card>

      {d.advanced ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="No-show rate by month (%)">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.advanced.noShowTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" /><YAxis /><Tooltip />
                  <Bar dataKey="rate" name="No-show %" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Client retention">
            <p className="text-3xl font-bold">{d.advanced.retention.clients ? Math.round((d.advanced.retention.returning / d.advanced.retention.clients) * 100) : 0}%</p>
            <p className="text-sm text-slate-600">{d.advanced.retention.returning} of {d.advanced.retention.clients} clients came back for more than one session. Average {d.advanced.retention.avgSessions} sessions per client.</p>
            <h4 className="mb-1 mt-4 text-sm font-semibold">Revenue by type</h4>
            {d.advanced.byService.map((r) => <p key={r.kind} className="text-sm capitalize">{r.kind}s: <b>{inr(r.revenue)}</b> ({r.count})</p>)}
          </Card>
        </div>
      ) : (
        <Card title="Advanced analytics">
          <p className="text-sm text-slate-600">Unlock 12-month history, no-show trends, retention and revenue breakdowns.</p>
          <Button className="mt-3" onClick={() => promptUpgrade('analytics:advanced', 'Advanced analytics is not included in your plan.')}>Unlock advanced analytics</Button>
        </Card>
      )}
    </div>
  );
}
