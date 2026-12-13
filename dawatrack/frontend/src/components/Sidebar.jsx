



import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { catalogApi, statsApi } from "../api";
import CustomerNotificationBadge from "./CustomerNotificationBadge";
import useApi from "../hooks/useApi";
import {
  LayoutDashboard,
  Pill,
  Store,
  Tag,
  ClipboardList,
  ShoppingBag,
  Bell,
  UserRound,
  Package,
  PlusCircle,
  ChartNoAxesCombined,
  Settings,
  Users,
  ShieldCheck,
  CreditCard,
  FileBarChart,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
  Activity,
  ShoppingCart,
} from "lucide-react";

const STORAGE_PREFIX = "dawatrack_restock_watches_v1";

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

const navigation = {
  customer: [
    {
      title: "MAIN MENU",
      items: [
        { label: "Dashboard", path: "/customer", icon: LayoutDashboard },
        { label: "Browse Medicines", path: "/customer/medicines", icon: Pill },
        { label: "Pharmacies", path: "/customer/pharmacies", icon: Store },
        { label: "Compare Prices", path: "/customer/compare", icon: ChartNoAxesCombined },
        { label: "Offers & Discounts", path: "/customer/offers", icon: Tag },
        { label: "My Cart", path: "/customer/cart", icon: ShoppingCart },
      ],
    },
    {
      title: "MY ACTIVITIES",
      items: [
        { label: "My Reservations", path: "/customer/reservations", icon: ClipboardList },
        { label: "Order History", path: "/customer/orders", icon: ShoppingBag },
        { label: "Notifications", path: "/customer/notifications", icon: Bell },
      ],
    },
    {
      title: "ACCOUNT",
      items: [
        { label: "My Profile", path: "/customer/profile", icon: UserRound },
   
      ],
    },
  ],

  pharmacy: [
    {
      title: "OVERVIEW",
      items: [
        { label: "Dashboard", path: "/pharmacy", icon: LayoutDashboard },
        { label: "Inventory", path: "/pharmacy/inventory", icon: Package },
        { label: "Add Medicine", path: "/pharmacy/add-medicine", icon: PlusCircle },
        { label: "Manage Offers", path: "/pharmacy/offers", icon: Tag },
      ],
    },
    {
      title: "OPERATIONS",
      items: [
        { label: "Reservations", path: "/pharmacy/reservations", icon: ClipboardList },
        { label: "Sales & Reports", path: "/pharmacy/reports", icon: FileBarChart },
      ],
    },
    {
      title: "PHARMACY ACCOUNT",
      items: [
        { label: "Pharmacy Profile", path: "/pharmacy/profile", icon: Store },
      ],
    },
  ],

  admin: [
    {
      title: "OVERVIEW",
      items: [
        { label: "Dashboard", path: "/admin", icon: LayoutDashboard },
        { label: "Admin Suggestions", path: "/admin/suggestions", icon: Lightbulb },
      ],
    },
    {
      title: "MANAGEMENT",
      items: [
        { label: "Pharmacy Approvals", path: "/admin/approvals", icon: ShieldCheck },
        { label: "Pharmacies", path: "/admin/pharmacies", icon: Store },
        { label: "Customers", path: "/admin/customers", icon: Users },
        { label: "Medicines", path: "/admin/medicines", icon: Pill },
        { label: "Offers", path: "/admin/offers", icon: Tag },
      ],
    },
    {
      title: "MONITORING",
      items: [
        { label: "Reservations", path: "/admin/reservations", icon: ClipboardList },
        { label: "Payments", path: "/admin/payments", icon: CreditCard },
        { label: "Reports & Analytics", path: "/admin/reports", icon: ChartNoAxesCombined },
        { label: "System Activity", path: "/admin/activity", icon: Activity },
      ],
    },
    {
      title: "ACCOUNT",
      items: [
        { label: "Notifications", path: "/admin/notifications", icon: Bell },
        { label: "Settings", path: "/admin/settings", icon: Settings },
      ],
    },
  ],
};

const roleDetails = {
  customer: {
    name: "Customer Portal",
    description: "Find medicines easily",
    initial: "C",
  },
  pharmacy: {
    name: "Pharmacy Portal",
    description: "Manage your pharmacy",
    initial: "P",
  },
  admin: {
    name: "Administration",
    description: "Platform management",
    initial: "A",
  },
};

