"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useBarberStore } from "@/store/useBarberStore";
import { formatARS } from "@/lib/utils";

const dayNames = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function toLocalISODate(date: Date): string {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().split("T")[0];
}

export default function RevenueChart() {
  const cashMovements = useBarberStore((state) => state.cashMovements);

  const chartData = useMemo(() => {
    const totalsByDate = new Map<string, number>();

    for (const movement of cashMovements) {
      if (movement.type !== "ingreso") continue;
      const date = new Date(movement.createdAt);
      if (Number.isNaN(date.getTime())) continue;
      const key = toLocalISODate(date);
      totalsByDate.set(key, (totalsByDate.get(key) ?? 0) + movement.amountArs);
    }

    const days: { day: string; total: number }[] = [];
    const now = new Date();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const key = toLocalISODate(d);
      days.push({
        day: dayNames[d.getDay()],
        total: totalsByDate.get(key) ?? 0,
      });
    }
    return days;
  }, [cashMovements]);

  return (
    <div className="bg-charcoal border border-espresso rounded-xl p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-sand">
          Ingresos de los Últimos 7 Días
        </h2>
        <p className="text-xs text-stone-400">
          Calculado automáticamente desde Caja Diaria
        </p>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#231f1c" />
            <XAxis dataKey="day" stroke="#a8a29e" fontSize={12} />
            <YAxis stroke="#a8a29e" fontSize={12} />
            <Tooltip
              formatter={(value: number) => [formatARS(value), "Ingresos"]}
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
