import { useEffect, useState } from 'react';
import api, { errMsg, SERVER_ROOT } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert, Card, Field } from '../../components/common/Field.jsx';
import { TIMEZONES, inr } from '../../utils/format.js';

const csv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [f, setF] = useState({
    name: user.name, title: user.title || '', bio: user.bio || '', city: user.city || '', slug: user.slug, timezone: user.timezone || 'Asia/Kolkata',
    specializations: (user.specializations || []).join(', '), languages: (user.languages || []).join(', '), qualifications: (user.qualifications || []).join(', '),
    services: user.services || [],
  });
  const [slugState, setSlugState] = useState(null);
  const [msg, setMsg] = useState({ kind: 'info', text: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (f.slug === user.slug || f.slug.length < 3) { setSlugState(null); return undefined; }
    const t = setTimeout(() => api.get('/therapists/slug-available', { params: { slug: f.slug } }).then((r) => setSlugState(r.data)), 350);
    return () => clearTimeout(t);
  }, [f.slug, user.slug]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setService = (i, k, v) => setF({ ...f, services: f.services.map((s, j) => (j === i ? { ...s, [k]: v } : s)) });

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/therapists/me', {
        ...f,
        specializations: csv(f.specializations), languages: csv(f.languages), qualifications: csv(f.qualifications),
        services: f.services.map((s) => ({ ...s, price: Number(s.price), durationMin: Number(s.durationMin) })),
      });
      updateUser(data.therapist);
      setMsg({ kind: 'success', text: 'Profile saved. Your public page is updated.' });
    } catch (e) {
      setMsg({ kind: 'error', text: errMsg(e) });
    } finally {
      setSaving(false);
    }
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('photo', file);
    try {
      const { data } = await api.post('/therapists/me/photo', form);
      updateUser({ photoUrl: data.photoUrl });
      setMsg({ kind: 'success', text: 'Photo updated.' });
    } catch (err) {
      setMsg({ kind: 'error', text: errMsg(err) });
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">My profile</h1>
      <Alert kind={msg.kind}>{msg.text}</Alert>

      <Card title="Public page">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Name" value={f.name} onChange={set('name')} />
          <Field label="Title" value={f.title} onChange={set('title')} />
          <div>
            <Field label="Your link" value={f.slug} onChange={set('slug')} hint={`${window.location.host}/${f.slug}`} />
            {slugState && <p className={`mt-1 text-xs ${slugState.available ? 'text-emerald-600' : 'text-red-600'}`}>{slugState.available ? '✓ Available' : '✗ Not available'}</p>}
          </div>
          <Field label="City" value={f.city} onChange={set('city')} />
          <Field label="Timezone" as="select" value={f.timezone} onChange={set('timezone')}>{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</Field>
          <label className="block"><span className="mb-1 block text-sm font-medium">Photo</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} className="text-sm" /></label>
        </div>
        <Field className="mt-4" label="Bio" as="textarea" rows={4} value={f.bio} onChange={set('bio')} />
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Field label="Specializations (comma separated)" value={f.specializations} onChange={set('specializations')} />
          <Field label="Languages" value={f.languages} onChange={set('languages')} />
          <Field label="Qualifications" value={f.qualifications} onChange={set('qualifications')} />
        </div>
      </Card>

      <Card title="Services">
        <div className="space-y-4">
          {f.services.map((s, i) => (
            <div key={s._id || i} className="grid gap-3 rounded-lg border border-slate-200 p-3 md:grid-cols-5">
              <Field className="md:col-span-2" label="Title" value={s.title} onChange={(e) => setService(i, 'title', e.target.value)} />
              <Field label="Minutes" as="select" value={s.durationMin} onChange={(e) => setService(i, 'durationMin', e.target.value)}>{[30, 45, 60, 90].map((d) => <option key={d}>{d}</option>)}</Field>
              <Field label={`Price (${inr(s.price)})`} type="number" min="0" value={s.price} onChange={(e) => setService(i, 'price', e.target.value)} />
              <button className="self-end pb-2 text-sm text-red-600" onClick={() => setF({ ...f, services: f.services.filter((_, j) => j !== i) })}>Remove</button>
              <Field className="md:col-span-5" label="Description" value={s.description || ''} onChange={(e) => setService(i, 'description', e.target.value)} />
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-3" onClick={() => setF({ ...f, services: [...f.services, { title: 'New service', durationMin: 60, price: 1000, description: '' }] })}>+ Add service</Button>
        <p className="mt-2 text-xs text-slate-500">Set price to 0 for a free intro call. Session durations must also be enabled under Schedule → Availability.</p>
      </Card>

      <Button onClick={save} loading={saving}>Save profile</Button>
      <p className="text-xs text-slate-400">Rich link preview for sharing: {SERVER_ROOT}/og/{user.slug}</p>
    </div>
  );
}
