import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileWarning,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  cleanupPdfPage,
  clonePdfBytes,
  openManagedPdfDocument,
  releaseCanvasMemory,
  type ManagedPdfSession,
} from '../../services/pdf/pdfRuntime.ts';
import type { PdfRedactionBox, PdfRedactionMode } from '../../services/pdf/v2/pdfRedactionEngine';
import { type PdfErrorInput } from './PdfErrorAlert.tsx';
import PdfErrorDisplay from './PdfErrorDisplay.tsx';
import type { Language } from '../../i18n/translations.ts';

export interface PdfRedactionRegion extends PdfRedactionBox {
  id: string;
}

interface PdfRedactionEditorProps {
  file: File | null;
  password?: string;
  regions: PdfRedactionRegion[];
  onRegionsChange: (next: PdfRedactionRegion[]) => void;
  stripMetadata: boolean;
  onStripMetadataChange: (val: boolean) => void;
  redactionMode: PdfRedactionMode;
  onRedactionModeChange: (val: PdfRedactionMode) => void;
  language?: Language;
}

interface LoadedDocAudit {
  numPages: number;
  metadataKeys: string[];
  hasScannedPages: boolean;
  scannedPages: number[];
  pageDims: Array<{ width: number; height: number }>;
}

interface TextItemRecord {
  pageIndex: number;
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

type DragInteraction =
  | {
      kind: 'draw';
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
    }
  | {
      kind: 'move';
      regionId: string;
      startMouseX: number;
      startMouseY: number;
      origBox: PdfRedactionRegion;
    }
  | {
      kind: 'resize';
      regionId: string;
      startMouseX: number;
      startMouseY: number;
      origBox: PdfRedactionRegion;
    };

export default function PdfRedactionEditor({
  file,
  password,
  regions,
  onRegionsChange,
  stripMetadata,
  onStripMetadataChange,
  redactionMode,
  onRedactionModeChange,
  language = 'en',
}: PdfRedactionEditorProps) {
  const isEs = language === 'es';
  const [loading, setLoading] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [loadError, setLoadError] = useState<PdfErrorInput | null>(null);
  const [docAudit, setDocAudit] = useState<LoadedDocAudit | null>(null);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [searchStatus, setSearchStatus] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragInteraction | null>(null);

  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<ManagedPdfSession | null>(null);
  const viewportRef = useRef<any>(null);
  const textItemsRef = useRef<TextItemRecord[]>([]);

  const disposeSession = useCallback(async () => {
    if (sessionRef.current) {
      await sessionRef.current.dispose();
      sessionRef.current = null;
    }
    viewportRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      void disposeSession();
      releaseCanvasMemory(canvasRef.current);
    };
  }, [disposeSession]);

