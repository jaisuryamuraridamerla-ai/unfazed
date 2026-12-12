import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// Data is already aggregated by MongoDB on the server; this only draws it.
export default function RevenueChart({ data }) {
  if (!data.length) return <p className="py-10 text-center text-sm text-slate-500">No paid sessions in this period yet.</p>;
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" />
          <YAxis tickFormatter={(v) => `₹${v / 1000}k`} />
          <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
          <Legend />
          <Bar dataKey="gross" name="Gross" fill="#0d9488" radius={[4, 4, 0, 0]} />
          <Bar dataKey="net" name="Net after fees" fill="#94a3b8" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
