import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Alert, Card } from '../../components/common/Field.jsx';
import { browserTz } from '../../utils/format.js';

export default function ClientAuth() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();

  const onSubmit = async (values) => {
    setError('');
    try {
      const url = mode === 'login' ? '/auth/client/login' : '/auth/client/register';
      const payload = { ...values, therapistSlug: slug, ...(mode === 'register' ? { timezone: browserTz() } : {}) };
      const { data } = await api.post(url, payload);
      login(data);
      const next = location.state && location.state.next;
      // New clients must finish intake + consent before their first booking
      if (mode === 'register' || !data.client.hasConsented || !data.client.intakeComplete) {
        navigate(`/${slug}/onboarding`, { state: { next } });
      } else {
        navigate(next || `/${slug}/portal`);
      }
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div>
      <Navbar brandTo={`/${slug}`} brand="← Back" slug={slug} />
      <div className="mx-auto mt-10 max-w-md px-4">
        <Card title={mode === 'login' ? 'Log in to your portal' : 'Create your client account'}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Alert>{error}</Alert>
            {mode === 'register' && <Field label="Full name" {...register('name', { required: true })} />}
            <Field label="Email" type="email" {...register('email', { required: true })} />
            {mode === 'register' && <Field label="Phone" {...register('phone')} />}
            <Field label="Password" type="password" hint={mode === 'register' ? 'At least 8 characters' : undefined} {...register('password', { required: true, minLength: 8 })} />
            <Button type="submit" loading={isSubmitting} className="w-full">{mode === 'login' ? 'Log in' : 'Create account'}</Button>
          </form>
          <p className="mt-4 text-sm text-slate-600">
            {mode === 'login' ? 'First time here? ' : 'Already have an account? '}
            <button className="text-teal-700 hover:underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
              {mode === 'login' ? 'Create an account' : 'Log in'}
            </button>
          </p>
          <p className="mt-2 text-xs text-slate-400">You are a therapist? <Link className="underline" to="/login">Therapist login</Link></p>
        </Card>
      </div>
    </div>
  );
}