  // Load PDF document and run quick client-side text/metadata audit
  useEffect(() => {
    setCurrentPageIdx(0);
    setSelectedRegionId(null);
    setSearchStatus(null);
    textItemsRef.current = [];

    if (!file) {
      setDocAudit(null);
      setLoadError(null);
      void disposeSession();
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    (async () => {
      await disposeSession();
      try {
        const rawBuf = await file.arrayBuffer();
        if (cancelled) return;

        const safeBytes = clonePdfBytes(rawBuf);
        const session = await openManagedPdfDocument(
          safeBytes,
          password ? { password } : {}
        );
        if (cancelled) {
          await session.dispose();
          return;
        }
        sessionRef.current = session;

        const pdfDoc = session.pdfDoc;
        const numPages = Number(pdfDoc.numPages || 0);

        // Extract exposed metadata keys
        const metadataKeys: string[] = [];
        try {
          const meta = await pdfDoc.getMetadata();
          const info = (meta?.info || {}) as Record<string, unknown>;
          for (const k of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer']) {
            if (typeof info[k] === 'string' && String(info[k]).trim().length > 0) {
              metadataKeys.push(k);
            }
          }
          if (meta?.metadata) {
            metadataKeys.push('XMP Stream');
          }
        } catch {
          // Ignore optional metadata error
        }

        const pageDims: Array<{ width: number; height: number }> = [];
        const scannedPages: number[] = [];
        const collectedText: TextItemRecord[] = [];

        for (let p = 1; p <= numPages; p++) {
          const page = await pdfDoc.getPage(p);
          try {
            const vp = page.getViewport({ scale: 1.0 });
            pageDims.push({ width: vp.width, height: vp.height });
            const tc = await page.getTextContent();
            const items = (tc.items || []).filter(
              (it: any) => typeof it?.str === 'string' && it.str.trim().length > 0 && Array.isArray(it.transform)
            );
            if (items.length === 0) {
              scannedPages.push(p - 1);
            }
            for (const it of items) {
              const tx = it.transform as number[];
              const fontSize = Math.max(4, Math.hypot(tx[0] || 0, tx[1] || 0) || Math.abs(tx[3] || 12));
              collectedText.push({
                pageIndex: p - 1,
                str: String(it.str),
                x: Number(tx[4]) || 0,
                y: Number(tx[5]) || 0,
                width: Math.max(1, Number(it.width) || it.str.length * fontSize * 0.5),
                fontSize,
              });
            }
          } finally {
            await cleanupPdfPage(page);
          }
        }

        if (cancelled) return;
        textItemsRef.current = collectedText;
        setDocAudit({
          numPages,
          metadataKeys,
          hasScannedPages: scannedPages.length > 0,
          scannedPages,
          pageDims,
        });
        setLoading(false);
      } catch (err: any) {
        if (cancelled) return;
        const msg = String(err?.message || '').toLowerCase();
        const isPass = err?.name === 'PasswordException' || msg.includes('password') || msg.includes('encrypted');
        setLoadError(
          isPass
            ? {
                code: 'ERR_PASSWORD_REQUIRED',
                message: isEs
                  ? 'Este PDF está cifrado. Ingresa la contraseña abajo para cargar la vista previa de redacción.'
                  : 'This PDF is password-protected. Enter the PDF password below to load the redaction preview.',
              }
            : {
                code: 'ERR_PDF_LOAD_FAILED',
                message: isEs
                  ? 'No se pudo abrir el PDF para previsualización.'
                  : 'Failed to open PDF for redaction preview.',
              }
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, password, disposeSession, isEs]);

  // Render active page onto preview canvas
  useEffect(() => {
    const session = sessionRef.current;
    const canvas = canvasRef.current;
    if (!session || !docAudit || !canvas) return;
    if (currentPageIdx < 0 || currentPageIdx >= docAudit.numPages) return;

    let cancelled = false;
    setRenderingPage(true);

    (async () => {
      let page: any = null;
      try {
        page = await session.pdfDoc.getPage(currentPageIdx + 1);
        const vp1 = page.getViewport({ scale: 1.0 });
        const targetDisplayWidth = 620;
        const scale = Math.max(0.6, Math.min(2.0, targetDisplayWidth / Math.max(1, vp1.width)));
        const viewport = page.getViewport({ scale });
        if (cancelled) return;

        viewportRef.current = viewport;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        setViewportDims({ width: canvas.width, height: canvas.height });

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
        }
      } catch {
        // Ignore transient render interruption
      } finally {
        await cleanupPdfPage(page);
        if (!cancelled) setRenderingPage(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [docAudit, currentPageIdx]);

  const pageRegions = useMemo(
    () => regions.filter((r) => r.pageIndex === currentPageIdx),
    [regions, currentPageIdx]
  );

  // Convert PDF bottom-left box to display CSS coordinates on the rendered overlay
  const pdfBoxToOverlayPx = useCallback(
    (box: PdfRedactionRegion): { left: number; top: number; width: number; height: number } | null => {
      const vp = viewportRef.current;
      const overlay = overlayRef.current;
      if (!vp || !overlay) return null;

      const scaleX = overlay.clientWidth / Math.max(1, viewportDims.width);
      const scaleY = overlay.clientHeight / Math.max(1, viewportDims.height);
      const [vx1, vy1] = vp.convertToViewportPoint(box.x, box.y);
      const [vx2, vy2] = vp.convertToViewportPoint(box.x + box.width, box.y + box.height);

      return {
        left: Math.min(vx1, vx2) * scaleX,
        top: Math.min(vy1, vy2) * scaleY,
        width: Math.max(4, Math.abs(vx2 - vx1) * scaleX),
        height: Math.max(4, Math.abs(vy2 - vy1) * scaleY),
      };
    },
    [viewportDims]
  );

  // Convert overlay element coordinates to PDF bottom-left coordinates
  const overlayPxRectToPdfBox = useCallback(
    (left: number, top: number, width: number, height: number): Omit<PdfRedactionRegion, 'id'> | null => {
      const vp = viewportRef.current;
      const overlay = overlayRef.current;
      if (!vp || !overlay) return null;

      const scaleX = viewportDims.width / Math.max(1, overlay.clientWidth);
      const scaleY = viewportDims.height / Math.max(1, overlay.clientHeight);
      const [px1, py1] = vp.convertToPdfPoint(left * scaleX, top * scaleY);
      const [px2, py2] = vp.convertToPdfPoint((left + width) * scaleX, (top + height) * scaleY);

      const x = Math.min(px1, px2);
      const y = Math.min(py1, py2);
      const w = Math.abs(px2 - px1);
      const h = Math.abs(py2 - py1);
      if (w < 4 || h < 4) return null;

      return {
        pageIndex: currentPageIdx,
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
        width: Math.round(w * 100) / 100,
        height: Math.round(h * 100) / 100,
      };
    },
    [currentPageIdx, viewportDims]
  );

  const getRelativePointer = (e: React.PointerEvent) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.regionAction) return;
    const pt = getRelativePointer(e);
    setSelectedRegionId(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      kind: 'draw',
      startX: pt.x,
      startY: pt.y,
      currentX: pt.x,
      currentY: pt.y,
    });
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const pt = getRelativePointer(e);

    if (dragState.kind === 'draw') {
      setDragState({ ...dragState, currentX: pt.x, currentY: pt.y });
      return;
    }

    const overlay = overlayRef.current;
    const vp = viewportRef.current;
    if (!overlay || !vp) return;

    const dxPx = pt.x - dragState.startMouseX;
    const dyPx = pt.y - dragState.startMouseY;
    const origDisplay = pdfBoxToOverlayPx(dragState.origBox);
    if (!origDisplay) return;

    if (dragState.kind === 'move') {
      const nextLeft = Math.max(0, Math.min(overlay.clientWidth - origDisplay.width, origDisplay.left + dxPx));
      const nextTop = Math.max(0, Math.min(overlay.clientHeight - origDisplay.height, origDisplay.top + dyPx));
      const updated = overlayPxRectToPdfBox(nextLeft, nextTop, origDisplay.width, origDisplay.height);
      if (updated) {
        onRegionsChange(
          regions.map((r) =>
            r.id === dragState.regionId ? { ...updated, id: r.id, matchedText: r.matchedText } : r
          )
        );
      }
    } else if (dragState.kind === 'resize') {
      const nextW = Math.max(12, Math.min(overlay.clientWidth - origDisplay.left, origDisplay.width + dxPx));
      const nextH = Math.max(10, Math.min(overlay.clientHeight - origDisplay.top, origDisplay.height + dyPx));
      const updated = overlayPxRectToPdfBox(origDisplay.left, origDisplay.top, nextW, nextH);
      if (updated) {
        onRegionsChange(
          regions.map((r) =>
            r.id === dragState.regionId ? { ...updated, id: r.id, matchedText: r.matchedText } : r
          )
        );
      }
    }
  };

  const handleOverlayPointerUp = () => {
    if (!dragState) return;
    if (dragState.kind === 'draw') {
      const left = Math.min(dragState.startX, dragState.currentX);
      const top = Math.min(dragState.startY, dragState.currentY);
      const width = Math.abs(dragState.currentX - dragState.startX);
      const height = Math.abs(dragState.currentY - dragState.startY);
      const created = overlayPxRectToPdfBox(left, top, width, height);
      if (created) {
        const newId = `red_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        onRegionsChange([...regions, { ...created, id: newId }]);
        setSelectedRegionId(newId);
      }
    }
    setDragState(null);
  };

  const handleSearchAndMark = () => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchStatus(isEs ? 'Ingresa un texto para buscar.' : 'Enter sensitive text to search.');
      return;
    }
    const items = textItemsRef.current;
    if (items.length === 0) {
      setSearchStatus(
        isEs
          ? 'No se detectó capa de texto seleccionable (PDF escaneado). Dibuja recuadros manualmente en la página.'
          : 'No selectable text layer detected (likely a scanned PDF). Draw redaction boxes manually on the page.'
      );
      return;
    }

    const needle = matchCase ? q : q.toLowerCase();
    const added: PdfRedactionRegion[] = [];
    for (const it of items) {
      const hay = matchCase ? it.str : it.str.toLowerCase();
      let from = 0;
      while (true) {
        const idx = hay.indexOf(needle, from);
        if (idx < 0) break;
        const totalChars = Math.max(1, it.str.length);
        const startFrac = idx / totalChars;
        const spanFrac = q.length / totalChars;
        added.push({
          id: `txt_${it.pageIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          pageIndex: it.pageIndex,
          x: Math.round((it.x + it.width * startFrac - 1) * 100) / 100,
          y: Math.round((it.y - it.fontSize * 0.25) * 100) / 100,
          width: Math.round(Math.max(6, it.width * spanFrac + 2) * 100) / 100,
          height: Math.round(Math.max(8, it.fontSize * 1.2) * 100) / 100,
          matchedText: it.str.slice(idx, idx + q.length),
        });
        from = idx + q.length;
      }
    }

    if (added.length === 0) {
      setSearchStatus(
        isEs ? `No se encontraron coincidencias para "${q}".` : `No occurrences of "${q}" were found.`
      );
      return;
    }

    onRegionsChange([...regions, ...added]);
    setCurrentPageIdx(added[0].pageIndex);
    setSelectedRegionId(added[0].id);
    setSearchStatus(
      isEs
        ? `Se marcaron ${added.length} coincidencia(s) para "${q}".`
        : `Marked ${added.length} match(es) for "${q}". Review regions before applying.`
    );
  };

  if (!file) return null;
  if (loading) {
    return (
      <div className="p-6 rounded-xl border border-border-subtle bg-surface-secondary/50 flex items-center justify-center gap-2.5 text-xs text-text-secondary">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        <span>{isEs ? 'Analizando PDF para redacción segura...' : 'Inspecting PDF for secure redaction...'}</span>
      </div>
    );
  }
  if (loadError) {
    return <PdfErrorDisplay compact errorMessage={loadError} language={language} />;
  }
  if (!docAudit) return null;

  return (
    <div className="space-y-4">
      {/* Metadata & Scanned-PDF Security Audit Banner */}
      <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3.5 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-text-primary">
            <ShieldCheck className="w-4 h-4 text-accent" />
            <span>
              {isEs ? 'Auditoría previa de exposición y contenido' : 'Pre-Redaction Security & Exposure Check'}
            </span>
          </div>
          <span className="font-mono text-[11px] text-text-tertiary">
            {docAudit.numPages} {docAudit.numPages === 1 ? 'page' : 'pages'} · {regions.length} region(s) queued
          </span>
        </div>

        {docAudit.metadataKeys.length > 0 && (
          <div className="flex items-start gap-2 text-text-secondary">
            <FileWarning className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <span>
              {isEs ? 'Metadatos expuestos detectados:' : 'Exposed metadata detected:'}{' '}
              <strong className="text-text-primary">{docAudit.metadataKeys.join(', ')}</strong>
            </span>
          </div>
        )}

        {docAudit.hasScannedPages && (
          <div className="flex items-start gap-2 text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isEs
                ? `Página(s) escaneada(s) sin capa de texto detectada(s) (${docAudit.scannedPages.map((p) => p + 1).join(', ')}). Dibuja recuadros directamente sobre el área sensible; las páginas redactadas se rasterizarán para destruir píxeles.`
                : `Image-only / scanned page(s) detected (${docAudit.scannedPages.map((p) => p + 1).join(', ')}) with no selectable text. Draw visual boxes over sensitive areas; redacted pages will be rasterized to permanently destroy underlying pixels.`}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <label className="flex items-center gap-2 cursor-pointer text-text-secondary">
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => onStripMetadataChange(e.target.checked)}
              className="rounded border-border-main accent-accent"
            />
            <span>
              {isEs
                ? 'Limpiar metadatos, anotaciones y marcadores'
                : 'Scrub metadata, annotations & hidden fields'}
            </span>
          </label>
          <div className="flex items-center gap-2">
            <span className="text-text-tertiary shrink-0">
              {isEs ? 'Método:' : 'Removal mode:'}
            </span>
            <select
              value={redactionMode}
              onChange={(e) => onRedactionModeChange(e.target.value as PdfRedactionMode)}
              className="ui-select py-1 text-xs"
            >
              <option value="auto">
                {isEs ? 'Automático (Rasterizar páginas redactadas — máxima seguridad)' : 'Auto (Sanitize & Flatten Redacted Pages — Safest)'}
              </option>
              <option value="vector-stream">
                {isEs ? 'Vectorial (Eliminar operadores de texto si es compatible)' : 'Vector Stream Excision (Keep unredacted text selectable)'}
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Text Search & Mark Bar */}
      <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchAndMark();
                }
              }}
              placeholder={
                isEs
                  ? 'Buscar texto sensible (ej. SSN, Confidencial)...'
                  : 'Search sensitive text to mark (e.g. SSN, Confidential)...'
              }
              className="ui-input pr-8 text-xs"
            />
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-text-secondary cursor-pointer px-1">
            <input
              type="checkbox"
              checked={matchCase}
              onChange={(e) => setMatchCase(e.target.checked)}
              className="rounded border-border-main accent-accent"
            />
            <span>{isEs ? 'Mayús/Minús' : 'Match case'}</span>
          </label>
          <button
            type="button"
            onClick={handleSearchAndMark}
            className="ui-btn-secondary py-1.5 px-3 text-xs"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{isEs ? 'Marcar coincidencias' : 'Mark Text'}</span>
          </button>
        </div>
        {searchStatus && <p className="text-[11px] text-text-secondary">{searchStatus}</p>}
      </div>

      {/* Interactive Page Preview Canvas + Draggable/Resizable Redaction Regions */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPageIdx === 0}
              onClick={() => setCurrentPageIdx((p) => Math.max(0, p - 1))}
              className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono font-semibold text-text-primary px-2">
              Page {currentPageIdx + 1} / {docAudit.numPages}
            </span>
            <button
              type="button"
              disabled={currentPageIdx >= docAudit.numPages - 1}
              onClick={() => setCurrentPageIdx((p) => Math.min(docAudit.numPages - 1, p + 1))}
              className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {pageRegions.length > 0 && (
              <button
                type="button"
                onClick={() => onRegionsChange(regions.filter((r) => r.pageIndex !== currentPageIdx))}
                className="text-[11px] text-text-secondary hover:text-status-error cursor-pointer"
              >
                {isEs ? 'Limpiar página' : 'Clear page'} ({pageRegions.length})
              </button>
            )}
            {regions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onRegionsChange([]);
                  setSelectedRegionId(null);
                }}
                className="text-[11px] text-text-secondary hover:text-status-error cursor-pointer"
              >
                {isEs ? 'Limpiar todo' : 'Clear all'} ({regions.length})
              </button>
            )}
          </div>
        </div>

        <p className="text-[11px] text-text-tertiary">
          {isEs
            ? 'Arrastra sobre la página para dibujar un área de redacción. Haz clic en un área para moverla, redimensionarla desde la esquina o eliminarla.'
            : 'Click & drag on the page below to draw a redaction box. Click a box to move, drag the bottom-right corner to resize, or delete it.'}
        </p>

        <div className="relative rounded-xl border border-border-main bg-neutral-100 dark:bg-neutral-900 overflow-auto max-h-[540px] flex justify-center p-3">
          <div className="relative inline-block shadow-md select-none">
            <canvas ref={canvasRef} className="block max-w-full h-auto bg-white" />

            {/* Interactive SVG/DOM overlay matching exact canvas size */}
            <div
              ref={overlayRef}
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={handleOverlayPointerUp}
              onPointerCancel={handleOverlayPointerUp}
              className="absolute inset-0 cursor-crosshair touch-none"
            >
              {pageRegions.map((region) => {
                const pos = pdfBoxToOverlayPx(region);
                if (!pos) return null;
                const isSelected = region.id === selectedRegionId;
                return (
                  <div
                    key={region.id}
                    data-region-action="select"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedRegionId(region.id);
                      const pt = getRelativePointer(e);
                      overlayRef.current?.setPointerCapture(e.pointerId);
                      setDragState({
                        kind: 'move',
                        regionId: region.id,
                        startMouseX: pt.x,
                        startMouseY: pt.y,
                        origBox: region,
                      });
                    }}
                    style={{
                      left: `${pos.left}px`,
                      top: `${pos.top}px`,
                      width: `${pos.width}px`,
                      height: `${pos.height}px`,
                    }}
                    className={`absolute group bg-black/75 border-2 transition-colors cursor-move ${
                      isSelected ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-red-500'
                    }`}
                  >
                    <button
                      type="button"
                      data-region-action="delete"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onRegionsChange(regions.filter((r) => r.id !== region.id));
                        if (selectedRegionId === region.id) setSelectedRegionId(null);
                      }}
                      title="Remove redaction region"
                      className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow hover:bg-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>

                    {/* Bottom-right resize handle */}
                    <div
                      data-region-action="resize"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedRegionId(region.id);
                        const pt = getRelativePointer(e);
                        overlayRef.current?.setPointerCapture(e.pointerId);
                        setDragState({
                          kind: 'resize',
                          regionId: region.id,
                          startMouseX: pt.x,
                          startMouseY: pt.y,
                          origBox: region,
                        });
                      }}
                      title="Drag to resize"
                      className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-xs bg-amber-400 border border-black cursor-nwse-resize"
                    />
                  </div>
                );
              })}

              {/* Live rubber-band drawing box */}
              {dragState?.kind === 'draw' && (
                <div
                  style={{
                    left: `${Math.min(dragState.startX, dragState.currentX)}px`,
                    top: `${Math.min(dragState.startY, dragState.currentY)}px`,
                    width: `${Math.abs(dragState.currentX - dragState.startX)}px`,
                    height: `${Math.abs(dragState.currentY - dragState.startY)}px`,
                  }}
                  className="absolute bg-black/50 border-2 border-dashed border-red-500 pointer-events-none"
                />
              )}
            </div>

            {renderingPage && (
              <div className="absolute inset-0 bg-white/60 dark:bg-black/50 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-accent" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Queued Redactions Summary List */}
      {regions.length > 0 && (
        <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
            <span>
              {isEs ? 'Regiones listas para redacción permanente' : 'Queued Redaction Regions'} ({regions.length})
            </span>
          </div>
          <div className="max-h-32 overflow-y-auto divide-y divide-border-subtle text-[11px]">
            {regions.map((r, idx) => (
              <div key={r.id} className="flex items-center justify-between gap-2 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPageIdx(r.pageIndex);
                    setSelectedRegionId(r.id);
                  }}
                  className="flex items-center gap-2 text-left text-text-primary hover:text-accent truncate cursor-pointer"
                >
                  <Eye className="w-3 h-3 shrink-0" />
                  <span className="font-mono">
                    #{idx + 1} · P{r.pageIndex + 1} ({Math.round(r.x)}, {Math.round(r.y)},{' '}
                    {Math.round(r.width)}×{Math.round(r.height)})
                  </span>
                  {r.matchedText && (
                    <span className="text-text-tertiary truncate">"{r.matchedText}"</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onRegionsChange(regions.filter((item) => item.id !== r.id))}
                  className="text-text-tertiary hover:text-status-error p-1 cursor-pointer"
                  aria-label={`Delete region ${idx + 1}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {regions.length === 0 && (
        <div className="flex items-center gap-2 text-[11px] text-text-tertiary px-1">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>
            {isEs
              ? 'Dibuja al menos una región en el documento o busca texto antes de aplicar la redacción.'
              : 'Draw at least one region on a page or mark text matches above before applying redaction.'}
          </span>
        </div>
      )}
    </div>
  );
}
