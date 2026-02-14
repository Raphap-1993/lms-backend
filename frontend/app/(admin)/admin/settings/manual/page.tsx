import Link from "next/link";

import { Card } from "@/components/Card";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

export default function AdminSettingsManualPage() {
  return (
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Admin settings"
        title="Integrations manual"
        description="Cloudflare-only guide for LMS video ingestion and playback."
      />

      <Card>
        <div className="space-y-5 text-sm text-ink-600">
          <section id="cloudflare" className="rounded-2xl border border-surface-200 bg-surface-50 p-4">
            <h2 className="text-lg font-semibold text-ink-900">1) Configure Cloudflare Stream</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Open Cloudflare and go to the Stream dashboard.</li>
              <li>Create an API token with Stream Read/Write permissions.</li>
              <li>Copy the Account ID and token.</li>
              <li>In Settings, paste both values and define duration and TTL.</li>
              <li>Save and validate the video upload flow.</li>
              <li>For large batches, use dashboard upload or Copy URL for public files.</li>
            </ol>
            <a
              href="https://developers.cloudflare.com/stream/"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex text-brand-700 underline underline-offset-2"
            >
              Official Cloudflare Stream documentation
            </a>
            <a
              href="https://developers.cloudflare.com/stream/uploading-videos/direct-creator-uploads/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex text-brand-700 underline underline-offset-2"
            >
              Direct upload and Copy URL
            </a>
          </section>

          <section className="rounded-2xl border border-surface-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-ink-900">2) Course Builder operational flow</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Create a video lesson.</li>
              <li>Generate an upload URL from the lesson row.</li>
              <li>Upload the file and verify stream status.</li>
              <li>Attach stream metadata to the lesson.</li>
              <li>Validate playback in student view.</li>
            </ol>
          </section>

          <section className="rounded-2xl border border-surface-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-ink-900">Security best practices</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Do not share tokens via chat or screenshots.</li>
              <li>Rotate credentials periodically.</li>
              <li>Use the clear-token checkbox when access changes.</li>
              <li>Verify only admin role can access Settings.</li>
            </ul>
          </section>
        </div>

        <div className="mt-5">
          <Link
            href="/admin/settings"
            className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
          >
            Back to Settings
          </Link>
        </div>
      </Card>
    </div>
  );
}
