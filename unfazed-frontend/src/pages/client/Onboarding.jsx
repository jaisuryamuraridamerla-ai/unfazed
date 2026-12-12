import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Alert, Card } from '../../components/common/Field.jsx';

// Static intake template + digital consent (checkbox + server timestamp, stored as an audit record)
export default function Onboarding() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { updateUser } = useAuth();
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  useEffect(() => {
    api.get('/clients/portal/me').then((r) => setMe(r.data));
  }, []);

  if (!me) return <Loader />;

  const onSubmit = async (v) => {
    setError('');
    try {
      const { consent, previousTherapy, ...intake } = v;
      await api.put('/clients/portal/intake', { ...intake, previousTherapy: previousTherapy === 'yes' });
      const { data } = await api.post('/clients/portal/consent', { agreed: consent === true });
      updateUser(data.client);
      navigate((location.state && location.state.next) || `/${slug}/book`);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div>
      <Navbar brandTo={`/${slug}`} brand="← Back" slug={slug} />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold">Before your first session</h1>
        <p className="mb-6 mt-1 text-sm text-slate-600">This helps your therapist prepare. Your answers are private to them.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <Alert>{error}</Alert>
          <Card title="About you">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Date of birth" type="date" {...register('dateOfBirth')} />
              <Field label="Gender" {...register('gender')} />
              <Field label="Occupation" {...register('occupation')} />
              <Field label="City" {...register('city')} />
              <Field label="Emergency contact name" {...register('emergencyContactName')} />
              <Field label="Emergency contact phone" {...register('emergencyContactPhone')} />
            </div>
          </Card>
          <Card title="What brings you here?">
            <div className="space-y-4">
              <Field label="Main concern *" as="textarea" rows={3} {...register('presentingConcern', { required: 'Please tell us a little' })} error={errors.presentingConcern && errors.presentingConcern.message} />
              <Field label="How long has this been going on?" {...register('concernDuration')} />
              <Field label="What would you like to achieve?" as="textarea" rows={2} {...register('goals')} />
            </div>
          </Card>
          <Card title="History">
            <div className="space-y-4">
              <Field label="Have you been in therapy before?" as="select" {...register('previousTherapy')}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </Field>
              <Field label="Relevant medical history" as="textarea" rows={2} {...register('medicalHistory')} />
              <Field label="Current medications" as="textarea" rows={2} {...register('medications')} />
            </div>
          </Card>
          <Card title="Consent">
            <p className="mb-3 text-sm text-slate-600">{me.client.consentText}</p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" {...register('consent', { required: 'You must agree to continue' })} />
              <span>I have read and agree. (Your agreement is saved with the date and time.)</span>
            </label>
            {errors.consent && <p className="mt-1 text-xs text-red-600">{errors.consent.message}</p>}
          </Card>
          <Button type="submit" loading={isSubmitting}>Save and continue</Button>
        </form>
      </div>
    </div>
  );
}
