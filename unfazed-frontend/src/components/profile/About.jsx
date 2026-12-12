import { Badge } from '../common/Field.jsx';

export default function About({ therapist }) {
  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h2 className="mb-3 text-xl font-semibold">About</h2>
      <p className="whitespace-pre-line text-slate-700">{therapist.bio || 'This therapist has not added a bio yet.'}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <div>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Specializations</h3>
          <div className="flex flex-wrap gap-2">{therapist.specializations.map((s) => <Badge key={s} tone="teal">{s}</Badge>)}</div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Languages</h3>
          <div className="flex flex-wrap gap-2">{therapist.languages.map((s) => <Badge key={s}>{s}</Badge>)}</div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Qualifications</h3>
          <ul className="space-y-1 text-sm text-slate-700">{therapist.qualifications.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}