export default function Sidebar({ role = "customer", open = false, onClose }) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const currentRole = navigation[role] ? role : "customer";
  const details = roleDetails[currentRole];
  const isCustomer = currentRole === "customer";
  const userKey = getUserKey(user);

  const [watchedMeds, setWatchedMeds] = useState(() => readWatches(userKey));

  useEffect(() => {
    setWatchedMeds(readWatches(userKey));
  }, [userKey]);

  useEffect(() => {
    function syncWatches() {
      setWatchedMeds(readWatches(userKey));
    }
    window.addEventListener("storage", syncWatches);
    window.addEventListener("dawatrack:watches-updated", syncWatches);
    return () => {
      window.removeEventListener("storage", syncWatches);
      window.removeEventListener("dawatrack:watches-updated", syncWatches);
    };
  }, [userKey]);

  const meds = useApi(
    () => (isCustomer && userKey ? catalogApi.medicines() : Promise.resolve([])),
    [isCustomer, userKey]
  );
  const stats = useApi(
    () => (isCustomer && userKey ? statsApi.get() : Promise.resolve({})),
    [isCustomer, userKey]
  );

  const badgeCount = useMemo(() => {
    if (!isCustomer || !userKey) return 0;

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
  }, [isCustomer, userKey, watchedMeds, meds.data, stats.data, stats.loading]);

  const handleLogout = async () => {
    setWatchedMeds([]);
    await logout();
    navigate("/");
  };

  const handleNavClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const centerY = Math.round(rect.top + rect.height / 2);
    document.documentElement.style.setProperty("--nav-origin-y", `${centerY}px`);
    if (onClose) onClose();
  };

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col
          border-r border-slate-200/80 bg-white/95 backdrop-blur-xl
          transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]
          lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
          ${collapsed ? "lg:w-[88px]" : "lg:w-[270px]"}
          ${open ? "translate-x-0 w-[270px]" : "-translate-x-full w-[270px]"}
        `}
      >
        {/* Brand */}
        <div className="flex h-[82px] items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-lg shadow-emerald-200 transition-transform duration-300 hover:scale-105">
              <Pill size={23} strokeWidth={2.5} />
              <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
              </span>
            </div>

            {!collapsed && (
              <div className="min-w-0 transition-opacity duration-300">
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                  Dawa<span className="text-emerald-600">Track</span>
                </h1>
                <p className="text-[10px] font-semibold uppercase tracking-[2px] text-slate-400">
                  Healthcare made easier
                </p>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Portal identity */}
        <div
          className={`mx-3 mt-5 rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50/60 p-3 transition-all duration-300 ${
            collapsed ? "lg:px-2" : ""
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm">
              {details.initial}
            </div>

            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-emerald-950">
                  {details.name}
                </p>
                <p className="truncate text-xs text-emerald-700">
                  {details.description}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-scroll mt-5 flex-1 space-y-6 overflow-y-auto px-3 pb-5">
          {navigation[currentRole].map((section) => (
            <div key={section.title}>
              {!collapsed && (
                <p className="mb-2 px-3 text-[10px] font-bold tracking-[1.5px] text-slate-400">
                  {section.title}
                </p>
              )}

              <div className="space-y-1.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const showCustomerBadge =
                    isCustomer && item.path === "/customer/notifications";

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === `/${currentRole}`}
                      onClick={handleNavClick}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isActive
                            ? "translate-x-1 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg shadow-emerald-200/80"
                            : "text-slate-600 hover:translate-x-1 hover:bg-emerald-50/90 hover:text-emerald-700"
                        } ${collapsed ? "lg:justify-center lg:px-2 lg:hover:translate-x-0" : ""}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !collapsed && (
                            <span className="absolute -left-3 h-7 w-1.5 rounded-r-full bg-emerald-600 transition-all duration-300" />
                          )}

                          <span className="relative shrink-0">
                            <Icon
                              size={19}
                              strokeWidth={2.1}
                              className={`transition-transform duration-300 ${
                                isActive
                                  ? "scale-110"
                                  : "group-hover:-rotate-6 group-hover:scale-110"
                              }`}
                            />
                            {collapsed && showCustomerBadge && badgeCount > 0 && (
                              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-black text-emerald-950">
                                {badgeCount}
                              </span>
                            )}
                          </span>

                          {!collapsed && (
                            <span className="flex flex-1 items-center justify-between gap-2 truncate">
                              <span className="truncate">{item.label}</span>
                              {showCustomerBadge && (
                                <CustomerNotificationBadge isActive={isActive} />
                              )}
                            </span>
                          )}

                          {collapsed && (
                            <span className="pointer-events-none absolute left-full z-50 ml-3.5 hidden items-center whitespace-nowrap rounded-xl bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md group-hover:flex">
                              <span className="absolute -left-1 h-2 w-2 rotate-45 bg-slate-900/95" />
                              {item.label}
                              {showCustomerBadge && badgeCount > 0
                                ? ` (${badgeCount} in stock)`
                                : ""}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom section */}
        <div className="border-t border-slate-100 p-3">
          <div className={`mb-3 rounded-xl bg-slate-50 p-3 ${collapsed ? "lg:hidden" : ""}`}>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-slate-600">
                DawaTrack is active
              </span>
            </div>
            <p className="mt-1 pl-4 text-[10px] text-slate-400">
              Healthcare platform
            </p>
          </div>

          <button
            onClick={handleLogout}
            className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-500 transition-all duration-200 hover:bg-red-50 hover:text-red-600 ${
              collapsed ? "lg:justify-center lg:px-2" : ""
            }`}
          >
            <LogOut size={19} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
            {!collapsed && <span>Logout</span>}
          </button>

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="mt-2 hidden w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-500 transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 lg:flex"
          >
            {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            {!collapsed && <span>Collapse sidebar</span>}
          </button>
        </div>
      </aside>
    </>
  );
}