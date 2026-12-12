import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useEntitlement } from '../../hooks/useEntitlement.js';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert, Badge, Card, Field } from '../../components/common/Field.jsx';
import StatCard from '../../components/analytics/StatCard.jsx';
import InvoiceView from '../../components/payments/InvoiceView.jsx';
import { inr } from '../../utils/format.js';

export default function Payments() {
  const [data, setData] = useState(null);
  const [packages, setPackages] = useState(null);
  const [error, setError] = useState('');
  const { can, promptUpgrade, summary, refresh } = useEntitlement();
  const { register, handleSubmit, reset } = useForm({ defaultValues: { sessionCount: 6, durationMin: 60, validityDays: 90 } });

  const load = () => {
    api.get('/payments').then((r) => setData(r.data));
    api.get('/payments/packages').then((r) => setPackages(r.data.packages));
  };
  useEffect(load, []);

  const create = async (v) => {
    setError('');
    if (!can('packages')) return promptUpgrade('packages', 'Session packages are not included in your plan.');
    try {
      await api.post('/payments/packages', {
        name: v.name, sessionCount: Number(v.sessionCount), pricePerSession: Number(v.pricePerSession),
        validityDays: Number(v.validityDays), durationMin: Number(v.durationMin),
      });
      reset();
      load();
      refresh();
    } catch (e) {
      if (!(e.response && e.response.data && e.response.data.code === 'UPGRADE_REQUIRED')) setError(errMsg(e));
    }
    return undefined;
  };

  const toggle = async (p) => {
    await api.put(`/payments/packages/${p._id}`, { active: !p.active });
    load();
    refresh();
  };

  if (!data || !packages || !summary) return <Loader />;
  const u = summary.usage.packages;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Payments & packages</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Gross collected" value={inr(data.totals.gross)} />
        <StatCard label="Platform fees" value={inr(data.totals.fees)} />
        <StatCard label="Net to you" value={inr(data.totals.net)} />
      </div>

      <Card title="Transactions">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500"><tr><th className="py-2">Date</th><th>Client</th><th>For</th><th>Amount</th><th>Fee</th><th>Net</th><th>Status</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.payments.map((p) => (
                <tr key={p._id}>
                  <td className="py-2">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td>{p.client_id && p.client_id.name}</td>
                  <td>{p.description}</td>
                  <td>{inr(p.amount)}</td><td>{inr(p.platform_fee)}</td><td>{inr(p.net_amount)}</td>
                  <td><Badge tone={p.status === 'paid' ? 'green' : p.status === 'failed' ? 'red' : 'amber'}>{p.status}</Badge></td>
                  <td>{p.status === 'paid' && <InvoiceView payment={p} label="Invoice" />}</td>
                </tr>
              ))}
              {!data.payments.length && <tr><td colSpan="8" className="py-6 text-center text-slate-500">No payments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Session packages">
        <p className="mb-3 text-sm text-slate-500">{u.current}{u.limit != null ? ` of ${u.limit}` : ''} active packages</p>
        <div className="mb-4 space-y-2">
          {packages.map((p) => (
            <div key={p._id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
              <span><b>{p.name}</b> · {p.sessionCount} × {inr(p.pricePerSession)} = {inr(p.totalPrice)} · valid {p.validityDays} days</span>
              <button className="text-teal-700" onClick={() => toggle(p)}>{p.active ? 'Deactivate' : 'Activate'}</button>
            </div>
          ))}
          {!packages.length && <p className="text-sm text-slate-500">No packages yet.</p>}
        </div>
        <form onSubmit={handleSubmit(create)} className="grid gap-3 md:grid-cols-6">
          <Field className="md:col-span-2" label="Name" {...register('name', { required: true })} />
          <Field label="Sessions" as="select" {...register('sessionCount')}><option>3</option><option>6</option><option>12</option></Field>
          <Field label="Rate / session (₹)" type="number" {...register('pricePerSession', { required: true })} />
          <Field label="Valid (days)" type="number" {...register('validityDays')} />
          <Field label="Minutes" as="select" {...register('durationMin')}><option>30</option><option>45</option><option>60</option><option>90</option></Field>
          <div className="md:col-span-6"><Alert>{error}</Alert><Button type="submit" className="mt-2">Create package</Button></div>
        </form>
      </Card>
    </div>
  );
}
