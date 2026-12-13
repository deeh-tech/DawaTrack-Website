import { useEffect, useState } from "react";
import {
  FileBarChart,
  Download,
  TrendingUp,
  ShoppingBag,
  Receipt,
  Pill,
  RefreshCw,
} from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

function cleanToken(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "").trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") return "";
  return trimmed;
}

function extractTokenFromObject(obj) {
  if (!obj || typeof obj !== "object") return "";
  const direct =
    cleanToken(obj.access) ||
    cleanToken(obj.access_token) ||
    cleanToken(obj.accessToken) ||
    cleanToken(obj.token) ||
    cleanToken(obj.authToken) ||
    cleanToken(obj.jwt);
  if (direct) return direct;

  for (const nestedKey of ["tokens", "auth", "data", "session", "user"]) {
    if (obj[nestedKey] && typeof obj[nestedKey] === "object") {
      const found = extractTokenFromObject(obj[nestedKey]);
      if (found) return found;
    }
  }
  return "";
}

function getAccessToken() {
  const priorityKeys = [
    "access",
    "access_token",
    "accessToken",
    "token",
    "authToken",
    "auth_token",
    "jwt",
    "dawatrack_access",
    "dawatrack_token",
  ];

  for (const store of [localStorage, sessionStorage]) {
    for (const key of priorityKeys) {
      const raw = store.getItem(key);
      if (!raw) continue;
      const cleaned = cleanToken(raw);
      if (cleaned) return cleaned;
      try {
        const parsed = JSON.parse(raw);
        const fromObj = extractTokenFromObject(parsed);
        if (fromObj) return fromObj;
      } catch {
        // ignore non-JSON value
      }
    }
  }

  // Fallback: scan any remaining storage entries for a JWT or token object
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key) continue;
      const raw = store.getItem(key);
      if (!raw) continue;

      const cleaned = cleanToken(raw);
      if (/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(cleaned)) {
        return cleaned;
      }

      try {
        const parsed = JSON.parse(raw);
        const fromObj = extractTokenFromObject(parsed);
        if (fromObj) return fromObj;
      } catch {
        // ignore non-JSON entry
      }
    }
  }

  return "";
}

export default function SalesReport() {
  const [period, setPeriod] = useState("weekly");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadReport() {
      setLoading(true);
      setError("");
      try {
        const token = getAccessToken();
        if (!token) {
          throw new Error("No authentication token found in browser storage. Please log in again.");
        }

        const res = await fetch(
          `${API_BASE}/api/pharmacy/reports/sales/?period=${encodeURIComponent(period)}`,
          {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!res.ok) {
          let detail = "";
          try {
            const errBody = await res.json();
            detail = errBody.detail || JSON.stringify(errBody);
          } catch {
            detail = res.statusText;
          }
          throw new Error(detail || `Failed to load sales report (${res.status})`);
        }

        const data = await res.json();
        if (active) setReport(data);
      } catch (err) {
        if (active) setError(err.message || "Could not load sales report.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadReport();
    return () => {
      active = false;
    };
  }, [period, reloadKey]);

  const escapeCsvCell = (value) => {
    const str = String(value ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const exportCsv = () => {
    if (!report) return;

    const lines = [];
    lines.push(
      ["Section", "Item / Reference", "Orders / Units / Customer", "Revenue (KES)"]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const row of report.daily_breakdown || []) {
      lines.push(
        ["Daily Breakdown", row.date, row.orders, row.revenue].map(escapeCsvCell).join(",")
      );
    }

    for (const med of report.top_medicines || []) {
      const label = [med.medicine_name, med.strength, med.form].filter(Boolean).join(" - ");
      lines.push(
        ["Top Medicine", label, med.units_sold, med.line_revenue].map(escapeCsvCell).join(",")
      );
    }

    for (const sale of report.recent_sales || []) {
      lines.push(
        [
          "Recent Sale",
          sale.reference || `#${sale.id}`,
          sale.customer_name || "Customer",
          sale.total ?? 0,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    if (lines.length === 1) return;

    const csv = lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dawatrack-sales-report-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasExportData =
    Boolean(report?.daily_breakdown?.length) ||
    Boolean(report?.top_medicines?.length) ||
    Boolean(report?.recent_sales?.length);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <FileBarChart size={22} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Sales & Reports</h1>
            <p className="text-xs text-slate-500">
              {report?.pharmacy?.name
                ? `${report.pharmacy.name}${
                    report.pharmacy.registration_id ? ` · ${report.pharmacy.registration_id}` : ""
                  }`
                : "Live pharmacy revenue, order volume & medicine breakdown"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["daily", "weekly", "monthly"].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPeriod(item)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold capitalize transition ${
                period === item
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
              }`}
            >
              {item}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            disabled={loading}
            title="Refresh report"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-40"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={!hasExportData}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/10 px-3.5 py-2 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-600 hover:text-white disabled:opacity-40"
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          Loading {period} sales report...
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loaded Report */}
      {!loading && !error && report && (
        <>
          {/* KPI Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Revenue</span>
                <TrendingUp size={18} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                KES {Number(report.summary?.total_revenue ?? 0).toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Completed Orders</span>
                <ShoppingBag size={18} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {report.summary?.total_orders ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Avg. Order Value</span>
                <Receipt size={18} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                KES {Number(report.summary?.average_order_value ?? 0).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Daily Breakdown & Top Medicines */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-bold text-slate-800">Daily Revenue Breakdown</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Orders</th>
                      <th className="px-5 py-3">Revenue (KES)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(report.daily_breakdown || []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-5 py-6 text-center text-slate-400">
                          No paid sales recorded in this {period} window.
                        </td>
                      </tr>
                    ) : (
                      report.daily_breakdown.map((row) => (
                        <tr key={row.date} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-medium text-slate-800">{row.date}</td>
                          <td className="px-5 py-3 text-slate-600">{row.orders}</td>
                          <td className="px-5 py-3 font-semibold text-emerald-700">
                            KES {Number(row.revenue).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
                <Pill size={16} className="text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-800">Top Medicines Sold</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Medicine</th>
                      <th className="px-5 py-3">Units</th>
                      <th className="px-5 py-3">Revenue (KES)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(report.top_medicines || []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-5 py-6 text-center text-slate-400">
                          No medicine sales data yet.
                        </td>
                      </tr>
                    ) : (
                      report.top_medicines.map((med, idx) => (
                        <tr key={`${med.medicine_name}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-800">{med.medicine_name}</p>
                            <p className="text-xs text-slate-400">
                              {[med.strength, med.form].filter(Boolean).join(" · ")}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-slate-600">{med.units_sold}</td>
                          <td className="px-5 py-3 font-semibold text-emerald-700">
                            KES {Number(med.line_revenue).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Recent Paid Sales */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-800">Recent Paid Orders</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Total (KES)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report.recent_sales || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                        No recent paid orders found.
                      </td>
                    </tr>
                  ) : (
                    report.recent_sales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-800">
                          {sale.reference || `#${sale.id}`}
                        </td>
                        <td className="px-5 py-3 text-slate-700">{sale.customer_name || "—"}</td>
                        <td className="px-5 py-3 uppercase text-xs font-semibold text-slate-500">
                          {sale.payment_method || "—"}
                        </td>
                        <td className="px-5 py-3">
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            {sale.payment_status}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          KES {Number(sale.total || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}