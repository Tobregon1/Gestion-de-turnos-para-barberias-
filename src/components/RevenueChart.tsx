"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const sampleData = [
  { day: "Lun", total: 42000 },
  { day: "Mar", total: 56000 },
  { day: "Mié", total: 48000 },
  { day: "Jue", total: 64000 },
  { day: "Vie", total: 92000 },
  { day: "Sáb", total: 118000 },
];

export default function RevenueChart() {
  return (
    <div className="bg-charcoal border border-espresso rounded-xl p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-sand">Ingresos de la Semana</h2>
        <p className="text-xs text-stone-400">Referencia visual con Recharts (conectable a caja)</p>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sampleData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#231f1c" />
            <XAxis dataKey="day" stroke="#a8a29e" fontSize={12} />
            <YAxis stroke="#a8a29e" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#171513",
                borderColor: "#231f1c",
                borderRadius: "8px",
                color: "#f5efe6",
              }}
            />
            <Bar dataKey="total" fill="#c8963e" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
