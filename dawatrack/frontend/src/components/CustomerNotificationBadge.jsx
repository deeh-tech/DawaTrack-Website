import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { catalogApi, statsApi } from "../api";
import useApi from "../hooks/useApi";

const STORAGE_PREFIX = "dawatrack_restock_watches_v1";
const POLL_INTERVAL_MS = 10000;

function getUserKey(user) {
  if (!user) return null;
  const rawId =
    user.id ??
    user.user_id ??
    user.email ??
    user.username ??
    user.user?.id ??
    user.user?.email;
  return rawId !== undefined && rawId !== null && String(rawId).trim() !== ""
    ? String(rawId)
    : null;
}

function readWatches(userKey) {
  if (!userKey) return [];
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}_${userKey}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function computeMedicineStock(med) {
  if (!med) return { inStock: false, units: 0 };
  if (Array.isArray(med.prices) && med.prices.length > 0) {
    const units = med.prices.reduce(
      (sum, p) => sum + (Number(p.stock ?? p.quantity ?? p.availableStock ?? 0) || 0),
      0
    );
    return { inStock: units > 0, units };
  }
  const units = Number(med.stock ?? med.totalStock ?? med.total_stock ?? 0) || 0;
  return { inStock: units > 0, units };
}

/**
 * Live badge for the customer Notifications link.
 * Re-reads per-user localStorage watches and polls catalog + dashboard stats
 * so counts change automatically without needing a manual page refresh.
 */
export default function CustomerNotificationBadge({ isActive = false }) {
  const { user } = useAuth();
  const userKey = getUserKey(user);
  const [watchedMeds, setWatchedMeds] = useState(() => readWatches(userKey));

  const meds = useApi(
    () => (userKey ? catalogApi.medicines() : Promise.resolve([])),
    [userKey]
  );
  const stats = useApi(
    () => (userKey ? statsApi.get() : Promise.resolve({})),
    [userKey]
  );

  const reloadMedsRef = useRef(meds.reload);
  const reloadStatsRef = useRef(stats.reload);
  reloadMedsRef.current = meds.reload;
  reloadStatsRef.current = stats.reload;

  // Sync when user changes, across tabs, or when another component updates watches
  useEffect(() => {
    const syncWatches = () => {
      const next = readWatches(userKey);
      setWatchedMeds((prev) =>
        JSON.stringify(prev) === JSON.stringify(next) ? prev : next
      );
    };

    syncWatches();
    if (!userKey) return;

    const refreshData = () => {
      syncWatches();
      reloadMedsRef.current?.();
      reloadStatsRef.current?.();
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        refreshData();
      }
    };

    window.addEventListener("storage", refreshData);
    window.addEventListener("dawatrack:watches-updated", refreshData);
    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    // Poll periodically so pharmacy stock updates reflect without full page reload
    const intervalId = window.setInterval(refreshData, POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener("storage", refreshData);
      window.removeEventListener("dawatrack:watches-updated", refreshData);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [userKey]);

  const inStockCount = useMemo(() => {
    if (!userKey) return 0;

    const medList = Array.isArray(meds.data) ? meds.data : [];
    const s = stats.loading ? {} : stats.data || {};
    const serverAlerts = Array.isArray(s.restockAlerts || s.restock_alerts)
      ? s.restockAlerts || s.restock_alerts
      : [];

    const watchInStockIds = new Set(
      watchedMeds
        .filter((w) => {
          const matched = medList.find((m) => String(m.id) === String(w.medicineId));
          return matched ? computeMedicineStock(matched).inStock : Boolean(w.inStock);
        })
        .map((w) => String(w.medicineId))
    );

    const serverInStockIds = new Set(
      serverAlerts
        .filter((item) =>
          Boolean(
            item.inStock ??
              item.in_stock ??
              Number(item.totalStockUnits ?? item.stock ?? 0) > 0
          )
        )
        .map((item) => String(item.medicineId ?? item.medicine_id ?? item.id ?? ""))
        .filter(Boolean)
    );

    return new Set([...watchInStockIds, ...serverInStockIds]).size;
  }, [userKey, watchedMeds, meds.data, stats.data, stats.loading]);

  if (!userKey || inStockCount <= 0) return null;

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
        isActive
          ? "bg-white text-emerald-800"
          : "bg-emerald-100 text-emerald-800"
      }`}
    >
      {inStockCount} in stock
    </span>
  );
}