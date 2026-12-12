import { useEffect, useState } from 'react';
import api from '../../api/axiosInstance.js';
import { useEntitlement } from '../../hooks/useEntitlement.js';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Badge, Card, inputClass } from '../../components/common/Field.jsx';

export default function Leads() {
  const [leads, setLeads] = useState(null);
  const { can, promptUpgrade } = useEntitlement();

  const load = () => api.get('/leads').then((r) => setLeads(r.data.leads));
  useEffect(() => { load(); }, []);

  const setStatus = async (id, status) => {
    await api.patch(`/leads/${id}`, { status });
    load();
  };

  if (!leads) return <Loader />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Enquiries & leads</h1>
      {!can('leads') && (
        <Card>
          <p className="text-sm text-slate-600">You receive enquiries sent from your own page. Directory leads (matched to your specialization and languages) are part of a higher plan.</p>
          <Button className="mt-3" variant="secondary" onClick={() => promptUpgrade('leads', 'Directory lead distribution is not included in your plan.')}>Learn more</Button>
        </Card>
      )}
      <div className="space-y-3">
        {leads.map((l) => (
          <Card key={l._id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <b>{l.name}</b> <Badge>{l.source === 'directory' ? 'directory' : 'your page'}</Badge>
                <p className="text-sm text-slate-600">{l.email}{l.phone ? ` · ${l.phone}` : ''}</p>
              </div>
              <select className={`${inputClass} max-w-[10rem]`} value={l.status} onChange={(e) => setStatus(l._id, e.target.value)}>
                {['new', 'contacted', 'converted', 'closed'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            {l.message && <p className="mt-2 text-sm text-slate-700">{l.message}</p>}
            <p className="mt-1 text-xs text-slate-400">{new Date(l.createdAt).toLocaleString()}</p>
          </Card>
        ))}
        {!leads.length && <p className="text-sm text-slate-500">No enquiries yet.</p>}
      </div>
    </div>
  );
}
