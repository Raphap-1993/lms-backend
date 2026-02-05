import Link from "next/link";

import { Card } from "@/components/Card";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

export default function AdminSettingsManualPage() {
  return (
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Admin settings"
        title="Manual de integraciones"
        description="Guia de uso Cloudflare-only para ingestion y reproduccion de video en el LMS."
      />

      <Card>
        <div className="space-y-5 text-sm text-ink-600">
          <section id="cloudflare" className="rounded-2xl border border-surface-200 bg-surface-50 p-4">
            <h2 className="text-lg font-semibold text-ink-900">1) Configurar Cloudflare Stream</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Ingresa a Cloudflare y abre el panel de Stream.</li>
              <li>Crea un API Token con permisos de Stream Read/Write.</li>
              <li>Copia el Account ID y el token.</li>
              <li>En Settings, pega ambos valores y define duracion y TTL.</li>
              <li>Guarda y valida el flujo de subida de video.</li>
              <li>Para lotes grandes, usa carga por dashboard o Copy URL cuando el archivo sea publico.</li>
            </ol>
            <a
              href="https://developers.cloudflare.com/stream/"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex text-brand-700 underline underline-offset-2"
            >
              Documentacion oficial de Cloudflare Stream
            </a>
            <a
              href="https://developers.cloudflare.com/stream/uploading-videos/direct-creator-uploads/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex text-brand-700 underline underline-offset-2"
            >
              Direct upload y Copy URL
            </a>
          </section>

          <section className="rounded-2xl border border-surface-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-ink-900">2) Flujo operativo en Course Builder</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Crea la leccion tipo video.</li>
              <li>Genera upload URL desde la fila de la leccion.</li>
              <li>Sube el archivo y verifica estado del stream.</li>
              <li>Adjunta metadata de stream a la leccion.</li>
              <li>Valida playback en vista estudiante.</li>
            </ol>
          </section>

          <section className="rounded-2xl border border-surface-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-ink-900">Buenas practicas de seguridad</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>No compartas tokens por chat o capturas.</li>
              <li>Rota credenciales periodicamente.</li>
              <li>Usa el checkbox de limpiar token cuando cambie el acceso.</li>
              <li>Valida que solo el rol admin tenga acceso a Settings.</li>
            </ul>
          </section>
        </div>

        <div className="mt-5">
          <Link
            href="/admin/settings"
            className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
          >
            Volver a Settings
          </Link>
        </div>
      </Card>
    </div>
  );
}
