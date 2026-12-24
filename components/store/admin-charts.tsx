"use client";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Order } from "@/lib/store/types";
import { money } from "@/lib/store/logic";
import {
  buildDailyOrderSeries,
  buildStatusSummary,
} from "@/lib/store/admin-analytics";

export function AdminSalesChart({ orders }: { orders: Order[] }) {
  const series = useMemo(() => buildDailyOrderSeries(orders, 14), [orders]);
  const statuses = useMemo(() => buildStatusSummary(orders), [orders]);
  const totalOrders14d = series.reduce((sum, p) => sum + p.orders, 0);
  const totalRevenue14d = series.reduce((sum, p) => sum + p.revenue, 0);

  return (
    <div className="admin-analytics-grid">
      <section className="panel admin-chart-panel">
        <div className="section-head">
          <div>
            <p className="eyebrow">ANALITIK 14 HARI TERAKHIR</p>
            <h2>Tren pesanan & pendapatan</h2>
          </div>
          <span className="small-tag">
            {totalOrders14d} pesanan · {money(totalRevenue14d)}
          </span>
        </div>
        <div className="admin-chart-box" role="img" aria-label="Grafik tren pesanan 14 hari terakhir">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={series} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DDD5C7" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#57534E" }}
                axisLine={{ stroke: "#DDD5C7" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#57534E" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "#FFFFFF",
                  border: "1px solid #DDD5C7",
                  borderRadius: 4,
                  fontSize: 12,
                }}
                formatter={(value, name) => {
                  const num = Number(value || 0);
                  return name === "revenue"
                    ? [money(num), "Pendapatan terkonfirmasi"]
                    : [`${num} pesanan`, "Jumlah pesanan"];
                }}
              />
              <Bar dataKey="orders" name="orders" fill="#1B4332" radius={[3, 3, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel">
        <p className="eyebrow">DISTRIBUSI STATUS</p>
        <h2>Ringkasan status pesanan</h2>
        {statuses.length ? (
          <div className="status-breakdown">
            {statuses.map((item) => {
              const pct = orders.length
                ? Math.round((item.count / orders.length) * 100)
                : 0;
              return (
                <div className="status-breakdown-row" key={item.status}>
                  <div>
                    <span>{item.status}</span>
                    <strong>
                      {item.count} ({pct}%)
                    </strong>
                  </div>
                  <div className="status-bar-track">
                    <span style={{ width: `${Math.max(4, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted">Belum ada data status pesanan.</p>
        )}
      </section>
    </div>
  );
}
