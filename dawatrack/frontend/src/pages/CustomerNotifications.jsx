


import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Pill,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import SectionHeader from "../components/SectionHeader";
import { ErrorBox, Loading } from "../components/Status";
import { catalogApi, statsApi } from "../api";
import { useAuth } from "../context/AuthContext";
import useApi from "../hooks/useApi";

const STORAGE_PREFIX = "dawatrack_restock_watches_v1";

function getStorageKey(user) {
  const keyPart =
    user?.id ??
    user?.user_id ??
    user?.email ??
    user?.username ??
    "anonymous";
  return `${STORAGE_PREFIX}_${String(keyPart)}`;
}

function readWatchesForUser(user) {
  try {
    const raw = window.localStorage.getItem(getStorageKey(user));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeWatchesForUser(user, items) {
  try {
    window.localStorage.setItem(getStorageKey(user), JSON.stringify(items));
    window.dispatchEvent(new Event("dawatrack:watches-updated"));
  } catch {
    // Ignore storage errors
  }
}

function computeMedicineStock(med) {
  if (!med) {
    return {
      inStock: false,
      units: 0,
      pharmacyName: "Partner pharmacies",
      lowestPrice: null,
    };
  }

  if (Array.isArray(med.prices) && med.prices.length > 0) {
    const units = med.prices.reduce(
      (sum, p) => sum + (Number(p.stock ?? p.quantity ?? p.availableStock ?? 0) || 0),
      0
    );
    const inStockEntries = med.prices.filter(
      (p) => (Number(p.stock ?? p.quantity ?? p.availableStock ?? 0) || 0) > 0
    );
    const firstEntry = inStockEntries[0] || med.prices[0];
    const pharmacyName =
      firstEntry?.pharmacyName ||
      firstEntry?.pharmacy?.name ||
      (typeof firstEntry?.pharmacy === "string" ? firstEntry.pharmacy : "") ||
      "Partner pharmacies";

    const numericPrices = med.prices
      .map((p) => Number(p.price ?? p.unitPrice ?? p.unit_price))
      .filter((n) => Number.isFinite(n) && n > 0);
    const lowestPrice = numericPrices.length > 0 ? Math.min(...numericPrices) : null;

    return {
      inStock: units > 0,
      units,
      pharmacyName,
      lowestPrice,
    };
  }

  const units = Number(med.stock ?? med.totalStock ?? med.total_stock ?? 0) || 0;
  return {
    inStock: units > 0,
    units,
    pharmacyName: "Partner pharmacies",
    lowestPrice: null,
  };
}

export default function CustomerNotifications() {
  const { user } = useAuth();
  const userIdentityKey =
    user?.id ?? user?.user_id ?? user?.email ?? user?.username ?? "anonymous";

  const [selectedMedId, setSelectedMedId] = useState("");
  const [watchedMeds, setWatchedMeds] = useState(() => readWatchesForUser(user));

  useEffect(() => {
    setWatchedMeds(readWatchesForUser(user));
  }, [userIdentityKey, user]);

  const meds = useApi(() => catalogApi.medicines(), [userIdentityKey]);
  const stats = useApi(() => statsApi.get(), [userIdentityKey]);

  useEffect(() => {
    writeWatchesForUser(user, watchedMeds);
  }, [watchedMeds, userIdentityKey, user]);

  const medList = useMemo(
    () => (Array.isArray(meds.data) ? meds.data : []),
    [meds.data]
  );

  const alerts = useMemo(() => {
    const s = stats.data || {};
    const serverAlerts = Array.isArray(s.restockAlerts || s.restock_alerts)
      ? s.restockAlerts || s.restock_alerts
      : [];

    const fromWatches = watchedMeds.map((w) => {
      const matched = medList.find((m) => String(m.id) === String(w.medicineId));
      const live = matched
        ? computeMedicineStock(matched)
        : {
            inStock: Boolean(w.inStock),
            units: Number(w.units) || 0,
            pharmacyName: w.pharmacyName || "Partner pharmacies",
            lowestPrice: null,
          };

      return {
        id: w.id,
        medicineId: w.medicineId,
        medicineName: matched?.name || w.medicineName,
        medicineStrength: matched?.strength || w.medicineStrength || "",
        inStock: live.inStock,
        units: live.units,
        pharmacyName: live.pharmacyName,
        lowestPrice: live.lowestPrice,
        source: "watchlist",
      };
    });

    const fromServer = serverAlerts.map((item, idx) => ({
      id: item.id ?? `srv-${idx}`,
      medicineId: item.medicineId ?? item.medicine_id ?? "",
      medicineName:
        item.medicineName ?? item.medicine_name ?? item.medicine?.name ?? "Medicine",
      medicineStrength: item.medicineStrength ?? item.medicine?.strength ?? "",
      inStock: Boolean(
        item.inStock ??
          item.in_stock ??
          Number(item.totalStockUnits ?? item.stock ?? 0) > 0
      ),
      units: Number(item.totalStockUnits ?? item.total_stock_units ?? item.stock ?? 0) || 0,
      pharmacyName: item.pharmacyName ?? item.pharmacy_name ?? "Partner pharmacies",
      lowestPrice: null,
      source: "server",
    }));

    return [...fromWatches, ...fromServer];
  }, [watchedMeds, medList, stats.data]);

  const readyAlerts = useMemo(() => alerts.filter((a) => a.inStock), [alerts]);
  const pendingAlerts = useMemo(() => alerts.filter((a) => !a.inStock), [alerts]);

  function handleAddWatch(e) {
    e.preventDefault();
    if (!selectedMedId) return;
    const med = medList.find((m) => String(m.id) === String(selectedMedId));
    if (!med) return;

    const already = watchedMeds.some((w) => String(w.medicineId) === String(med.id));
    if (!already) {
      const live = computeMedicineStock(med);
      const nextWatches = [
        {
          id: `watch-${userIdentityKey}-${med.id}-${Date.now()}`,
          medicineId: med.id,
          medicineName: med.name,
          medicineStrength: med.strength || "",
          inStock: live.inStock,
          units: live.units,
          pharmacyName: live.pharmacyName,
        },
        ...watchedMeds,
      ];
      setWatchedMeds(nextWatches);
      writeWatchesForUser(user, nextWatches);
    }
    setSelectedMedId("");
  }

  function handleRemoveWatch(id) {
    const nextWatches = watchedMeds.filter((w) => w.id !== id);
    setWatchedMeds(nextWatches);
    writeWatchesForUser(user, nextWatches);
  }

  function handleRefreshAll() {
    meds.reload();
    stats.reload();
    window.dispatchEvent(new Event("dawatrack:watches-updated"));
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Notifications & Restock Alerts"
        description="See when missing medicines you need come back in stock and manage your watchlist."
        action={
          <button
            type="button"
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
          >
            <RefreshCw size={14} />
            <span>Check stock now</span>
          </button>
        }
      />

      <ErrorBox message={meds.error || stats.error} onRetry={handleRefreshAll} />

      <div className="panel rounded-2xl border border-slate-200/80 bg-white p-5">
        <h2 className="text-sm font-extrabold text-slate-900">
          Watch a missing or needed medicine
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Select a medicine below. As soon as stock is available across pharmacies, it will appear in your back-in-stock notifications here and in your sidebar.
        </p>

        <form onSubmit={handleAddWatch} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <select
            value={selectedMedId}
            onChange={(e) => setSelectedMedId(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
          >
            <option value="">Choose a medicine…</option>
            {medList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} {m.strength ? `(${m.strength})` : ""}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={!selectedMedId}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus size={16} />
            <span>Notify me when in stock</span>
          </button>
        </form>
      </div>

      {meds.loading && !medList.length && <Loading />}

      <div className="panel rounded-2xl border border-emerald-200 bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Back in Stock ({readyAlerts.length})
            </h2>
          </div>
          <Link
            to="/customer/compare"
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            Compare prices →
          </Link>
        </div>

        {readyAlerts.length === 0 ? (
          <p className="mt-3 rounded-xl bg-slate-50 p-4 text-xs font-medium text-slate-500">
            No watched medicines are back in stock right now.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {readyAlerts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    {item.medicineName}{" "}
                    {item.medicineStrength && (
                      <span className="text-xs font-semibold text-slate-600">
                        {item.medicineStrength}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-800">
                    In stock · {item.units > 0 ? `${item.units} units` : "Available"} ·{" "}
                    {item.pharmacyName}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <Link
                      to="/customer/compare"
                      className="text-xs font-bold text-emerald-700 underline hover:text-emerald-950"
                    >
                      Reserve / Compare →
                    </Link>
                  </div>
                </div>

                {item.source === "watchlist" && (
                  <button
                    type="button"
                    onClick={() => handleRemoveWatch(item.id)}
                    title="Remove from watchlist"
                    className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="flex items-center gap-2">
          <Clock size={18} className="text-amber-600" />
          <h2 className="text-base font-extrabold text-slate-900">
            Waiting for Restock ({pendingAlerts.length})
          </h2>
        </div>

        {pendingAlerts.length === 0 ? (
          <p className="mt-3 rounded-xl bg-slate-50 p-4 text-xs font-medium text-slate-500">
            You are not waiting on any out-of-stock medicines.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {pendingAlerts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <Pill size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {item.medicineName}{" "}
                      {item.medicineStrength && (
                        <span className="text-xs font-medium text-slate-500">
                          {item.medicineStrength}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-amber-700">
                      Currently out of stock · We will notify you automatically
                    </p>
                  </div>
                </div>

                {item.source === "watchlist" && (
                  <button
                    type="button"
                    onClick={() => handleRemoveWatch(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}




