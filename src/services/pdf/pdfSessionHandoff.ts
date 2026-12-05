/**
 * Ephemeral in-memory RAM handoff for passing files selected in the PDF Hub
 * upload panel directly into a PDF workspace on navigation.
 * Zero disk/localStorage/network persistence; cleared immediately on consume.
 */

interface PendingPdfHandoff {
  targetToolId: string;
  files: File[];
  createdAt: number;
}

const HANDOFF_TTL_MS = 60_000;
let pendingHandoff: PendingPdfHandoff | null = null;

export function setPendingPdfHandoff(targetToolId: string, files: File[]): void {
  if (!files.length) {
    pendingHandoff = null;
    return;
  }
  pendingHandoff = {
    targetToolId,
    files: [...files],
    createdAt: Date.now()
  };
}

export function consumePendingPdfHandoff(toolId: string): File[] {
  if (!pendingHandoff) return [];
  const isExpired = Date.now() - pendingHandoff.createdAt > HANDOFF_TTL_MS;
  if (isExpired) {
    pendingHandoff = null;
    return [];
  }
  if (pendingHandoff.targetToolId !== toolId) {
    return [];
  }
  const files = pendingHandoff.files;
  pendingHandoff = null;
  return files;
}

export function clearPendingPdfHandoff(): void {
  pendingHandoff = null;
}
