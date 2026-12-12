import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Alert, Card } from '../../components/common/Field.jsx';
import { browserTz } from '../../utils/format.js';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export default function Register() {
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm();
  const [error, setError] = useState('');
  const [slugState, setSlugState] = useState(null); // {available, valid}
  const [slugTouched, setSlugTouched] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const name = watch('name') || '';
  const slug = watch('slug') || '';

  // Suggest a link from the name until the user edits it themselves
  useEffect(() => {
    if (!slugTouched) setValue('slug', slugify(name));
  }, [name, slugTouched, setValue]);

  // Live uniqueness check (debounced)
  useEffect(() => {
    if (slug.length < 3) { setSlugState(null); return undefined; }
    const t = setTimeout(() => {
      api.get('/therapists/slug-available', { params: { slug } }).then((r) => setSlugState(r.data)).catch(() => setSlugState(null));
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  const onSubmit = async (values) => {
    setError('');
    try {
      const { data } = await api.post('/auth/register', { ...values, timezone: browserTz() });
      login(data);
      navigate('/dashboard/profile');
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div>
      <Navbar />
      <div className="mx-auto mt-10 max-w-md px-4 pb-10">
        <Card title="Create your Unfazed link">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Alert>{error}</Alert>
            <Field label="Full name" placeholder="Dr. Meera Sharma" {...register('name', { required: 'Name is required' })} error={errors.name && errors.name.message} />
            <Field label="Email" type="email" {...register('email', { required: 'Email is required' })} error={errors.email && errors.email.message} />
            <Field
              label="Password"
              type="password"
              {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'At least 8 characters' } })}
              error={errors.password && errors.password.message}
            />
            <div>
              <Field
                label="Your link"
                {...register('slug', { onChange: () => setSlugTouched(true) })}
                hint={`${window.location.host}/${slug || 'your-name'}`}
              />
              {slugState && (
                <p className={`mt-1 text-xs ${slugState.available ? 'text-emerald-600' : 'text-red-600'}`}>
                  {!slugState.valid ? 'Use 3-40 letters, numbers or hyphens' : slugState.available ? '✓ Available' : '✗ Already taken'}
                </p>
              )}
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full">Create account</Button>
          </form>
          <p className="mt-4 text-sm text-slate-600">Already registered? <Link className="text-teal-700 hover:underline" to="/login">Log in</Link></p>
        </Card>
      </div>
    </div>
  );
}
