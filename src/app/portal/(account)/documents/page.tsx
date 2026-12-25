import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink, FileText, Lock } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { PanelSkeleton, PortalHeader, StatusBadge } from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { fileUrl } from "@/lib/files/urls";
import { formatBytes, formatDate } from "@/lib/format";
import { DOCUMENT_STATUS, DOCUMENT_TYPE_LABEL } from "@/lib/status-labels";
import { listMyDocuments } from "@/services/portal/records";

export const metadata: Metadata = { title: "Documents" };

async function DocumentList() {
  const user = await requireUser();
  const documents = await listMyDocuments(user);
  if (documents.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="size-6" aria-hidden />}
        title="No documents uploaded"
        description="Identification, birth certificates and other supporting documents are uploaded as part of each registration form."
      />
    );
  }
  return (
    <ul className="divide-y divide-sand-200 overflow-hidden rounded-xl border border-sand-300 bg-white">
      {documents.map((document) => (
        <li key={document.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
              <FileText className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-charcoal">{DOCUMENT_TYPE_LABEL[document.type]}</p>
              <p className="truncate text-sm text-charcoal-500">
                {document.fileName} · {formatBytes(document.sizeBytes)} · uploaded {formatDate(document.uploadedAt)}
              </p>
              <p className="text-xs text-charcoal-500">
                For {document.subject} · <span className="font-mono">{document.registrationReference}</span>
              </p>
              {document.reviewNote ? (
                <p className="mt-2 rounded-md bg-danger/6 px-3 py-2 text-sm text-danger">{document.reviewNote}</p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
            <StatusBadge meta={DOCUMENT_STATUS[document.status]} />
            <a
              href={fileUrl(document.fileId)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-semibold text-forest-700 hover:underline"
            >
              View <ExternalLink className="size-3.5" aria-hidden />
              <span className="sr-only">{DOCUMENT_TYPE_LABEL[document.type]} (opens in a new tab)</span>
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function PortalDocumentsPage() {
  return (
    <>
      <PortalHeader
        eyebrow="Supporting files"
        title="Documents"
        description="Files attached to your registrations and whether the organisers have accepted them."
      />
      <p className="mb-6 flex items-start gap-2 text-sm text-charcoal-500">
        <Lock className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden />
        Documents are private. Only you and authorised registration staff can open them; they are never shown on the public
        website.
      </p>
      <Suspense fallback={<PanelSkeleton rows={3} />}>
        <DocumentList />
      </Suspense>
    </>
  );
}
