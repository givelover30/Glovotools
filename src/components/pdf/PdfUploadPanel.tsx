import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  FilePlus2,
  FileText,
  Lock,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { setPendingPdfHandoff } from '../../services/pdf/pdfSessionHandoff.ts';
import { getSuggestedToolsForFiles } from './pdfCategories.ts';
import PdfLargeFileBanner from './PdfLargeFileBanner.tsx';

interface PdfUploadPanelProps {
  onLaunchToolWithFiles: (toolId: string) => void;
  onQuickOpenTool?: (toolId: string) => void;
}

const ACCEPTED_EXTENSIONS =
  '.pdf,.png,.jpg,.jpeg,.webp,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.txt,.html,.htm,.csv,.rtf,.odt,.ods,.odp';

const LARGE_FILE_THRESHOLD_BYTES = 50 * 1024 * 1024;

function formatReadableBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PdfUploadPanel({
  onLaunchToolWithFiles,
  onQuickOpenTool
}: PdfUploadPanelProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [largeFileWarning, setLargeFileWarning] = useState<string | null>(null);

  const suggestedActions = useMemo(
    () => getSuggestedToolsForFiles(selectedFiles),
    [selectedFiles]
  );

  const handleFilesAccepted = (incomingList: FileList | File[]) => {
    const incoming = Array.from(incomingList);
    if (incoming.length === 0) return;

    const emptyFile = incoming.find((f) => f.size === 0);
    if (emptyFile) {
      setUploadError(
        isEs
          ? `El archivo "${emptyFile.name}" está vacío (0 bytes). Selecciona un documento válido.`
          : `The file "${emptyFile.name}" is empty (0 bytes). Please choose a valid file.`
      );
      return;
    }

    setUploadError(null);
    setSelectedFiles(incoming);

    const hasLarge = incoming.some((f) => f.size > LARGE_FILE_THRESHOLD_BYTES);
    if (hasLarge) {
      setLargeFileWarning(
        isEs
          ? 'Aviso de archivo grande: Uno o más archivos superan los 50 MB y pueden requerir más memoria y tiempo de procesamiento en el navegador.'
          : 'Large File Notice: One or more selected files exceed 50 MB and may require additional browser memory and processing time.'
      );
    } else {
      setLargeFileWarning(null);
    }
  };

  const handleLaunchTool = (toolId: string) => {
    if (selectedFiles.length > 0) {
      setPendingPdfHandoff(toolId, selectedFiles);
      onLaunchToolWithFiles(toolId);
    } else if (onQuickOpenTool) {
      onQuickOpenTool(toolId);
    } else {
      onLaunchToolWithFiles(toolId);
    }
  };

  const handleClear = () => {
    setSelectedFiles([]);
    setUploadError(null);
    setLargeFileWarning(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] p-5 sm:p-6 shadow-xs space-y-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            handleFilesAccepted(e.dataTransfer.files);
          }
        }}
        className={`relative block rounded-xl border-2 border-dashed px-5 py-7 sm:py-8 text-center transition-colors cursor-pointer ${
          isDragging
            ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-[#2563EB]/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS}
          onChange={(e) => {
            if (e.target.files?.length) {
              handleFilesAccepted(e.target.files);
            }
          }}
          className="sr-only"
          aria-label={
            isEs
              ? 'Seleccionar archivos PDF o documentos para comenzar'
              : 'Select PDF or document files to get started'
          }
        />

        <div className="mx-auto w-12 h-12 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white flex items-center justify-center shadow-sm mb-3">
          <Upload className="w-5 h-5" aria-hidden="true" />
        </div>

        <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
          {selectedFiles.length > 0
            ? isEs
              ? `${selectedFiles.length} ${selectedFiles.length === 1 ? 'archivo listo' : 'archivos listos'} para procesar`
              : `${selectedFiles.length} ${selectedFiles.length === 1 ? 'file ready' : 'files ready'} to process`
            : isEs
            ? 'Suelta tus archivos PDF o documentos aquí'
            : 'Drop your PDF or document files here'}
        </p>

        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
          {isEs
            ? 'Admite PDF, Word, Excel, PowerPoint, imágenes, HTML, CSV y TXT — elige una herramienta al instante.'
            : 'Supports PDF, Word, Excel, PowerPoint, images, HTML, CSV & TXT — launch any tool immediately.'}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-2xs transition-colors">
          <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {selectedFiles.length > 0
              ? isEs
                ? 'Cambiar archivos'
                : 'Change Files'
              : isEs
              ? 'Seleccionar archivos'
              : 'Select Files'}
          </span>
        </div>
      </label>

      {uploadError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs text-red-800 dark:text-red-200"
        >
          {uploadError}
        </div>
      )}

      <PdfLargeFileBanner
        message={largeFileWarning}
        onDismiss={() => setLargeFileWarning(null)}
      />

      {selectedFiles.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {isEs ? 'Archivos en cola local:' : 'Queued locally:'}
            </span>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isEs ? 'Limpiar' : 'Clear'}</span>
            </button>
          </div>

          <ul className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F17]">
            {selectedFiles.slice(0, 4).map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                    {file.name}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {formatReadableBytes(file.size)}
                </span>
              </li>
            ))}
            {selectedFiles.length > 4 && (
              <li className="px-3.5 py-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                +{selectedFiles.length - 4} {isEs ? 'archivos más' : 'more files'}
              </li>
            )}
          </ul>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>
                {isEs
                  ? 'Abrir con una herramienta PDF recomendada:'
                  : 'Open in a matching PDF tool:'}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedActions.map((action) => (
                <button
                  key={action.toolId}
                  type="button"
                  onClick={() => handleLaunchTool(action.toolId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/35 hover:bg-[#2563EB] hover:text-white hover:border-[#2563EB] text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 transition-colors cursor-pointer"
                >
                  <span>{isEs ? action.labelEs : action.labelEn}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Accurate Browser-Local Privacy Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {isEs
              ? 'Procesamiento 100% local en tu navegador. Tus archivos no se suben a servidores externos.'
              : '100% browser-local processing. Files never leave your device.'}
          </span>
        </div>
        <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium tabular-nums">
          <Check className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>{isEs ? '63 herramientas PDF listas' : '63 PDF tools ready'}</span>
        </div>
      </div>
    </div>
  );
}
