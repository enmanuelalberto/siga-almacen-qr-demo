"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  QrCode,
  MapPin,
  Pill,
  History,
  AlertTriangle,
  FileSpreadsheet,
  Menu,
  X,
  FileCheck,
  RotateCcw,
  HelpCircle,
  ShoppingCart,
  ReceiptText,
} from "lucide-react";
import { useDemo } from "./DemoProvider";
import { DemoRole, getRoleDisplayName } from "@/lib/demo-store";
import HelpChatbot from "./HelpChatbot";

const NAV_ITEMS: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: DemoRole[];
}[] = [
  { href: "/", label: "Inicio y Alertas", icon: LayoutDashboard },
  {
    href: "/scan/",
    label: "Escáner QR / Barras",
    icon: QrCode,
    roles: ["ADMIN", "WAREHOUSE_MANAGER", "OPERATOR"],
  },
  {
    href: "/sales/",
    label: "Ventas (POS)",
    icon: ShoppingCart,
    roles: ["ADMIN", "WAREHOUSE_MANAGER", "OPERATOR"],
  },
  {
    href: "/billing/",
    label: "Facturación SUNAT",
    icon: ReceiptText,
    roles: ["ADMIN", "WAREHOUSE_MANAGER", "OPERATOR"],
  },
  { href: "/locations/", label: "Estantes, Bandejas y QR", icon: MapPin },
  { href: "/products/", label: "Productos y Lotes", icon: Pill },
  {
    href: "/requests/",
    label: "Solicitudes / PECOSA",
    icon: FileCheck,
    roles: ["ADMIN", "WAREHOUSE_MANAGER", "OPERATOR", "REQUESTER"],
  },
  { href: "/kardex/", label: "Historial", icon: History },
  {
    href: "/expired/",
    label: "Vencidos y Bajas",
    icon: AlertTriangle,
    roles: ["ADMIN", "WAREHOUSE_MANAGER", "OPERATOR"],
  },
  { href: "/reports/", label: "Reportes Excel/PDF", icon: FileSpreadsheet },
];

export default function DemoShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, setRole, reset } = useDemo();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [helpOpenSignal, setHelpOpenSignal] = useState(0);

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(state.role)
  );

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, ""));

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-slate-900 text-slate-100">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
            <QrCode className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base leading-tight">SIGA-QR Demo</div>
            <div className="text-xs text-teal-300 truncate">
              Estantes · Bandejas · FEFO
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => setHelpOpenSignal((n) => n + 1)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium bg-slate-800/80 text-teal-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">Manual y Chat Ayuda</span>
          </button>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <label className="block text-[11px] text-slate-400">
            Simular perfil de usuario:
          </label>
          <select
            value={state.role}
            onChange={(e) => setRole(e.target.value as DemoRole)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
          >
            <option value="ADMIN">Administrador</option>
            <option value="WAREHOUSE_MANAGER">Jefe de Almacén</option>
            <option value="OPERATOR">Almacenero</option>
            <option value="REQUESTER">Solicitante</option>
            <option value="AUDITOR">Inventariador</option>
            <option value="VIEWER">Consulta</option>
          </select>
          <button
            onClick={reset}
            className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-teal-300 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar datos demo
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="no-print md:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm leading-none">SIGA-QR Demo</div>
            <div className="text-[11px] text-teal-300 mt-0.5">
              {getRoleDisplayName(state.role)}
            </div>
          </div>
        </Link>
        <button
          onClick={() => setDrawerOpen(true)}
          aria-label="Abrir menú"
          className="p-2 rounded-lg bg-slate-800 text-slate-200"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-slate-900 text-slate-100 h-full flex flex-col p-4 z-10">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="font-bold text-base">Menú Demo</div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 space-y-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? "bg-teal-600 text-white"
                        : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setHelpOpenSignal((n) => n + 1);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-900/50 border border-teal-700/60 text-teal-200 text-sm font-medium"
              >
                <HelpCircle className="w-4 h-4" />
                Manual y Chat Ayuda
              </button>
              <select
                value={state.role}
                onChange={(e) => setRole(e.target.value as DemoRole)}
                className="w-full px-2.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                <option value="ADMIN">Administrador</option>
                <option value="WAREHOUSE_MANAGER">Jefe de Almacén</option>
                <option value="OPERATOR">Almacenero</option>
                <option value="REQUESTER">Solicitante</option>
                <option value="AUDITOR">Inventariador</option>
                <option value="VIEWER">Consulta</option>
              </select>
              <button
                onClick={() => {
                  reset();
                  setDrawerOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 text-teal-300 text-sm font-medium"
              >
                <RotateCcw className="w-4 h-4" />
                Restaurar datos demo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-8">
        <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>MODO DEMO CLIENTES:</strong> Los cambios se guardan temporalmente en tu navegador (sin servidor). Cámara HTTPS lista para probar QR.
          </span>
          <span className="font-semibold">
            Rol activo: {getRoleDisplayName(state.role)}
          </span>
        </div>
        <div className="max-w-7xl mx-auto p-4 md:p-6">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      {(() => {
        const canSell = ["ADMIN", "WAREHOUSE_MANAGER", "OPERATOR"].includes(state.role);
        return (
          <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 items-center shadow-lg">
            <Link
              href="/"
              className={`flex flex-col items-center py-1 text-[11px] font-medium ${
                isActive("/") ? "text-teal-700" : "text-slate-500"
              }`}
            >
              <LayoutDashboard className="w-5 h-5 mb-0.5" />
              Inicio
            </Link>
            <Link
              href={canSell ? "/sales/" : "/locations/"}
              className={`flex flex-col items-center py-1 text-[11px] font-medium ${
                isActive(canSell ? "/sales/" : "/locations/")
                  ? "text-teal-700"
                  : "text-slate-500"
              }`}
            >
              {canSell ? (
                <>
                  <ShoppingCart className="w-5 h-5 mb-0.5" />
                  Ventas
                </>
              ) : (
                <>
                  <MapPin className="w-5 h-5 mb-0.5" />
                  Puestos
                </>
              )}
            </Link>
            <Link href="/scan/" className="flex flex-col items-center -mt-5">
              <div className="w-14 h-14 rounded-2xl bg-teal-600 text-white shadow-lg flex items-center justify-center border-4 border-white">
                <QrCode className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-semibold text-teal-700 mt-0.5">
                Escanear
              </span>
            </Link>
            <Link
              href={canSell ? "/billing/" : "/requests/"}
              className={`flex flex-col items-center py-1 text-[11px] font-medium ${
                isActive(canSell ? "/billing/" : "/requests/")
                  ? "text-teal-700"
                  : "text-slate-500"
              }`}
            >
              {canSell ? (
                <>
                  <ReceiptText className="w-5 h-5 mb-0.5" />
                  SUNAT
                </>
              ) : (
                <>
                  <FileCheck className="w-5 h-5 mb-0.5" />
                  Pedidos
                </>
              )}
            </Link>
            <Link
              href="/kardex/"
              className={`flex flex-col items-center py-1 text-[11px] font-medium ${
                isActive("/kardex/") ? "text-teal-700" : "text-slate-500"
              }`}
            >
              <History className="w-5 h-5 mb-0.5" />
              Historial
            </Link>
          </nav>
        );
      })()}

      <HelpChatbot
        userName="Usuario Demo"
        role={state.role}
        isDemo
        externalOpenSignal={helpOpenSignal}
      />
    </div>
  );
}
