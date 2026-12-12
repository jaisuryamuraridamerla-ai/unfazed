import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../../api/axiosInstance.js';
import Loader from '../../components/common/Loader.jsx';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert, Field, inputClass } from '../../components/common/Field.jsx';
import ClientTable from '../../components/crm/ClientTable.jsx';
import { useEntitlement } from '../../hooks/useEntitlement.js';

export default function Clients() {
  const [clients, setClients] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('name');
  const [order, setOrder] = useState('asc');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();
  const { summary, refresh } = useEntitlement();

  const load = () =>
    api.get('/clients', { params: { search, status, sort, order } }).then((r) => setClients(r.data.clients));

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce typing
    return () => clearTimeout(t);
  }, [search, status, sort, order]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSort = (id) => {
    if (sort === id) setOrder(order === 'asc' ? 'desc' : 'asc');
    else { setSort(id); setOrder('asc'); }
  };

  const add = async (v) => {
    setError('');
    try {
      await api.post('/clients', { ...v, tags: v.tags ? v.tags.split(',').map((t) => t.trim()).filter(Boolean) : [] });
      setOpen(false);
      reset();
      load();
      refresh();
    } catch (e) {
      // 403 UPGRADE_REQUIRED already opened the upgrade modal via the axios interceptor
      if (!(e.response && e.response.data && e.response.data.code === 'UPGRADE_REQUIRED')) setError(errMsg(e));
      else setOpen(false);
    }
  };

  const usage = summary && summary.usage.activeClients;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Clients</h1>
          {usage && <p className="text-sm text-slate-500">{usage.current}{usage.limit != null ? ` of ${usage.limit}` : ''} active clients</p>}
        </div>
        <Button onClick={() => setOpen(true)}>+ Add client</Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <input className={`${inputClass} max-w-xs`} placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={`${inputClass} max-w-[10rem]`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="discharged">Discharged</option>
          <option value="lead">Lead</option>
        </select>
      </div>

      {!clients ? <Loader /> : <ClientTable clients={clients} sort={sort} order={order} onSort={onSort} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Add a client">
        <form onSubmit={handleSubmit(add)} className="space-y-3">
          <Alert>{error}</Alert>
          <Field label="Name" {...register('name', { required: true })} />
          <Field label="Email" type="email" {...register('email', { required: true })} />
          <Field label="Phone" {...register('phone')} />
          <Field label="Tags (comma separated)" {...register('tags')} />
          <Button type="submit" loading={isSubmitting}>Add client</Button>
        </form>
      </Modal>
    </div>
  );
}
