import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar.jsx';

const points = [
  ['One branded link', 'Share unfazed.in/your-name. Clients see your profile, book, pay and chat there.'],
  ['Scheduling that handles timezones', 'You set hours once. Clients see slots in their own timezone and double-booking is impossible.'],
  ['Payments and GST invoices', 'Razorpay checkout, packages and automatic invoice PDFs.'],
  ['Private vs shared notes', 'Clinical notes stay private. Only what you share ever reaches the client portal.'],
];

export default function Home() {
  return (
    <div>
      <Navbar />
      <section className="mx-auto max-w-5xl px-4 py-20 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">Run your entire therapy practice from one link.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
          Client acquisition, scheduling, payments, clinical notes and analytics for therapists in India.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/register" className="rounded-lg bg-teal-600 px-5 py-3 font-medium text-white hover:bg-teal-700">Create your link</Link>
          <Link to="/login" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700 hover:bg-slate-50">Log in</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-20 md:grid-cols-2">
        {points.map(([t, d]) => (
          <div key={t} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
