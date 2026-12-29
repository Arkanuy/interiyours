"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Layers,
  ClipboardList,
  Wrench,
  Truck,
  Wallet,
  Receipt,
  Calculator,
  Users,
  CalendarCheck,
  Banknote,
  BarChart3,
  ShieldCheck,
  Box,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  LogOut,
  ArrowLeftRight,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO_ACCOUNTS, ROLE_LABELS, type SessionUser } from "@/lib/auth";
import { getAdminNavGroups, getAdminMobileTabs, type NavItem } from "@/lib/navigation";
import { SlideDrawer } from "@/components/ui/motion";
import { InteriyoursLogo } from "@/components/ui/Logo";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { useConfirm } from "@/components/ui/ConfirmDialog";

const ICON_MAP: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  "shopping-bag": ShoppingBag,
  package: Package,
  layers: Layers,
  "clipboard-list": ClipboardList,
  wrench: Wrench,
  truck: Truck,
  wallet: Wallet,
  receipt: Receipt,
  calculator: Calculator,
  users: Users,
  "calendar-check": CalendarCheck,
  banknote: Banknote,
  "bar-chart-3": BarChart3,
  "shield-check": ShieldCheck,
  box: Box,
  "layout-grid": LayoutGrid,
};

export interface AppShellProps {
  role: Role;
  user?: SessionUser | null;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  children: React.ReactNode;
}

