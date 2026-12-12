import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Alert, Card } from '../../components/common/Field.jsx';
import SlotPicker from '../../components/scheduling/SlotPicker.jsx';
import { fmtDateTime, inr, browserTz } from '../../utils/format.js';

export default function BookingPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [me, setMe] = useState(null);
  const [choice, setChoice] = useState(null); // { type: 'service', service } | { type: 'package', pkg }
  const [slot, setSlot] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const tz = (user && user.timezone) || browserTz();

  useEffect(() => {
    Promise.all([api.get(`/therapists/public/${slug}`), api.get('/clients/portal/me')]).then(([p, m]) => {
      setProfile(p.data);
      setMe(m.data);
      if (!m.data.client.hasConsented || !m.data.client.intakeComplete) {
        navigate(`/${slug}/onboarding`, { replace: true });
        return;
      }
      const pre = p.data.therapist.services.find((s) => s._id === params.get('service'));
      setChoice(pre ? { type: 'service', service: pre } : p.data.therapist.services[0] ? { type: 'service', service: p.data.therapist.services[0] } : null);
    });
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!profile || !me) return <Loader />;

  const activePackages = me.packages.filter((p) => p.status === 'active' && p.sessionsTotal - p.sessionsUsed > 0);
  const duration = choice ? (choice.type === 'service' ? choice.service.durationMin : choice.pkg.durationMin) : 60;

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { start: slot.start, ...(choice.type === 'service' ? { serviceId: choice.service._id } : { clientPackageId: choice.pkg._id }) };
      const { data } = await api.post('/scheduling/book', body);
      if (data.needsPayment) navigate(`/${slug}/pay/session/${data.session._id}`);
      else navigate(`/${slug}/portal`, { state: { booked: true } });
    } catch (e) {
      setError(errMsg(e));
      if (e.response && e.response.data && e.response.data.code === 'SLOT_TAKEN') {
        setSlot(null);
        setRefreshKey((k) => k + 1); // slot vanished: reload the calendar
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Navbar brand={profile.therapist.name} brandTo={`/${slug}`} slug={slug} />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Book a session with {profile.therapist.name}</h1>

        <Card title="1. What would you like to book?">
          <div className="space-y-2">
            {profile.therapist.services.map((s) => (
              <label key={s._id} className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 hover:border-teal-400">
                <span className="flex items-center gap-3">
                  <input type="radio" name="choice" checked={choice && choice.type === 'service' && choice.service._id === s._id} onChange={() => { setChoice({ type: 'service', service: s }); setSlot(null); }} />
                  <span><b>{s.title}</b><br /><span className="text-xs text-slate-500">{s.durationMin} min</span></span>
                </span>
                <b>{s.price ? inr(s.price) : 'Free'}</b>
              </label>
            ))}
            {activePackages.map((p) => (
              <label key={p._id} className="flex cursor-pointer items-center justify-between rounded-lg border border-teal-200 bg-teal-50 p-3">
                <span className="flex items-center gap-3">
                  <input type="radio" name="choice" checked={choice && choice.type === 'package' && choice.pkg._id === p._id} onChange={() => { setChoice({ type: 'package', pkg: p }); setSlot(null); }} />
                  <span><b>Use package: {p.name}</b><br /><span className="text-xs text-slate-600">{p.sessionsTotal - p.sessionsUsed} sessions left · {p.durationMin} min</span></span>
                </span>
                <b>Prepaid</b>
              </label>
            ))}
          </div>
        </Card>

        {choice && (
          <Card title="2. Pick a time">
            <SlotPicker slug={slug} durationMin={duration} clientTz={tz} selected={slot} onSelect={setSlot} refreshKey={refreshKey} />
          </Card>
        )}

        {slot && (
          <Card title="3. Confirm">
            <p className="text-sm">{fmtDateTime(slot.start, tz)} ({tz}) · {duration} min</p>
            <p className="mt-1 text-sm text-slate-600">
              {choice.type === 'package' ? 'This uses one session from your package.' : choice.service.price ? `You will pay ${inr(choice.service.price)} next to confirm. The slot is held for a few minutes.` : 'This session is free.'}
            </p>
            <Alert>{error}</Alert>
            <Button className="mt-3" loading={busy} onClick={confirm}>{choice.type === 'service' && choice.service.price ? 'Continue to payment' : 'Confirm booking'}</Button>
          </Card>
        )}
        {!slot && <Alert>{error}</Alert>}
      </div>
    </div>
  );
}
