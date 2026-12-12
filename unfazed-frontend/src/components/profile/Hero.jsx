import { Link } from 'react-router-dom';
import { initials } from '../../utils/format.js';

export default function Hero({ therapist, onBookClick }) {
  return (
    <section className="bg-gradient-to-br from-teal-50 to-sky-50">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-14 md:flex-row">
        {therapist.photoUrl ? (
          <img src={therapist.photoUrl} alt={therapist.name} className="h-32 w-32 rounded-full object-cover shadow" />
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-full bg-teal-600 text-4xl font-semibold text-white shadow">
            {initials(therapist.name)}
          </div>
        )}
        <div className="text-center md:text-left">
          <h1 className="text-3xl font-bold">{therapist.name}</h1>
          <p className="text-slate-600">{therapist.title}{therapist.city ? ` · ${therapist.city}` : ''}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3 md:justify-start">
            <button onClick={onBookClick} className="rounded-lg bg-teal-600 px-5 py-2.5 font-medium text-white hover:bg-teal-700">Book a session</button>
            <Link to={`/${therapist.slug}/login`} className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50">Client login</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
