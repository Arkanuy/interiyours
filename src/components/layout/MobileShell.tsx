"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  LayoutDashboard,
  ShoppingBag,
  BarChart3,
  Wrench,
  ClipboardList,
  ShieldCheck,
  Box,
  Truck,
  Layers,
  Receipt,
  LayoutGrid,
  ArrowLeftRight,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO_ACCOUNTS, ROLE_LABELS, type SessionUser } from "@/lib/auth";
import { getWorkshopTabs, type NavItem } from "@/lib/navigation";
import { InteriyoursLogo } from "@/components/ui/Logo";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { useConfirm } from "@/components/ui/ConfirmDialog";

const MOBILE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  wrench: Wrench,
  "clipboard-list": ClipboardList,
  "shield-check": ShieldCheck,
  box: Box,
  truck: Truck,
  layers: Layers,
  receipt: Receipt,
  "layout-grid": LayoutGrid,
  "shopping-bag": ShoppingBag,
  "bar-chart-3": BarChart3,
};

export interface MobileShellProps {
  role: Role;
  user?: SessionUser | null;
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  tabs?: NavItem[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  children: React.ReactNode;
}

/**
 * MobileShell: True Responsive Per-Role Workshop Shell (Warm Studio Craft v2.1).
 * - Desktop (>= lg): 248px fixed Dark Teal #142629 sidebar with role-isolated nav + full-width #F6F5F1 workspace.
 * - Mobile (< lg): Dark Teal topbar + NotificationBell + full-width workspace + fixed bottom role nav bar.
 */
export function MobileShell({
  role,
  user,
  title,
  subtitle,
  headerRight,
  tabs,
  activeTab,
  onTabChange,
  children,
}: MobileShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const confirm = useConfirm();
  const [desktopRoleMenuOpen, setDesktopRoleMenuOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);

  const navTabs = React.useMemo(() => tabs ?? getWorkshopTabs(role), [tabs, role]);
  const activeUser =
    user ??
    DEMO_ACCOUNTS.find((a) => a.role === role) ??
    DEMO_ACCOUNTS[2];

  const handleSwitchRole = async (targetRole: Role) => {
    if (targetRole === role) {
      setDesktopRoleMenuOpen(false);
      setMobileMenuOpen(false);
      return;
    }
    const ok = await confirm({
      title: `Ganti peran ke ${ROLE_LABELS[targetRole]}?`,
      description: `Anda akan berpindah dari sesi ${ROLE_LABELS[role]} ke halaman ${ROLE_LABELS[targetRole]}.`,
      confirmLabel: "Ya, Ganti Peran",
      tone: "warning",
    });
    if (!ok) return;
    setSwitching(true);
    setDesktopRoleMenuOpen(false);
    setMobileMenuOpen(false);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });
      const data = (await res.json()) as { redirectTo?: string };
      if (data.redirectTo) {
        router.push(data.redirectTo);
        router.refresh();
      }
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: "Keluar dari akun?",
      description: `Sesi ${activeUser.name} (${ROLE_LABELS[role]}) akan diakhiri dan Anda akan diarahkan ke halaman login.`,
      confirmLabel: "Ya, Keluar",
      tone: "logout",
    });
    if (!ok) return;
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const isTabActive = (tab: NavItem) => {
    if (activeTab && tab.tabId) return activeTab === tab.tabId;
    return pathname === tab.href || pathname.startsWith(`${tab.href}/`);
  };

  const gridColsClass =
    navTabs.length === 4 ? "grid-cols-4" : "grid-cols-5";

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-text-primary">
      {/* Desktop 248px Fixed Dark Teal Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[248px] lg:flex-col bg-brand-dark text-[#E6ECEB]">
        {/* Brand Header */}
        <div className="flex h-[72px] items-center border-b border-white/10 px-5">
          <Link
            href={DEMO_ACCOUNTS.find((a) => a.role === role)?.homePath ?? "/lini-1"}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm"
          >
            <InteriyoursLogo theme="dark" variant="horizontal" size="md" />
          </Link>
        </div>

        {/* Vertical Role-Isolated Workshop Navigation */}
        <nav
          aria-label="Navigasi workshop"
          className="flex-1 overflow-y-auto px-3 py-5"
        >
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-[#9CB5B9]">
            {ROLE_LABELS[role]}
          </p>
          <ul className="space-y-1">
            {navTabs.map((tab) => {
              const Icon = MOBILE_ICONS[tab.icon] ?? Wrench;
              const isActive = isTabActive(tab);
              const itemClass = cn(
                "group relative flex min-h-[42px] w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                isActive
                  ? "bg-[#243F44] font-semibold text-white"
                  : "font-normal text-[#D4E1E3] hover:bg-white/10 hover:text-white"
              );

              return (
                <li key={tab.tabId ?? tab.href}>
                  {onTabChange && tab.tabId ? (
                    <button
                      type="button"
                      onClick={() => onTabChange(tab.tabId!)}
                      aria-current={isActive ? "page" : undefined}
                      className={itemClass}
                    >
                      {isActive && (
                        <span
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-sm bg-[#E0A458]"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-[#E0A458]" : "text-[#9CB5B9] group-hover:text-white"
                        )}
                      />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  ) : (
                    <Link
                      href={tab.href}
                      aria-current={isActive ? "page" : undefined}
                      className={itemClass}
                    >
                      {isActive && (
                        <span
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-sm bg-[#E0A458]"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-[#E0A458]" : "text-[#9CB5B9] group-hover:text-white"
                        )}
                      />
                      <span className="truncate">{tab.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Desktop Profile + Role Switcher Footer */}
        <div className="relative border-t border-white/10 p-3.5">
          {desktopRoleMenuOpen && (
            <div className="absolute bottom-full left-3.5 right-3.5 mb-2 rounded-lg border border-border bg-surface p-1.5 text-text-primary shadow-elevated">
              <div className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Ganti Peran Demo
              </div>
              <div className="max-h-60 overflow-y-auto space-y-0.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    disabled={switching}
                    onClick={() => handleSwitchRole(acc.role)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-subtle",
                      acc.role === role && "bg-subtle font-semibold text-brand-dark"
                    )}
                  >
                    <span className="truncate">{acc.label}</span>
                    <span className="ml-2 shrink-0 text-xs text-text-secondary">
                      {acc.area === "Workshop Mobile" ? "Workshop" : "Web"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#243F44] font-mono text-xs font-semibold text-white border border-white/20">
              {activeUser.avatarInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">
                {activeUser.name}
              </div>
              <div className="truncate text-xs text-[#C6D8DA]">
                {ROLE_LABELS[role]}
              </div>
            </div>
          </div>

          <div className="mt-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => setDesktopRoleMenuOpen((v) => !v)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ganti Peran</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/20 bg-white/10 text-white hover:bg-status-danger transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-h-screen min-w-0 max-w-full flex-1 flex-col overflow-x-clip lg:pl-[248px]">
        {/* Mobile Dark Teal Topbar (< lg) */}
        <header className="sticky top-0 z-30 w-full max-w-full bg-brand-dark px-4 py-3 text-white lg:hidden">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <InteriyoursLogo theme="dark" variant="horizontal" size="sm" className="min-w-0" />
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 shrink-0">
              {headerRight}
              <NotificationBell role={role} tone="dark" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Ganti peran workshop"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white hover:bg-white/15"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 min-w-0 border-t border-white/10 pt-2">
            <div className="flex min-w-0 items-baseline justify-between gap-2">
              <h1 className="min-w-0 truncate text-base font-bold tracking-tight text-white">
                {title}
              </h1>
              <span className="shrink-0 text-xs text-[#C6D8DA]">
                {ROLE_LABELS[role]}
              </span>
            </div>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-[#C6D8DA]">
                {subtitle}
              </p>
            )}
          </div>

          {mobileMenuOpen && (
            <div className="mt-3 rounded-lg border border-white/15 bg-[#1D3539] p-2.5 text-xs">
              <div className="flex items-center justify-between px-1.5 pb-2 text-xs text-[#C6D8DA]">
                <span>{activeUser.name}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 text-[#FCA5A5] hover:underline"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  Keluar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    disabled={switching}
                    onClick={() => handleSwitchRole(acc.role)}
                    className={cn(
                      "rounded-sm px-2.5 py-2 text-left transition-colors",
                      acc.role === role
                        ? "bg-action-primary text-white font-semibold"
                        : "bg-white/10 text-white hover:bg-white/15"
                    )}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </header>

        {/* Desktop Page Header (>= lg) */}
        <div className="hidden lg:block w-full max-w-full border-b border-border bg-surface/90 px-8 py-5">
          <div className="mx-auto flex w-full max-w-[1360px] min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="break-words text-2xl font-bold tracking-tight text-text-primary">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 break-words text-sm text-text-secondary">{subtitle}</p>
              )}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2.5 shrink-0">
              {headerRight}
              <NotificationBell role={role} tone="light" />
            </div>
          </div>
        </div>

        {/* Scrollable Full-Width Workspace */}
        <main className="min-w-0 flex-1 max-w-full px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10">
          <div className="mx-auto w-full min-w-0 max-w-[1360px]">{children}</div>
        </main>

        {/* Mobile Fixed Bottom Tab Bar (< lg) */}
        <nav
          aria-label="Navigasi bawah workshop"
          className="fixed bottom-0 inset-x-0 z-30 w-full max-w-full overflow-x-clip border-t border-border bg-surface/95 backdrop-blur-sm lg:hidden"
        >
          <ul className={cn("grid", gridColsClass)}>
            {navTabs.map((tab: NavItem) => {
              const Icon = MOBILE_ICONS[tab.icon] ?? Wrench;
              const isActive = isTabActive(tab);
              const tabClass = cn(
                "relative flex min-h-[60px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action-primary",
                isActive
                  ? "text-action-primary font-semibold"
                  : "text-text-secondary font-medium hover:text-text-primary"
              );

              return (
                <li key={tab.tabId ?? tab.href} className="min-w-0">
                  {onTabChange && tab.tabId ? (
                    <button
                      type="button"
                      onClick={() => onTabChange(tab.tabId!)}
                      aria-current={isActive ? "page" : undefined}
                      className={tabClass}
                    >
                      {isActive && (
                        <span
                          className="absolute top-0 left-3 right-3 h-0.5 rounded-b-sm bg-action-accent"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-action-primary" : "text-text-secondary"
                        )}
                      />
                      <span className="max-w-full truncate leading-tight">
                        {tab.label}
                      </span>
                    </button>
                  ) : (
                    <Link
                      href={tab.href}
                      aria-current={isActive ? "page" : undefined}
                      className={tabClass}
                    >
                      {isActive && (
                        <span
                          className="absolute top-0 left-3 right-3 h-0.5 rounded-b-sm bg-action-accent"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-action-primary" : "text-text-secondary"
                        )}
                      />
                      <span className="max-w-full truncate leading-tight">
                        {tab.label}
                      </span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