export function AppShell({
  role,
  user,
  title,
  subtitle,
  actions,
  activeTab,
  onTabChange,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const confirm = useConfirm();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);

  const navGroups = React.useMemo(() => getAdminNavGroups(role), [role]);
  const mobileTabs = React.useMemo(() => getAdminMobileTabs(role), [role]);
  const activeUser =
    user ??
    DEMO_ACCOUNTS.find((a) => a.role === role) ??
    DEMO_ACCOUNTS[0];

  const handleSwitchRole = async (targetRole: Role) => {
    if (targetRole === role) {
      setRoleMenuOpen(false);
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
    setRoleMenuOpen(false);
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

  const renderNavContent = (isCompact: boolean, onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-brand-dark text-[#E6ECEB]">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-[72px] items-center border-b border-white/10 px-4",
          isCompact ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href={DEMO_ACCOUNTS.find((a) => a.role === role)?.homePath ?? "/operasional"}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm"
          onClick={onNavigate}
        >
          <InteriyoursLogo
            theme="dark"
            variant={isCompact ? "mark" : "horizontal"}
            size={isCompact ? "sm" : "md"}
          />
        </Link>

        {!isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-expanded={!collapsed}
            aria-label="Ciutkan navigasi samping"
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#9FB3B6] hover:bg-white/10 hover:text-white transition-colors"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {isCompact && (
        <div className="flex justify-center border-b border-white/10 py-2">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-expanded={!collapsed}
            aria-label="Perluas navigasi samping"
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#9FB3B6] hover:bg-white/10 hover:text-white transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Navigation groups */}
      <nav
        aria-label="Navigasi utama"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {navGroups.map((group) => (
          <div key={group.title}>
            {!isCompact && (
              <p className="mb-1.5 px-2.5 text-xs font-semibold uppercase tracking-wider text-[#9CB5B9]">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const isRoot =
                  item.href === "/operasional" ||
                  item.href === "/keuangan" ||
                  item.href === "/owner";
                const isActive =
                  activeTab && item.tabId
                    ? activeTab === item.tabId
                    : isRoot
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                const navClass = cn(
                  "group relative flex min-h-[40px] w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  isCompact && "justify-center px-0",
                  isActive
                    ? "bg-[#243F44] font-semibold text-white"
                    : "font-normal text-[#D4E1E3] hover:bg-white/10 hover:text-white"
                );

                return (
                  <li key={item.tabId ?? item.href}>
                    {onTabChange && item.tabId ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTabChange(item.tabId!);
                          onNavigate?.();
                        }}
                        title={isCompact ? item.label : undefined}
                        aria-label={isCompact ? item.label : undefined}
                        aria-current={isActive ? "page" : undefined}
                        className={navClass}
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
                        {!isCompact && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </button>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        title={isCompact ? item.label : undefined}
                        aria-label={isCompact ? item.label : undefined}
                        aria-current={isActive ? "page" : undefined}
                        className={navClass}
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
                        {!isCompact && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Role Switcher & User Footer */}
      <div className="relative border-t border-white/10 p-3">
        {roleMenuOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 rounded-lg border border-border bg-surface p-1.5 text-text-primary shadow-elevated">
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
                    "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-xs transition-colors hover:bg-subtle",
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

        <div
          className={cn(
            "flex items-center gap-2.5",
            isCompact && "flex-col gap-2"
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#243F44] font-mono text-xs font-semibold text-white border border-white/20">
            {activeUser.avatarInitials}
          </div>
          {!isCompact && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">
                {activeUser.name}
              </div>
              <div className="truncate text-xs text-[#C6D8DA]">
                {ROLE_LABELS[role]}
              </div>
            </div>
          )}
        </div>

        <div
          className={cn(
            "mt-2.5 flex gap-1.5",
            isCompact && "flex-col items-center"
          )}
        >
          <button
            type="button"
            onClick={() => setRoleMenuOpen((v) => !v)}
            title="Ganti peran demo"
            aria-label="Ganti peran demo"
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-sm border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors",
              isCompact ? "h-8 w-8 p-0" : "flex-1"
            )}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            {!isCompact && <span>Ganti Peran</span>}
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
    </div>
  );

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-clip bg-canvas">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col transition-[width] duration-200",
          collapsed ? "lg:w-[72px]" : "lg:w-[248px]"
        )}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      <SlideDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        side="left"
        ariaLabel="Menu navigasi Interiyours"
        className="max-w-[264px] bg-brand-dark"
      >
        <div className="relative h-full">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="absolute right-3 top-4 z-10 rounded-sm p-1.5 text-[#9FB3B6] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          {renderNavContent(false, () => setMobileOpen(false))}
        </div>
      </SlideDrawer>

      {/* Main workspace */}
      <div
        className={cn(
          "flex min-h-screen min-w-0 max-w-full flex-1 flex-col overflow-x-clip transition-[padding] duration-200",
          collapsed ? "lg:pl-[72px]" : "lg:pl-[248px]"
        )}
      >
        {/* Mobile top header (< lg) */}
        <header className="sticky top-0 z-20 flex h-14 w-full max-w-full items-center justify-between gap-2 border-b border-border bg-surface px-4 lg:hidden">
          <Link
            href={DEMO_ACCOUNTS.find((a) => a.role === role)?.homePath ?? "/operasional"}
            className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary rounded-sm"
          >
            <InteriyoursLogo theme="light" variant="horizontal" size="sm" className="min-w-0" />
          </Link>
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell role={role} tone="light" />
            <span className="shrink-0 truncate rounded-md border border-border bg-subtle/80 px-2.5 py-1 text-xs font-medium text-text-primary">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </header>

        {/* Page Header (optional) */}
        {(title || actions) && (
          <div className="w-full max-w-full border-b border-border bg-surface/90 px-4 py-4 sm:px-5 sm:py-5 lg:px-8">
            <div className="mx-auto flex w-full max-w-[1360px] min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                {title && (
                  <h1 className="break-words text-xl font-bold tracking-tight text-text-primary sm:text-2xl">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1 break-words text-sm leading-snug text-text-secondary">
                    {subtitle}
                  </p>
                )}
              </div>
              <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
                {actions}
                <div className="hidden lg:block">
                  <NotificationBell role={role} tone="light" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <main className="min-w-0 flex-1 max-w-full px-4 py-5 pb-24 sm:px-5 sm:py-6 lg:px-8 lg:py-7 lg:pb-8">
          <div className="mx-auto w-full min-w-0 max-w-[1360px]">{children}</div>
        </main>

        {/* Mobile Fixed Bottom App Bar (< lg) */}
        <nav
          aria-label="Navigasi bawah aplikasi"
          className="fixed inset-x-0 bottom-0 z-30 w-full max-w-full overflow-x-clip border-t border-border bg-surface/95 backdrop-blur-sm lg:hidden"
        >
          <ul className={cn("grid", role === "OWNER" ? "grid-cols-4" : "grid-cols-5")}>
            {mobileTabs.map((tab) => {
              const Icon = ICON_MAP[tab.icon];
              const isRoot =
                tab.href === "/operasional" ||
                tab.href === "/keuangan" ||
                tab.href === "/owner";
              const isActive =
                activeTab && tab.tabId
                  ? activeTab === tab.tabId
                  : isRoot
                    ? pathname === tab.href
                    : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

              const tabClass = cn(
                "relative flex min-h-[60px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action-primary",
                isActive
                  ? "font-semibold text-action-primary"
                  : "font-medium text-text-secondary hover:text-text-primary"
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
            {role !== "OWNER" && (
              <li className="min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-expanded={mobileOpen}
                  aria-label="Buka menu lainnya"
                  className={cn(
                    "relative flex min-h-[60px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action-primary",
                    mobileOpen
                      ? "font-semibold text-action-primary"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  <LayoutGrid
                    className={cn(
                      "h-4 w-4 shrink-0",
                      mobileOpen ? "text-action-primary" : "text-text-secondary"
                    )}
                    aria-hidden="true"
                  />
                  <span className="max-w-full truncate leading-tight">
                    Lainnya
                  </span>
                </button>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </div>
  );
}
