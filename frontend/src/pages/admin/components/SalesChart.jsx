import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function SalesChart({ data, height = 300 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data}>
        <XAxis dataKey="label" />
        <YAxis />
        <Tooltip formatter={(value) => `${value.toLocaleString()}€`} />
        <Line type="monotone" dataKey="revenue" stroke="#745757" strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  );
}