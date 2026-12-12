import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Alert, Card } from '../../components/common/Field.jsx';

export default function Login() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (values) => {
    setError('');
    try {
      const { data } = await api.post('/auth/login', values);
      login(data);
      navigate('/dashboard');
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div>
      <Navbar />
      <div className="mx-auto mt-12 max-w-md px-4">
        <Card title="Therapist login">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Alert>{error}</Alert>
            <Field label="Email" type="email" {...register('email', { required: 'Email is required' })} error={errors.email && errors.email.message} />
            <Field label="Password" type="password" {...register('password', { required: 'Password is required' })} error={errors.password && errors.password.message} />
            <Button type="submit" loading={isSubmitting} className="w-full">Log in</Button>
          </form>
          <p className="mt-4 text-sm text-slate-600">New here? <Link className="text-teal-700 hover:underline" to="/register">Create your link</Link></p>
        </Card>
      </div>
    </div>
  );
}
