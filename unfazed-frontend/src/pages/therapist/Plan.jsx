import { useState } from 'react';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useEntitlement } from '../../hooks/useEntitlement.js';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert } from '../../components/common/Field.jsx';
import { inr } from '../../utils/format.js';

// Everything on this page (names, prices, caps, bullets) comes from SubscriptionTierConfig in the DB.
export default function Plan() {
  const { summary, refresh } = useEntitlement();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  if (!summary) return <Loader />;

  const choose = async (name) => {
    setBusy(name);
    setMsg('');
    try {
      await api.put('/therapists/me/tier', { tier: name });
      await refresh();
      setMsg('Plan updated.');
    } catch (e) {
      setMsg(errMsg(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Plan & usage</h1>
        <p className="text-sm text-slate-600">
          Active clients: {summary.usage.activeClients.current}{summary.usage.activeClients.limit != null ? ` / ${summary.usage.activeClients.limit}` : ' (unlimited)'}
        </p>
      </div>
      <Alert kind="info">{msg}</Alert>
      <p className="text-xs text-slate-500">Demo: switching plans is instant. A production build would collect the subscription payment through Razorpay first.</p>
      <div className="grid gap-5 md:grid-cols-3">
        {summary.tiers.map((t) => {
          const current = t.name === summary.tier.name;
          return (
            <div key={t.name} className={`flex flex-col rounded-2xl border p-5 ${current ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white'}`}>
              <h3 className="text-lg font-semibold">{t.displayName}</h3>
              <p className="mt-1 text-3xl font-bold">{t.priceMonthly ? inr(t.priceMonthly) : 'Free'}<span className="text-sm font-normal text-slate-500">{t.priceMonthly ? '/month' : ''}</span></p>
              <p className="mt-1 text-xs text-slate-500">{t.platformFeePercent}% platform fee per payment</p>
              <ul className="my-4 flex-1 space-y-1.5 text-sm">{t.highlights.map((h) => <li key={h}>✓ {h}</li>)}</ul>
              {current ? <Button disabled variant="secondary">Current plan</Button> : <Button loading={busy === t.name} onClick={() => choose(t.name)}>{t.rank > summary.tiers.find((x) => x.name === summary.tier.name).rank ? 'Upgrade' : 'Switch'} to {t.displayName}</Button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
