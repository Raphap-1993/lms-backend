"use client";

import Link from "next/link";
import { useState } from "react";

import type { InternalAdminIntegrationsSettingsRead } from "@/lib/types";

type AdminSettingsManagerProps = {
  initialData: InternalAdminIntegrationsSettingsRead;
};

export function AdminSettingsManager({ initialData }: AdminSettingsManagerProps) {
  const [settings, setSettings] = useState(initialData);

  const [cloudflareAccountId, setCloudflareAccountId] = useState(initialData.cloudflare.account_id ?? "");
  const [cloudflareMaxDuration, setCloudflareMaxDuration] = useState(
    String(initialData.cloudflare.max_duration_seconds)
  );
  const [cloudflareUploadTtl, setCloudflareUploadTtl] = useState(String(initialData.cloudflare.upload_ttl_seconds));
  const [cloudflareTokenInput, setCloudflareTokenInput] = useState("");
  const [clearCloudflareToken, setClearCloudflareToken] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isManualOpen, setIsManualOpen] = useState(false);

  async function saveCloudflare() {
    const maxDuration = Number.parseInt(cloudflareMaxDuration, 10);
    const uploadTtl = Number.parseInt(cloudflareUploadTtl, 10);
    if (!Number.isFinite(maxDuration) || maxDuration <= 0 || !Number.isFinite(uploadTtl) || uploadTtl <= 0) {
      setError("Cloudflare durations must be positive integers.");
      setSuccess(null);
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);

    const streamToken = clearCloudflareToken ? "" : cloudflareTokenInput.trim();
    try {
      const response = await fetch("/api/admin/settings/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cloudflare: {
            account_id: cloudflareAccountId.trim() || null,
            max_duration_seconds: maxDuration,
            upload_ttl_seconds: uploadTtl,
            ...(clearCloudflareToken || streamToken ? { stream_api_token: streamToken } : {})
          }
        })
      });
      const body = (await response.json()) as InternalAdminIntegrationsSettingsRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to save Cloudflare settings.");
        return;
      }
      setSettings(body);
      setCloudflareTokenInput("");
      setClearCloudflareToken(false);
      setSuccess("Cloudflare settings saved.");
    } catch {
      setError("Unable to save Cloudflare settings right now.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-brand-200/70 bg-brand-50/70 p-4 shadow-soft backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-brand-700">Configuration manual</p>
            <p className="mt-1 text-sm text-ink-600">
              Cloudflare-only approved flow. This screen controls video credentials for the entire LMS.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/settings/manual"
              className="inline-flex items-center rounded-xl border border-brand-300 bg-white px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
            >
              Open full manual
            </Link>
            <button
              type="button"
              onClick={() => setIsManualOpen(true)}
              className="inline-flex items-center rounded-xl bg-aya-gradient px-3 py-2 text-sm font-semibold text-white shadow-float"
            >
              Open quick guide
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <h3 className="text-lg font-semibold text-ink-900">Cloudflare Stream</h3>
        <p className="mt-1 text-sm text-ink-500">
          Configure upload credentials and defaults for video ingestion in admin builder.
        </p>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Account ID</span>
            <input
              type="text"
              value={cloudflareAccountId}
              onChange={(event) => setCloudflareAccountId(event.target.value)}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Stream API token</span>
            <input
              type="password"
              value={cloudflareTokenInput}
              onChange={(event) => setCloudflareTokenInput(event.target.value)}
              placeholder={settings.cloudflare.token_masked ? "Leave blank to keep current token" : "Paste token"}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Max duration (seconds)</span>
            <input
              type="number"
              min={60}
              value={cloudflareMaxDuration}
              onChange={(event) => setCloudflareMaxDuration(event.target.value)}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Upload URL TTL (seconds)</span>
            <input
              type="number"
              min={60}
              value={cloudflareUploadTtl}
              onChange={(event) => setCloudflareUploadTtl(event.target.value)}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-600">
          <label className="inline-flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
            <input
              type="checkbox"
              checked={clearCloudflareToken}
              onChange={(event) => setClearCloudflareToken(event.target.checked)}
              className="h-4 w-4 rounded border-surface-300"
            />
            Clear stored token
          </label>
          <span>
            Token status:{" "}
            <strong className="text-ink-900">
              {settings.cloudflare.token_configured ? settings.cloudflare.token_masked : "not configured"}
            </strong>
          </span>
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={() => void saveCloudflare()}
            disabled={isSaving}
            className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? "Saving..." : "Save Cloudflare settings"}
          </button>
        </div>
      </section>

      {(error || success) && (
        <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          {error && <p className="text-sm text-rose-700">{error}</p>}
          {success && <p className="text-sm text-brand-700">{success}</p>}
        </section>
      )}

      {isManualOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="integrations-manual-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink-900/35 p-3 sm:p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/70 bg-white p-4 shadow-soft sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-brand-700">Quick guide</p>
                <h3 id="integrations-manual-title" className="text-xl font-semibold text-ink-900">
                  Cloudflare-only configuration
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsManualOpen(false)}
                className="rounded-xl border border-surface-200 px-3 py-1 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-ink-600">
              <div className="rounded-xl border border-surface-200 bg-surface-50 p-3">
                <p className="font-semibold text-ink-900">1) Configure credentials</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>Create an API token with Stream Read/Write permissions.</li>
                  <li>Copy your Cloudflare Account ID.</li>
                  <li>Save both values on this screen.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-surface-200 bg-surface-50 p-3">
                <p className="font-semibold text-ink-900">2) Video flow in builder</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>Create a video lesson.</li>
                  <li>Generate upload URL.</li>
                  <li>Upload video and validate status.</li>
                  <li>Attach stream metadata to the lesson.</li>
                </ol>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/admin/settings/manual#cloudflare"
                className="inline-flex items-center rounded-xl border border-brand-300 bg-white px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
              >
                Open full manual
              </Link>
              <button
                type="button"
                onClick={() => setIsManualOpen(false)}
                className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
              >
                Continue setup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
