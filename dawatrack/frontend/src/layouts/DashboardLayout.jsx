




import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import MedicineBackground from "../components/MedicineBackground";

export default function DashboardLayout({ role, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-[#f7f9f8] lg:flex">
      <Sidebar role={role} open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar role={role} onMenu={() => setMenuOpen(true)} />

        <main className="relative isolate flex-1 overflow-hidden p-6">
          <MedicineBackground />

          <div
            key={location.pathname}
            className="dashboard-page-transition relative z-10"
          >
            {children ? children : <Outlet />}
          </div>
        </main>

        <footer className="px-6 pb-6 text-center text-xs text-slate-400">
          © 2026 DawaTrack. Medicine discovery made easier.
        </footer>
      </div>
    </div>
  );
}