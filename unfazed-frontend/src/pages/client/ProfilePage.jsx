import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg, SERVER_ROOT } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Alert, Card } from '../../components/common/Field.jsx';
import Hero from '../../components/profile/Hero.jsx';
import About from '../../components/profile/About.jsx';
import ServiceCard from '../../components/profile/ServiceCard.jsx';
import { useDocumentMeta } from '../../utils/meta.js';
import { inr } from '../../utils/format.js';

export default function ProfilePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const servicesRef = useRef(null);
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();

  useEffect(() => {
    api.get(`/therapists/public/${slug}`).then((r) => setData(r.data)).catch(() => setNotFound(true));
  }, [slug]);

  const t = data && data.therapist;
  useDocumentMeta({
    title: t ? `${t.name} - ${t.title}` : 'Unfazed',
    description: t ? (t.bio || `Book a session with ${t.name}`).slice(0, 200) : '',
    image: t && t.photoUrl,
  });

  if (notFound) {
    return (
      <div><Navbar /><div className="p-16 text-center"><h1 className="text-2xl font-bold">Page not found</h1><p className="mt-2 text-slate-600">No therapist at /{slug}.</p><Link className="mt-4 inline-block text-teal-700" to="/">Go home</Link></div></div>
    );
  }
  if (!data) return <Loader />;

  const book = (service) => {
    if (role === 'client') navigate(`/${slug}/book${service ? `?service=${service._id}` : ''}`);
    else navigate(`/${slug}/login`, { state: { next: `/${slug}/book${service ? `?service=${service._id}` : ''}` } });
  };

  const sendEnquiry = async (values) => {
    setError('');
    try {
      await api.post(`/leads/public/${slug}`, values);
      setSent(true);
      reset();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const shareUrl = `${SERVER_ROOT}/og/${slug}`;

  return (
    <div>
      <Navbar brand={t.name} brandTo={`/${slug}`} slug={slug} />
      <Hero therapist={t} onBookClick={() => servicesRef.current && servicesRef.current.scrollIntoView({ behavior: 'smooth' })} />
      <About therapist={t} />

      <section ref={servicesRef} className="mx-auto max-w-5xl px-4 pb-10">
        <h2 className="mb-4 text-xl font-semibold">Services</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {t.services.map((s) => <ServiceCard key={s._id} service={s} onBook={book} />)}
        </div>
      </section>

      {data.packages.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 pb-10">
          <h2 className="mb-4 text-xl font-semibold">Session packages</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {data.packages.map((p) => (
              <Card key={p._id}>
                <h3 className="font-semibold">{p.name}</h3>
                <p className="mt-1 text-sm text-slate-600">{p.sessionCount} sessions · {inr(p.pricePerSession)} each · valid {p.validityDays} days</p>
                <p className="mt-2 text-lg font-bold">{inr(p.totalPrice)}</p>
                <Button
                  className="mt-3 w-full"
                  onClick={() => (role === 'client' ? navigate(`/${slug}/pay/package/${p._id}`) : navigate(`/${slug}/login`, { state: { next: `/${slug}/pay/package/${p._id}` } }))}
                >
                  Buy package
                </Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-xl px-4 pb-16">
        <Card title="Have a question first?">
          {sent ? (
            <Alert kind="success">Thanks! {t.name} will get back to you soon.</Alert>
          ) : (
            <form onSubmit={handleSubmit(sendEnquiry)} className="space-y-3">
              <Alert>{error}</Alert>
              <Field label="Your name" {...register('name', { required: true })} />
              <Field label="Email" type="email" {...register('email', { required: true })} />
              <Field label="Phone (optional)" {...register('phone')} />
              <Field label="Message" as="textarea" rows={3} {...register('message')} />
              <Button type="submit" loading={isSubmitting}>Send enquiry</Button>
            </form>
          )}
        </Card>
        <p className="mt-6 text-center text-xs text-slate-400">Share this page: <a className="underline" href={shareUrl}>{shareUrl}</a> (shows a rich preview on WhatsApp/LinkedIn)</p>
      </section>
    </div>
  );
}
