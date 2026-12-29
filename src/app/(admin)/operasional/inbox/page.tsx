"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquare, Plus, Search, Send } from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  ChannelTag,
  PageTransition,
  StatusBadge,
  useConfirm,
} from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface InboxMsg {
  id: string;
  orderId: string | null;
  channel: string;
  customerName: string;
  sender: string;
  body: string;
  isCustomRequest: boolean;
  createdAt: string;
}

interface InboxThread {
  threadKey: string;
  orderId: string | null;
  orderCode: string | null;
  orderStatus: string | null;
  customerName: string;
  channel: string;
  isCustomRequest: boolean;
  lastMessageAt: string;
  messages: InboxMsg[];
}

export default function InboxPelangganPage() {
  const confirm = useConfirm();
  const [threads, setThreads] = React.useState<InboxThread[]>([]);
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [filterChannel, setFilterChannel] = React.useState("ALL");
  const [q, setQ] = React.useState("");
  const [replyText, setReplyText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadThreads = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ channel: filterChannel, q });
      const res = await fetch(`/api/operasional/inbox?${params.toString()}`);
      const json = (await res.json()) as { threads?: InboxThread[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat inbox pelanggan.");
      const list = json.threads ?? [];
      setThreads(list);
      setSelectedKey((prev) => {
        if (prev && list.some((t) => t.threadKey === prev)) return prev;
        return list[0]?.threadKey ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [filterChannel, q]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      void loadThreads();
    }, 150);
    return () => clearTimeout(t);
  }, [loadThreads]);

  const activeThread = React.useMemo(
    () => threads.find((t) => t.threadKey === selectedKey) ?? null,
    [threads, selectedKey]
  );

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Kirim balasan ke pelanggan?", description: "Pesan akan disimpan dan ditandai sebagai balasan terkirim.", confirmLabel: "Ya, Kirim" });
    if (!ok) return;

    if (!activeThread || !replyText.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: activeThread.orderId,
          channel: activeThread.channel,
          customerName: activeThread.customerName,
          sender: "ADMIN",
          body: replyText.trim(),
          isCustomRequest: activeThread.isCustomRequest,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim balasan.");
      setReplyText("");
      await loadThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim balasan.");
    } finally {
      setSending(false);
    }
  };

  const buildOrderFromChatHref = (thread: InboxThread) => {
    const firstCustomerMsg =
      thread.messages.find((m) => m.sender === "CUSTOMER")?.body ?? "";
    const sp = new URLSearchParams({
      new: "1",
      customer: thread.customerName,
      channel: thread.channel,
      notes: firstCustomerMsg.slice(0, 160),
      ...(thread.isCustomRequest ? { custom: "1" } : {}),
    });
    return `/operasional/orderan?${sp.toString()}`;
  };

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-4">
        <OpsPageHeader
          icon={<MessageSquare className="h-5 w-5" />}
          title="Inbox Pelanggan"
          subtitle="Percakapan omnichannel dan permintaan desain kustom tersimpan di basis data."
          actions={
            <Link href="/operasional/orderan?new=1">
              <Button variant="primary" size="sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Buat Pesanan Manual
              </Button>
            </Link>
          }
        />
        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}

        <div className="grid min-h-[560px] min-w-0 max-w-full grid-cols-1 overflow-hidden rounded-xl border border-border bg-surface shadow-card lg:grid-cols-12">
          {/* Left Thread List */}
          <div className="flex min-w-0 flex-col border-b border-border lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="space-y-2.5 border-b border-border p-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari pelanggan atau pesan..."
                  className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["ALL", "SHOPEE", "TOKOPEDIA", "TIKTOK_SHOP", "WHATSAPP"].map(
                  (ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setFilterChannel(ch)}
                      className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-colors ${
                        filterChannel === ch
                          ? "bg-brand-dark text-white"
                          : "bg-subtle text-text-primary hover:bg-border/60"
                      }`}
                    >
                      {ch === "ALL" ? "Semua" : ch.replace("_", " ")}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex-1 divide-y divide-border/80 overflow-y-auto">
              {loading ? (
                <div className="p-6 text-center text-sm text-text-secondary">
                  Memuat percakapan pelanggan...
                </div>
              ) : threads.length === 0 ? (
                <div className="p-6 text-center text-sm text-text-secondary">
                  Tidak ada pesan yang cocok dengan filter.
                </div>
              ) : (
                threads.map((t) => {
                  const isActive = t.threadKey === selectedKey;
                  const lastMsg = t.messages[t.messages.length - 1];
                  return (
                    <button
                      key={t.threadKey}
                      type="button"
                      onClick={() => setSelectedKey(t.threadKey)}
                      className={`w-full px-4 py-3.5 text-left transition-colors ${
                        isActive ? "bg-[#E3F0F2]/60" : "hover:bg-canvas/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-text-primary">
                          {t.customerName}
                        </span>
                        <ChannelTag channel={t.channel} />
                      </div>
                      <div className="mt-1 truncate text-xs text-text-secondary">
                        {lastMsg?.body ?? "-"}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-text-secondary">
                        <span className="font-mono">
                          {t.orderCode ?? "Calon Pesanan"}
                        </span>
                        {t.isCustomRequest && (
                          <span className="font-semibold text-action-accent">
                            Desain Kustom
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Conversation Pane */}
          <div className="flex min-w-0 flex-col lg:col-span-8">
            {activeThread ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-text-primary">
                        {activeThread.customerName}
                      </h2>
                      <ChannelTag channel={activeThread.channel} />
                      {activeThread.orderStatus && (
                        <StatusBadge status={activeThread.orderStatus} />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {activeThread.orderCode ?? "Belum terhubung ke pesanan"}
                      {activeThread.isCustomRequest ? " · Permintaan Desain Kustom" : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={buildOrderFromChatHref(activeThread)}>
                      <Button size="sm" variant="primary">
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Buat Order dari Chat
                      </Button>
                    </Link>
                    {activeThread.orderCode && (
                      <Link href="/operasional/orderan">
                        <Button size="sm" variant="secondary">
                          Lihat Pesanan
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto bg-canvas/50 p-5">
                  {activeThread.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        m.sender === "ADMIN" ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] break-words rounded-lg px-4 py-3 text-sm leading-relaxed ${
                          m.sender === "ADMIN"
                            ? "bg-brand-dark text-white"
                            : "border border-border bg-surface text-text-primary"
                        }`}
                      >
                        {m.body}
                      </div>
                      <span className="mt-1 text-xs text-text-secondary">
                        {m.sender === "ADMIN" ? "Admin Operasional" : activeThread.customerName} ·{" "}
                        {formatDateTime(m.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleSendReply}
                  className="flex items-center gap-2 border-t border-border bg-surface p-3.5"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan untuk pelanggan atau konfirmasi detail kustom..."
                    className="h-10 min-w-0 flex-1 rounded-md border border-border-input bg-surface px-3 text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
                  />
                  <Button type="submit" variant="primary" size="md" loading={sending}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Kirim
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-sm text-text-secondary">
                Pilih percakapan pelanggan di panel kiri untuk melihat detail pesan.
              </div>
            )}
          </div>
        </div>
      </PageTransition>
    </AppShell>
  );
}
