"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  Briefcase,
  Calculator,
  Wrench,
  ShieldCheck,
  PackageCheck,
  BarChart3,
} from "lucide-react";
import { DEMO_ACCOUNTS } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { InteriyoursLogo } from "@/components/ui/Logo";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "@/components/ui/motion";

const ROLE_ICON: Record<Role, React.ComponentType<{ className?: string }>> = {
  ADMIN_OPERASIONAL: Briefcase,
  ADMIN_KEUANGAN: Calculator,
  KOORDINATOR_LINI_1: Wrench,
  KOORDINATOR_LINI_2: ShieldCheck,
  PACKING: PackageCheck,
  OWNER: BarChart3,
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loadingRole, setLoadingRole] = React.useState<Role | "FORM" | null>(
    null
  );

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoadingRole("FORM");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk ke sistem.");
        return;
      }
      if (data.redirectTo) {
        router.push(data.redirectTo);
        router.refresh();
      }
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoadingRole(null);
    }
  };

  const handleDemoLogin = async (role: Role) => {
    setError(null);
    setLoadingRole(role);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk dengan akun demo.");
        return;
      }
      if (data.redirectTo) {
        router.push(data.redirectTo);
        router.refresh();
      }
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas lg:grid lg:grid-cols-12">
      {/* Left Studio Identity Panel */}
      <aside className="flex min-w-0 max-w-full flex-col justify-between bg-brand-dark px-6 py-10 text-[#E6ECEB] sm:px-7 lg:col-span-5 lg:px-12 lg:py-14">
        <div>
          <InteriyoursLogo theme="dark" variant="horizontal" size="lg" />

          <h1 className="mt-10 text-3xl font-semibold leading-tight tracking-tight text-white lg:text-4xl">
            Satu aliran kerja dari pesanan hingga drop-off.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#B2C4C6]">
            Kelola pesanan omnichannel, perhitungan bahan baku berbasis poin
            (1 poin = 30 × 30 cm), STP mingguan Lini 1, perakitan &amp; uji jam
            10 menit Lini 2, hingga HPP dan penggajian borongan.
          </p>
        </div>

        <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-white/15 pt-6 text-xs sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-[#C6D8DA]">Format STP L1</dt>
            <dd className="mt-1 break-all font-mono text-white">STP-L1-YYYYMMDD</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[#C6D8DA]">Format STP L2</dt>
            <dd className="mt-1 font-mono text-white">B01 · B02 · T01</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[#C6D8DA]">Satuan Poin</dt>
            <dd className="mt-1 font-mono text-white">30 × 30 cm</dd>
          </div>
        </dl>
      </aside>

      {/* Right Authentication & Quick Role Demo */}
      <main className="flex min-w-0 max-w-full items-center justify-center px-5 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <PageTransition className="w-full max-w-xl space-y-8">
          {/* Standard Login Form */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-card">
            <h2 className="text-lg font-semibold text-text-primary">
              Masuk ke Interiyours ERP
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Gunakan akun studio Anda atau pilih peran demo di bawah untuk
              langsung membuka ruang kerja terkait.
            </p>

            <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Email Studio"
                  type="email"
                  placeholder="nama@interiyours.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Input
                  label="Kata Sandi"
                  type="password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-sm border border-[#ECC7C5] bg-[#FBEAE9] px-3 py-2 text-xs text-[#96312D]"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-text-secondary">
                  Sandi akun demo:{" "}
                  <code className="rounded-sm bg-subtle px-1.5 py-0.5 font-mono text-xs text-text-primary">
                    demo123
                  </code>
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  loading={loadingRole === "FORM"}
                >
                  Masuk
                </Button>
              </div>
            </form>
          </section>

          {/* 1-Click Demo Role Access */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-text-primary">
                Akses Cepat Demo per Peran
              </h2>
              <span className="text-xs text-text-secondary">
                6 peran aktif · 1 klik masuk
              </span>
            </div>

            <StaggerContainer className="grid gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = ROLE_ICON[acc.role];
                const isLoading = loadingRole === acc.role;
                return (
                  <StaggerItem key={acc.role}>
                    <button
                      type="button"
                      disabled={loadingRole !== null}
                      onClick={() => handleDemoLogin(acc.role)}
                      className="group flex h-full w-full flex-col justify-between rounded-xl border border-border bg-surface p-4 text-left shadow-card transition-colors hover:border-action-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary disabled:opacity-60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Icon
                            className="h-4 w-4 shrink-0 text-action-primary"
                            aria-hidden="true"
                          />
                          <div>
                            <div className="text-sm font-semibold text-text-primary group-hover:text-brand-dark">
                              {acc.label}
                            </div>
                            <div className="text-xs text-text-secondary">
                              {acc.name} · {acc.area}
                            </div>
                          </div>
                        </div>
                        {isLoading && (
                          <span className="font-mono text-xs text-action-primary">
                            Memuat...
                          </span>
                        )}
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-text-secondary">
                        {acc.description}
                      </p>
                    </button>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          </section>
        </PageTransition>
      </main>
    </div>
  );
}
