import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  RotateCcw,
  Upload,
  X
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { CALCULATORS } from '../../data/calculators.ts';
import { type PdfErrorInput } from '../common/PdfErrorAlert.tsx';
import PdfErrorDisplay from '../common/PdfErrorDisplay.tsx';
import PdfPageRangePreviewGrid from '../common/PdfPageRangePreviewGrid.tsx';
import PdfRedactionEditor, { type PdfRedactionRegion } from '../common/PdfRedactionEditor.tsx';
import PdfAccessibilityDashboard from '../common/PdfAccessibilityDashboard.tsx';
import PdfAValidatorDashboard from '../common/PdfAValidatorDashboard.tsx';
import PdfRepairDiagnosticsDashboard from '../common/PdfRepairDiagnosticsDashboard.tsx';
import PdfComparisonDashboard from '../common/PdfComparisonDashboard.tsx';
import PdfSensitiveScannerDashboard from '../common/PdfSensitiveScannerDashboard.tsx';
import PdfThumbnailPreview from '../common/PdfThumbnailPreview.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';
import type { PdfComparisonReportData } from '../../services/pdf/v2/pdfInspectionAnalysisEngine';
import type { PdfSensitiveScanReportData } from '../../services/pdf/v2/pdfSensitiveScannerEngine';
import type { PdfRedactionMode } from '../../services/pdf/v2/pdfRedactionEngine';
import {
  createSafeBlob,
  revokeObjectUrlSafely
} from '../../services/pdf/pdfRuntime.ts';
import * as pdfEngine from '../../services/pdf/pdfCoreEngine';
import {
  formatPageNumbersAsExpression,
  parsePageRangeExpression
} from '../../services/pdf/v2/pdfPageRangeParser';
import {
  clearDocumentSession,
  executePdfWorkspaceFilesV2,
  formatByteSize,
  getWorkspaceToolUiConfigV2,
  resolvePdfWorkspaceToolV2,
  terminateOcrWorkerPoolV2
} from '../../services/pdf/v2/pdfWorkspaceIntegration';
import { consumePendingPdfHandoff } from '../../services/pdf/pdfSessionHandoff.ts';
import { ToolSplitWorkspace } from '../calculator/ToolWorkspacePrimitives.tsx';
import PdfLargeFileBanner from '../pdf/PdfLargeFileBanner.tsx';
import PdfWorkspaceHeader from '../pdf/PdfWorkspaceHeader.tsx';

interface PdfToolsWorkspaceProps {
  initialTool?: string;
}

interface WorkspaceGeneratedDownload {
  fileName: string;
  blobUrl: string;
  sizeText: string;
  mimeType: string;
}

export default function PdfToolsWorkspace({
  initialTool = 'pdf-merge'
}: PdfToolsWorkspaceProps) {
  const [activeToolId, setActiveToolId] = useState<string>(initialTool);
  const [files, setFiles] = useState<File[]>([]);
  const [secondaryFiles, setSecondaryFiles] = useState<File[]>([]);
  const [isDraggingPrimary, setIsDraggingPrimary] = useState(false);
  const [isDraggingSecondary, setIsDraggingSecondary] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [resultOutput, setResultOutput] = useState<{
    fileName: string;
    blobUrl: string;
    sizeText: string;
    summary: string;
    previewText?: string;
    warnings?: string[];
    limitations?: string[];
    additionalOutputs?: WorkspaceGeneratedDownload[];
    previewFile?: File;
    details?: Record<string, any>;
  } | null>(null);
  const [pdfError, setPdfError] = useState<PdfErrorInput | null>(null);

  // Operation-specific parameters (100% preserved)
  const [paramText, setParamText] = useState('');
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [pageRangeText, setPageRangeText] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [ownerPasswordInput, setOwnerPasswordInput] = useState('');
  const [metadataAuthor, setMetadataAuthor] = useState('');
  const [metadataSubject, setMetadataSubject] = useState('');
  const [metadataKeywords, setMetadataKeywords] = useState('');
  const [cropMarginPt, setCropMarginPt] = useState<number>(20);
  // pdf-add-text parameters (DEF-12R-02)
  const [textXInput, setTextXInput] = useState<string>('50');
  const [textYInput, setTextYInput] = useState<string>('700');
  const [textCoordinateOrigin, setTextCoordinateOrigin] = useState<'bottom-left' | 'top-left'>(
    'bottom-left'
  );
  const [textFontSizeInput, setTextFontSizeInput] = useState<string>('14');
  const [textFontFamily, setTextFontFamily] = useState<
    'Helvetica' | 'HelveticaBold' | 'TimesRoman' | 'Courier'
  >('Helvetica');
  const [textColor, setTextColor] = useState<string>('#000000');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [textOpacityInput, setTextOpacityInput] = useState<string>('1');
  const [textRotationInput, setTextRotationInput] = useState<string>('0');
  // pdf-page-resizer parameters (DEF-12R-02)
  const [pageSizePreset, setPageSizePreset] = useState<
    'A4' | 'Letter' | 'Legal' | 'A3' | 'A5' | 'B5' | 'Tabloid' | 'Executive' | 'Custom'
  >('A4');
  const [customPageWidthInput, setCustomPageWidthInput] = useState<string>('612');
  const [customPageHeightInput, setCustomPageHeightInput] = useState<string>('792');
  const [pageSizeUnit, setPageSizeUnit] = useState<'pt' | 'mm' | 'in'>('pt');
  const [pageOrientation, setPageOrientation] = useState<'portrait' | 'landscape' | 'auto'>(
    'portrait'
  );
  const [pageFitMode, setPageFitMode] = useState<'contain-center' | 'stretch' | 'pad-center'>(
    'contain-center'
  );
  const [pagesPerChunk, setPagesPerChunk] = useState<number>(1);
  const [imageFormat, setImageFormat] = useState<'png' | 'jpeg'>('png');
  const [ocrLanguage, setOcrLanguage] = useState<string>('eng');
  const [ocrOutputMode, setOcrOutputMode] = useState<
    'searchable-pdf-and-text' | 'searchable-pdf' | 'text-only'
  >('searchable-pdf-and-text');
  const [ocrSkipExistingText, setOcrSkipExistingText] = useState<boolean>(true);
  const [enableOcrFallback, setEnableOcrFallback] = useState<boolean>(false);
  // pdf-redact parameters
  const [redactionRegions, setRedactionRegions] = useState<PdfRedactionRegion[]>([]);
  const [stripMetadataOnRedact, setStripMetadataOnRedact] = useState<boolean>(true);
  const [redactionMode, setRedactionMode] = useState<PdfRedactionMode>('auto');
  // pdf-overlay parameters
  const [overlayMappingMode, setOverlayMappingMode] = useState<'matching' | 'single' | 'custom'>('matching');
  const [singleOverlayPageIndex, setSingleOverlayPageIndex] = useState<number>(0);
  const [overlayPosition, setOverlayPosition] = useState<'center' | 'top' | 'bottom' | 'left' | 'right' | 'custom'>('center');
  const [overlayCustomXInput, setOverlayCustomXInput] = useState<string>('0');
  const [overlayCustomYInput, setOverlayCustomYInput] = useState<string>('0');
  const [overlayScaleInput, setOverlayScaleInput] = useState<string>('1.0');
  const [overlayOpacityInput, setOverlayOpacityInput] = useState<string>('1.0');
  // pdf-flatten parameters
  const [flattenTextFields, setFlattenTextFields] = useState<boolean>(true);
  const [flattenCheckboxesAndRadios, setFlattenCheckboxesAndRadios] = useState<boolean>(true);
  const [flattenDropdownsAndLists, setFlattenDropdownsAndLists] = useState<boolean>(true);
  const [flattenAnnotations, setFlattenAnnotations] = useState<boolean>(true);
  const [flattenSignatureAppearances, setFlattenSignatureAppearances] = useState<boolean>(true);
  // pdf-bates-numbering parameters
  const [batesPrefix, setBatesPrefix] = useState<string>('CASE-2026-');
  const [batesSuffix, setBatesSuffix] = useState<string>('');
  const [batesStartNumber, setBatesStartNumber] = useState<number>(1);
  const [batesDigitPadding, setBatesDigitPadding] = useState<number>(6);
  const [batesSeparator, setBatesSeparator] = useState<string>('');
  const [batesRestartPerDoc, setBatesRestartPerDoc] = useState<boolean>(false);
  const [batesPosition, setBatesPosition] = useState<
    'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'custom'
  >('bottom-right');
  const [batesFontSize, setBatesFontSize] = useState<number>(10);
  const [batesMarginPt, setBatesMarginPt] = useState<number>(36);
  const [batesPackageZip, setBatesPackageZip] = useState<boolean>(true);
  const [largeFileWarning, setLargeFileWarning] = useState<string | null>(null);

  const activeBlobUrlsRef = useRef<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const secondaryFileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { t, language } = useTranslation();

  const revokeActiveBlobUrls = () => {
    for (const url of activeBlobUrlsRef.current) {
      revokeObjectUrlSafely(url);
    }
    activeBlobUrlsRef.current = [];
  };

  const cancelActiveOperation = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelActiveOperation();
      revokeActiveBlobUrls();
      void terminateOcrWorkerPoolV2();
      void clearDocumentSession();
    };
  }, []);

  useEffect(() => {
    if (initialTool) {
      cancelActiveOperation();
      revokeActiveBlobUrls();
      setActiveToolId(initialTool);
      setFiles([]);
      setSecondaryFiles([]);
      setResultOutput(null);
      setPdfError(null);
      setParamText('');
      setSelectedPages([]);
      setPageRangeText('');
      setPasswordInput('');
      setOwnerPasswordInput('');
      setMetadataAuthor('');
      setMetadataSubject('');
      setMetadataKeywords('');
      setCropMarginPt(20);
      setTextXInput('50');
      setTextYInput('700');
      setTextCoordinateOrigin('bottom-left');
      setTextFontSizeInput('14');
      setTextFontFamily('Helvetica');
      setTextColor('#000000');
      setTextAlign('left');
      setTextOpacityInput('1');
      setTextRotationInput('0');
      setPageSizePreset('A4');
      setCustomPageWidthInput('612');
      setCustomPageHeightInput('792');
      setPageSizeUnit('pt');
      setPageOrientation('portrait');
      setPageFitMode('contain-center');
      setPagesPerChunk(1);
      setImageFormat('png');
      setOcrLanguage('eng');
      setEnableOcrFallback(false);
      setRedactionRegions([]);
      setStripMetadataOnRedact(true);
      setRedactionMode('auto');
      setOverlayMappingMode('matching');
      setSingleOverlayPageIndex(0);
      setOverlayPosition('center');
      setOverlayCustomXInput('0');
      setOverlayCustomYInput('0');
      setOverlayScaleInput('1.0');
      setOverlayOpacityInput('1.0');
      setFlattenTextFields(true);
      setFlattenCheckboxesAndRadios(true);
      setFlattenDropdownsAndLists(true);
      setFlattenAnnotations(true);
      setFlattenSignatureAppearances(true);
      setBatesPrefix('CASE-2026-');
      setBatesSuffix('');
      setBatesStartNumber(1);
      setBatesDigitPadding(6);
      setBatesSeparator('');
      setBatesRestartPerDoc(false);
      setBatesPosition('bottom-right');
      setBatesFontSize(10);
      setBatesMarginPt(36);
      setBatesPackageZip(true);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (secondaryFileInputRef.current) {
        secondaryFileInputRef.current.value = '';
      }
      const handoff = consumePendingPdfHandoff(initialTool);
      if (handoff.length > 0) {
        const cfg = getWorkspaceToolUiConfigV2(initialTool);
        const initialSelection = cfg.allowMultiplePrimaryFiles || cfg.requiresSecondFileDropzone
          ? handoff
          : [handoff[0]];
        setFiles(initialSelection);
        if (initialSelection.some((f) => f.size > 50 * 1024 * 1024)) {
          setLargeFileWarning(
            language === 'es'
              ? 'Aviso de archivo grande: Uno o más archivos seleccionados superan los 50 MB. Los archivos grandes pueden requerir más memoria y tiempo de procesamiento en el navegador.'
              : 'Large File Notice: One or more selected files exceed 50 MB. Large files may require additional browser memory and processing time.'
          );
        } else {
          setLargeFileWarning(null);
        }
      } else {
        setLargeFileWarning(null);
      }
    }
  }, [initialTool]);

  // Keep deduplicated catalog reference for active tool verification
  const pdfTools = useMemo(() => {
    const seenIds = new Set<string>();
    return CALCULATORS.filter((c) => {
      if (c.category !== 'pdf-tools' || seenIds.has(c.id)) {
        return false;
      }
      seenIds.add(c.id);
      return true;
    });
  }, []);

  const currentTool =
    pdfTools.find((item) => item.id === activeToolId) ||
    pdfTools[0] || {
      id: initialTool,
      name: 'PDF Document Tool',
      shortDesc: 'Process PDF documents securely in your browser'
    };

  const uiConfig = useMemo(() => getWorkspaceToolUiConfigV2(activeToolId), [activeToolId]);

  const syncLargeFileWarning = (nextPrimary: File[], nextSecondary: File[]) => {
    const hasLarge = [...nextPrimary, ...nextSecondary].some((f) => f.size > 50 * 1024 * 1024);
    if (hasLarge) {
      setLargeFileWarning(
        language === 'es'
          ? 'Aviso de archivo grande: Uno o más archivos seleccionados superan los 50 MB. Los archivos grandes pueden requerir más memoria y tiempo de procesamiento en el navegador.'
          : 'Large File Notice: One or more selected files exceed 50 MB. Large files may require additional browser memory and processing time.'
      );
    } else {
      setLargeFileWarning(null);
    }
  };

  const applySelectedFiles = (selected: File[], isSecondary = false) => {
    if (selected.length === 0) return;
    revokeActiveBlobUrls();
    let nextPrimary = files;
    let nextSecondary = secondaryFiles;
    if (isSecondary) {
      nextSecondary = [selected[0]];
      setSecondaryFiles(nextSecondary);
    } else if (uiConfig.allowMultiplePrimaryFiles) {
      nextPrimary = [...files, ...selected];
      const nextCount = nextPrimary.length;
      setFiles(nextPrimary);
      setSelectedPages([]);
      if (uiConfig.canonicalId === 'pdf-extractor-merger' && nextCount > 1) {
        setPageRangeText('');
      }
    } else {
      nextPrimary = uiConfig.requiresSecondFileDropzone ? selected : [selected[0]];
      setFiles(nextPrimary);
      setSelectedPages([]);
      if (
        uiConfig.canonicalId === 'pdf-extract-pages' ||
        uiConfig.canonicalId === 'pdf-delete-pages' ||
        uiConfig.canonicalId === 'pdf-rotate-pages' ||
        uiConfig.canonicalId === 'pdf-reorder-pages'
      ) {
        setPageRangeText('');
      }
      if (uiConfig.canonicalId === 'pdf-page-counter') {
        setPasswordInput('');
      }
      if (uiConfig.canonicalId === 'pdf-redact') {
        setRedactionRegions([]);
      }
    }
    syncLargeFileWarning(nextPrimary, nextSecondary);
    setResultOutput(null);
    setPdfError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isSecondary = false) => {
    if (e.target.files && e.target.files.length > 0) {
      applySelectedFiles(Array.from(e.target.files), isSecondary);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>, isSecondary = false) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSecondary) {
      setIsDraggingSecondary(false);
    } else {
      setIsDraggingPrimary(false);
    }
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      applySelectedFiles(dropped, isSecondary);
    }
  };

  const handleRemoveFile = (index: number) => {
    revokeActiveBlobUrls();
    const nextFiles = files.filter((_, idx) => idx !== index);
    setFiles(nextFiles);
    syncLargeFileWarning(nextFiles, secondaryFiles);
    setSelectedPages([]);
    if (
      uiConfig.canonicalId === 'pdf-extract-pages' ||
      uiConfig.canonicalId === 'pdf-delete-pages' ||
      uiConfig.canonicalId === 'pdf-rotate-pages' ||
      uiConfig.canonicalId === 'pdf-reorder-pages' ||
      uiConfig.canonicalId === 'pdf-extractor-merger'
    ) {
      setPageRangeText('');
    }
    if (uiConfig.canonicalId === 'pdf-page-counter') {
      setPasswordInput('');
    }
    setResultOutput(null);
    setPdfError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleMoveFile = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    setFiles((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setResultOutput(null);
    setPdfError(null);
  };

  const handleClearPrimaryFiles = () => {
    revokeActiveBlobUrls();
    setFiles([]);
    syncLargeFileWarning([], secondaryFiles);
    setSelectedPages([]);
    if (
      uiConfig.canonicalId === 'pdf-extract-pages' ||
      uiConfig.canonicalId === 'pdf-delete-pages' ||
      uiConfig.canonicalId === 'pdf-rotate-pages' ||
      uiConfig.canonicalId === 'pdf-reorder-pages' ||
      uiConfig.canonicalId === 'pdf-extractor-merger'
    ) {
      setPageRangeText('');
    }
    if (uiConfig.canonicalId === 'pdf-page-counter') {
      setPasswordInput('');
    }
    setResultOutput(null);
    setPdfError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleTogglePage = (pageIndex: number) => {
    if (
      uiConfig.canonicalId === 'pdf-delete-pages' ||
      uiConfig.canonicalId === 'pdf-rotate-pages'
    ) {
      const next = selectedPages.includes(pageIndex)
        ? selectedPages.filter((p) => p !== pageIndex)
        : [...selectedPages, pageIndex].sort((a, b) => a - b);
      setSelectedPages(next);
      setPageRangeText(formatPageNumbersAsExpression(next.map((idx) => idx + 1)));
      setResultOutput(null);
      setPdfError(null);
      return;
    }

    if (uiConfig.canonicalId === 'pdf-reorder-pages' || uiConfig.canonicalId === 'pdf-extractor-merger') {
      const next = selectedPages.includes(pageIndex)
        ? selectedPages.filter((p) => p !== pageIndex)
        : [...selectedPages, pageIndex];
      setSelectedPages(next);
      setPageRangeText(
        uiConfig.canonicalId === 'pdf-reorder-pages'
          ? next.map((idx) => idx + 1).join(', ')
          : formatPageNumbersAsExpression(next.map((idx) => idx + 1))
      );
      setResultOutput(null);
      setPdfError(null);
      return;
    }

    setSelectedPages((prev) =>
      prev.includes(pageIndex) ? prev.filter((p) => p !== pageIndex) : [...prev, pageIndex]
    );
  };

  const handlePageRangeTextChange = (nextText: string) => {
    setPageRangeText(nextText);
    if (
      uiConfig.canonicalId !== 'pdf-delete-pages' &&
      uiConfig.canonicalId !== 'pdf-rotate-pages' &&
      uiConfig.canonicalId !== 'pdf-reorder-pages' &&
      uiConfig.canonicalId !== 'pdf-extractor-merger'
    ) {
      return;
    }
    setResultOutput(null);
    setPdfError(null);
    const trimmed = nextText.trim();
    if (trimmed.length === 0) {
      setSelectedPages([]);
      return;
    }
    if (uiConfig.canonicalId === 'pdf-reorder-pages') {
      const tokens = trimmed
        .split(/[\s,;]+/)
        .map((t) => Number(t))
        .filter((n) => Number.isInteger(n) && n >= 1);
      setSelectedPages(tokens.map((n) => n - 1));
      return;
    }
    if (!/\b(all|odd|even|end|last)\b/i.test(trimmed)) {
      const parsed = parsePageRangeExpression(trimmed, 100000);
      if (parsed.isValid) {
        setSelectedPages(parsed.pageIndices);
        return;
      }
    }
    setSelectedPages([]);
  };

  const handlePageRangeSelectionChange = (nextIndices: number[], nextRangeText: string) => {
    setSelectedPages(nextIndices);
    setPageRangeText(nextRangeText);
    setResultOutput(null);
    setPdfError(null);
  };

  const handleReset = () => {
    cancelActiveOperation();
    revokeActiveBlobUrls();
    setFiles([]);
    setSecondaryFiles([]);
    setLargeFileWarning(null);
    setResultOutput(null);
    setPdfError(null);
    setParamText('');
    setSelectedPages([]);
    setPageRangeText('');
    setPasswordInput('');
    setOwnerPasswordInput('');
    setMetadataAuthor('');
    setMetadataSubject('');
    setMetadataKeywords('');
    setCropMarginPt(20);
    setTextXInput('50');
    setTextYInput('700');
    setTextCoordinateOrigin('bottom-left');
    setTextFontSizeInput('14');
    setTextFontFamily('Helvetica');
    setTextColor('#000000');
    setTextAlign('left');
    setTextOpacityInput('1');
    setTextRotationInput('0');
    setPageSizePreset('A4');
    setCustomPageWidthInput('612');
    setCustomPageHeightInput('792');
    setPageSizeUnit('pt');
    setPageOrientation('portrait');
    setPageFitMode('contain-center');
    setPagesPerChunk(1);
    setImageFormat('png');
    setOcrLanguage('eng');
    setEnableOcrFallback(false);
    setRedactionRegions([]);
    setStripMetadataOnRedact(true);
    setRedactionMode('auto');
    setOverlayMappingMode('matching');
    setSingleOverlayPageIndex(0);
    setOverlayPosition('center');
    setOverlayCustomXInput('0');
    setOverlayCustomYInput('0');
    setOverlayScaleInput('1.0');
    setOverlayOpacityInput('1.0');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (secondaryFileInputRef.current) {
      secondaryFileInputRef.current.value = '';
    }
  };

  const executePdfOperation = async () => {
    if (processing) return;
    if (files.length === 0) {
      setPdfError({
        code: 'ERR_EMPTY_FILE',
        message:
          language === 'es'
            ? 'Por favor cargue al menos un archivo.'
            : 'Please upload at least one file.',
      });
      return;
    }

    // Input validation for pdf-add-text (DEF-12R-02)
    let parsedTextX = 50;
    let parsedTextY = 700;
    let parsedTextFontSize = 14;
    let parsedTextOpacity = 1;
    let parsedTextRotation = 0;
    if (uiConfig.canonicalId === 'pdf-add-text') {
      parsedTextX = Number(textXInput);
      parsedTextY = Number(textYInput);
      parsedTextFontSize = Number(textFontSizeInput);
      parsedTextOpacity = Number(textOpacityInput);
      parsedTextRotation = Number(textRotationInput);
      if (
        textXInput.trim() === '' ||
        textYInput.trim() === '' ||
        !Number.isFinite(parsedTextX) ||
        !Number.isFinite(parsedTextY)
      ) {
        setPdfError({
          code: 'ERR_INVALID_DIMENSIONS',
          message:
            language === 'es'
              ? 'Las coordenadas X e Y para insertar texto deben ser números finitos válidos.'
              : 'Text insertion coordinates X and Y must be valid finite numbers.',
        });
        return;
      }
      if (
        textFontSizeInput.trim() === '' ||
        !Number.isFinite(parsedTextFontSize) ||
        parsedTextFontSize < 2 ||
        parsedTextFontSize > 300
      ) {
        setPdfError({
          code: 'ERR_INVALID_DIMENSIONS',
          message:
            language === 'es'
              ? 'El tamaño de fuente debe estar entre 2 y 300 puntos.'
              : 'Font size must be a valid number between 2 and 300 points.',
        });
        return;
      }
      if (
        textOpacityInput.trim() === '' ||
        !Number.isFinite(parsedTextOpacity) ||
        parsedTextOpacity <= 0 ||
        parsedTextOpacity > 1
      ) {
        setPdfError({
          code: 'ERR_INVALID_DIMENSIONS',
          message:
            language === 'es'
              ? 'La opacidad del texto debe estar entre 0.05 y 1.0.'
              : 'Text opacity must be a number in the range (0, 1].',
        });
        return;
      }
      if (
        textRotationInput.trim() === '' ||
        !Number.isFinite(parsedTextRotation) ||
        parsedTextRotation < -360 ||
        parsedTextRotation > 360
      ) {
        setPdfError({
          code: 'ERR_INVALID_DIMENSIONS',
          message:
            language === 'es'
              ? 'El ángulo de rotación debe estar entre -360 y 360 grados.'
              : 'Text rotation angle must be between -360 and 360 degrees.',
        });
        return;
      }
    }

    // Input validation for pdf-page-resizer custom dimensions (DEF-12R-02)
    let parsedCustomWidth: number | undefined;
    let parsedCustomHeight: number | undefined;
    if (uiConfig.canonicalId === 'pdf-page-resizer' && pageSizePreset === 'Custom') {
      parsedCustomWidth = Number(customPageWidthInput);
      parsedCustomHeight = Number(customPageHeightInput);
      if (
        customPageWidthInput.trim() === '' ||
        customPageHeightInput.trim() === '' ||
        !Number.isFinite(parsedCustomWidth) ||
        !Number.isFinite(parsedCustomHeight) ||
        parsedCustomWidth <= 0 ||
        parsedCustomHeight <= 0
      ) {
        setPdfError({
          code: 'ERR_INVALID_DIMENSIONS',
          message:
            language === 'es'
              ? 'El ancho y alto personalizados de la página deben ser números positivos mayores que cero.'
              : 'Custom page width and height must be positive numbers greater than zero.',
        });
        return;
      }
    }

    revokeActiveBlobUrls();
    setResultOutput(null);
    setProcessing(true);
    setPdfError(null);
    setProgressText(
      language === 'es'
        ? 'Procesando documento en el navegador...'
        : 'Processing document in browser...'
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      // Explicit legacy V1 path ONLY for non-catalog V1 switch case `pdf-duplicate-pages`
      if (activeToolId === 'pdf-duplicate-pages') {
        const primaryFile = files[0];
        const buf = await primaryFile.arrayBuffer();
        const res = await pdfEngine.duplicatePages(buf, selectedPages);
        const blob = createSafeBlob(res.outputBytes, 'application/pdf');
        const blobUrl = URL.createObjectURL(blob);
        activeBlobUrlsRef.current.push(blobUrl);
        const outName = `${primaryFile.name.replace(/\.[^/.]+$/, '')}_duplicated.pdf`;
        setResultOutput({
          fileName: outName,
          blobUrl,
          sizeText: formatByteSize(blob.size),
          summary: res.summary,
          details: res.details || {}
        });
        return;
      }

      const resolution = resolvePdfWorkspaceToolV2(activeToolId);
      if (!resolution.supported) {
        setPdfError(resolution.error || `Unsupported PDF operation "${activeToolId}".`);
        return;
      }

      const v2Result = await executePdfWorkspaceFilesV2({
        toolId: activeToolId,
        files,
        secondaryFiles,
        workspaceParams: {
          selectedPageIndices: selectedPages,
          pageRangeText,
          paramText,
          textX: uiConfig.canonicalId === 'pdf-add-text' ? parsedTextX : undefined,
          textY: uiConfig.canonicalId === 'pdf-add-text' ? parsedTextY : undefined,
          textCoordinateOrigin:
            uiConfig.canonicalId === 'pdf-add-text' ? textCoordinateOrigin : undefined,
          textFontSize: uiConfig.canonicalId === 'pdf-add-text' ? parsedTextFontSize : undefined,
          textFontFamily: uiConfig.canonicalId === 'pdf-add-text' ? textFontFamily : undefined,
          textColor: uiConfig.canonicalId === 'pdf-add-text' ? textColor : undefined,
          textAlign: uiConfig.canonicalId === 'pdf-add-text' ? textAlign : undefined,
          textOpacity: uiConfig.canonicalId === 'pdf-add-text' ? parsedTextOpacity : undefined,
          textRotationDegrees:
            uiConfig.canonicalId === 'pdf-add-text' ? parsedTextRotation : undefined,
          metadataTitle: paramText || undefined,
          metadataAuthor: metadataAuthor || undefined,
          metadataSubject: metadataSubject || undefined,
          metadataKeywords: metadataKeywords || undefined,
          rotationAngle: uiConfig.showsRotationSelector ? Number(paramText) || 90 : undefined,
          cropMarginPt,
          pageSizePreset,
          customPageWidth:
            uiConfig.canonicalId === 'pdf-page-resizer' && pageSizePreset === 'Custom'
              ? parsedCustomWidth
              : undefined,
          customPageHeight:
            uiConfig.canonicalId === 'pdf-page-resizer' && pageSizePreset === 'Custom'
              ? parsedCustomHeight
              : undefined,
          pageSizeUnit: uiConfig.canonicalId === 'pdf-page-resizer' ? pageSizeUnit : undefined,
          pageOrientation:
            uiConfig.canonicalId === 'pdf-page-resizer' ? pageOrientation : undefined,
          pageFitMode: uiConfig.canonicalId === 'pdf-page-resizer' ? pageFitMode : undefined,
          pagesPerChunk,
          password: passwordInput || undefined,
          userPassword: passwordInput || undefined,
          ownerPassword: ownerPasswordInput || undefined,
          imageFormat,
          ocrLanguage,
          ocrOutputMode: uiConfig.canonicalId === 'pdf-ocr' ? ocrOutputMode : undefined,
          ocrSkipExistingText: uiConfig.canonicalId === 'pdf-ocr' ? ocrSkipExistingText : undefined,
          enableOcrFallback,
          redactionBoxes: uiConfig.showsRedactionEditor ? redactionRegions : undefined,
          redactionMode: uiConfig.showsRedactionEditor ? redactionMode : undefined,
          stripMetadataOnRedact: uiConfig.showsRedactionEditor ? stripMetadataOnRedact : undefined,
          stripAnnotationsOnRedact: uiConfig.showsRedactionEditor ? stripMetadataOnRedact : undefined,
          overlayMappingMode: uiConfig.showsPdfOverlayControls ? overlayMappingMode : undefined,
          singleOverlayPageIndex: uiConfig.showsPdfOverlayControls ? singleOverlayPageIndex : undefined,
          overlayPosition: uiConfig.showsPdfOverlayControls ? overlayPosition : undefined,
          overlayCustomX: uiConfig.showsPdfOverlayControls && overlayPosition === 'custom' ? Number(overlayCustomXInput) || 0 : undefined,
          overlayCustomY: uiConfig.showsPdfOverlayControls && overlayPosition === 'custom' ? Number(overlayCustomYInput) || 0 : undefined,
          overlayScale: uiConfig.showsPdfOverlayControls ? Number(overlayScaleInput) || 1.0 : undefined,
          overlayOpacity: uiConfig.showsPdfOverlayControls ? Number(overlayOpacityInput) || 1.0 : undefined,
          flattenAll: uiConfig.showsPdfFlattenControls
            ? flattenTextFields &&
              flattenCheckboxesAndRadios &&
              flattenDropdownsAndLists &&
              flattenAnnotations &&
              flattenSignatureAppearances
            : undefined,
          flattenTextFields: uiConfig.showsPdfFlattenControls ? flattenTextFields : undefined,
          flattenCheckboxesAndRadios: uiConfig.showsPdfFlattenControls
            ? flattenCheckboxesAndRadios
            : undefined,
          flattenDropdownsAndLists: uiConfig.showsPdfFlattenControls
            ? flattenDropdownsAndLists
            : undefined,
          flattenAnnotations: uiConfig.showsPdfFlattenControls ? flattenAnnotations : undefined,
          flattenSignatureAppearances: uiConfig.showsPdfFlattenControls
            ? flattenSignatureAppearances
            : undefined,
          batesPrefix: uiConfig.showsBatesNumberingControls ? batesPrefix : undefined,
          batesSuffix: uiConfig.showsBatesNumberingControls ? batesSuffix : undefined,
          batesStartNumber: uiConfig.showsBatesNumberingControls ? batesStartNumber : undefined,
          batesDigitPadding: uiConfig.showsBatesNumberingControls ? batesDigitPadding : undefined,
          batesSeparator: uiConfig.showsBatesNumberingControls ? batesSeparator : undefined,
          batesRestartPerDocument: uiConfig.showsBatesNumberingControls ? batesRestartPerDoc : undefined,
          batesPosition: uiConfig.showsBatesNumberingControls ? batesPosition : undefined,
          batesFontSize: uiConfig.showsBatesNumberingControls ? batesFontSize : undefined,
          batesMarginPt: uiConfig.showsBatesNumberingControls ? batesMarginPt : undefined,
          batesPackageZip: uiConfig.showsBatesNumberingControls ? batesPackageZip : undefined,
        },
        signal: controller.signal,
        onProgress: (prog) => {
          if (prog.message) {
            setProgressText(prog.message);
          }
        }
      });

      const isSuccessOrPartialRecovery =
        v2Result.status === 'SUCCESS' || v2Result.status === 'PARTIAL_RECOVERY';
      if (!isSuccessOrPartialRecovery || v2Result.error) {
        setPdfError(
          v2Result.error || {
            code: 'ERR_PROCESSING_FAILURE',
            message: v2Result.summary || 'Failed to process PDF document.',
          }
        );
        return;
      }

      const primaryOut = v2Result.primaryOutput || v2Result.outputs[0];
      if (!primaryOut && !v2Result.outputBytes) {
        setPdfError({
          code: 'ERR_OUTPUT_INTEGRITY',
          message:
            language === 'es'
              ? 'La operación finalizó sin generar bytes de salida.'
              : 'The operation completed without producing output bytes.',
        });
        return;
      }

      const primaryBytes = primaryOut ? primaryOut.bytes : v2Result.outputBytes!;
      const primaryMime = primaryOut ? primaryOut.mimeType : 'application/pdf';
      const primaryName =
        primaryOut?.fileName ||
        `${files[0].name.replace(/\.[^/.]+$/, '')}_processed.pdf`;

      const primaryBlob = createSafeBlob(primaryBytes, primaryMime);
      const primaryBlobUrl = URL.createObjectURL(primaryBlob);
      activeBlobUrlsRef.current.push(primaryBlobUrl);

      const additionalOutputs: WorkspaceGeneratedDownload[] = [];
      for (let outIdx = 0; outIdx < v2Result.outputs.length; outIdx++) {
        const outFile = v2Result.outputs[outIdx];
        if (
          outIdx === 0 &&
          primaryOut &&
          outFile.fileName === primaryOut.fileName &&
          outFile.byteLength === primaryOut.byteLength
        ) {
          continue;
        }
        const extraBlob = createSafeBlob(outFile.bytes, outFile.mimeType);
        const extraUrl = URL.createObjectURL(extraBlob);
        activeBlobUrlsRef.current.push(extraUrl);
        additionalOutputs.push({
          fileName: outFile.fileName,
          blobUrl: extraUrl,
          sizeText: formatByteSize(extraBlob.size),
          mimeType: outFile.mimeType
        });
      }

      const previewFile =
        (uiConfig.showsRedactionEditor ||
          uiConfig.showsRepairDiagnosticsDashboard ||
          uiConfig.showsPdfFlattenControls ||
          uiConfig.canonicalId === 'pdf-ocr') &&
        primaryMime === 'application/pdf'
          ? new File([primaryBlob], primaryName, { type: 'application/pdf' })
          : undefined;

      setResultOutput({
        fileName: primaryName,
        blobUrl: primaryBlobUrl,
        sizeText: formatByteSize(primaryBlob.size),
        summary: v2Result.summary,
        previewText: v2Result.previewText,
        warnings: v2Result.warnings,
        limitations: v2Result.limitations,
        additionalOutputs: additionalOutputs.length > 0 ? additionalOutputs : undefined,
        previewFile,
        details: v2Result.details || (v2Result.inspectionReport?.rawData as Record<string, any>)
      });
    } catch (err: any) {
      setPdfError(
        err || {
          code: 'ERR_PROCESSING_FAILURE',
          message: 'Failed to process PDF file. Ensure the file is a valid PDF document.',
        }
      );
    } finally {
      abortControllerRef.current = null;
      setProcessing(false);
      setProgressText('');
    }
  };

  const canRenderPdfThumbnails =
    files.length > 0 &&
    uiConfig.supportsThumbnailSelection &&
    !(uiConfig.canonicalId === 'pdf-extractor-merger' && files.length > 1) &&
    files[0].name.toLowerCase().endsWith('.pdf');

  const allowsMultiple =
    uiConfig.allowMultiplePrimaryFiles || uiConfig.requiresSecondFileDropzone;

  return (
    <ToolSplitWorkspace
      ratio="7-5"
      inputs={
        <section data-print-dropzone="true" className="ui-panel p-5 sm:p-6 space-y-5">
          <PdfLargeFileBanner
            message={largeFileWarning}
            onDismiss={() => setLargeFileWarning(null)}
          />
          {/* Panel Header */}
          <PdfWorkspaceHeader
            eyebrow={currentTool.name}
            title={language === 'es' ? 'Archivos y opciones de procesamiento' : 'Files & Processing Options'}
            description={
              language === 'es'
                ? 'Tus documentos se procesan localmente en tu navegador y nunca se envían a servidores externos.'
                : 'Runs directly in your browser with blue-chip PDF libraries — files never leave your device.'
            }
            actionButton={
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('btn.reset') || 'Reset'}</span>
              </button>
            }
          />

          {/* Primary Dropzone */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingPrimary(true);
            }}
            onDragLeave={() => setIsDraggingPrimary(false)}
            onDrop={(e) => handleDrop(e, false)}
            className={`block border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
              isDraggingPrimary
                ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-[#2563EB]/70 hover:bg-blue-50/30 dark:hover:bg-blue-950/20'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={uiConfig.acceptAttribute}
              multiple={allowsMultiple}
              onChange={(e) => handleFileChange(e, false)}
              className="hidden"
            />
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white flex items-center justify-center mx-auto mb-2.5 shadow-sm">
              <Upload className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-text-primary">
              {files.length > 0
                ? uiConfig.allowMultiplePrimaryFiles
                  ? language === 'es'
                    ? `${files.length} archivo(s) seleccionado(s) — clic o arrastra para agregar más`
                    : `${files.length} file(s) selected — click or drop to add more files`
                  : language === 'es'
                    ? `${files.length} archivo(s) seleccionado(s) — clic para reemplazar`
                    : `${files.length} file(s) selected — click or drop to replace`
                : uiConfig.canonicalId === 'pdf-images-to-pdf'
                  ? language === 'es'
                    ? 'Haz clic o arrastra imágenes (PNG/JPG)'
                    : 'Click to upload or drag & drop images (PNG/JPG)'
                  : allowsMultiple
                    ? language === 'es'
                      ? 'Haz clic o arrastra uno o más archivos PDF'
                      : 'Click to upload or drag & drop PDF files'
                    : language === 'es'
                      ? 'Haz clic o arrastra tu archivo PDF'
                      : 'Click to upload or drag & drop a PDF file'}
            </div>
            <p className="text-xs text-text-tertiary mt-1">
              {allowsMultiple
                ? language === 'es'
                  ? `Herramienta activa: ${currentTool.name} · Admite varios archivos`
                  : `Active tool: ${currentTool.name} · Multiple files supported`
                : language === 'es'
                  ? `Herramienta activa: ${currentTool.name}`
                  : `Active tool: ${currentTool.name}`}
            </p>
          </label>

          {/* Selected Files List */}
          {files.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-text-secondary">
                <span className="font-semibold">
                  {language === 'es' ? 'Archivos seleccionados' : 'Selected files'} ({files.length})
                </span>
                <div className="flex items-center gap-2.5">
                  {files.length > 1 && (
                    <button
                      type="button"
                      onClick={handleClearPrimaryFiles}
                      className="text-[11px] font-medium text-text-tertiary hover:text-status-error transition-colors cursor-pointer"
                    >
                      {language === 'es' ? 'Limpiar todo' : 'Clear all'}
                    </button>
                  )}
                  <span className="font-mono text-[11px] text-text-tertiary">
                    {formatByteSize(files.reduce((sum, f) => sum + f.size, 0))}
                  </span>
                </div>
              </div>
              <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-secondary/40 overflow-hidden">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${file.size}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-accent shrink-0" />
                      <span className="font-medium text-text-primary truncate">{file.name}</span>
                      <span className="text-[11px] font-mono text-text-tertiary shrink-0">
                        {formatByteSize(file.size)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {uiConfig.allowMultiplePrimaryFiles && files.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveFile(idx, -1)}
                            aria-label={`Move ${file.name} up`}
                            className="p-1 rounded-md text-text-tertiary hover:text-text-primary hover:bg-surface-hover disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === files.length - 1}
                            onClick={() => handleMoveFile(idx, 1)}
                            aria-label={`Move ${file.name} down`}
                            className="p-1 rounded-md text-text-tertiary hover:text-text-primary hover:bg-surface-hover disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        aria-label={`Remove ${file.name}`}
                        className="p-1 rounded-md text-text-tertiary hover:text-status-error hover:bg-surface-hover transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {uiConfig.canonicalId === 'pdf-merge' && files.length === 1 && (
                <p className="text-xs text-text-secondary">
                  {language === 'es'
                    ? 'Agrega al menos 1 archivo PDF más (se requieren 2 o más archivos para combinar).'
                    : 'Add at least 1 more PDF file using the upload area above (2 or more files required to merge).'}
                </p>
              )}
              {uiConfig.canonicalId === 'pdf-extractor-merger' && files.length === 1 && (
                <p className="text-xs text-text-secondary">
                  {language === 'es'
                    ? 'Modo de 1 archivo: selecciona páginas abajo (miniaturas o rango) para extraer, o agrega 1 o más PDF arriba para combinar documentos.'
                    : 'Single-file mode: select pages below (thumbnails or page range) to extract, or add 1 or more PDFs above to merge documents.'}
                </p>
              )}
              {uiConfig.canonicalId === 'pdf-extractor-merger' && files.length > 1 && (
                <p className="text-xs text-text-secondary">
                  {language === 'es'
                    ? `Modo de combinación múltiple: combinando ${files.length} archivos PDF en el orden mostrado. Usa las flechas para reordenarlos.`
                    : `Multi-file merge mode: merging ${files.length} PDF files in listed order. Use the up/down arrows to reorder files before merging.`}
                </p>
              )}
            </div>
          )}

          {/* Second File Dropzone (PDF Comparison) */}
          {uiConfig.requiresSecondFileDropzone && files.length < 2 && (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingSecondary(true);
              }}
              onDragLeave={() => setIsDraggingSecondary(false)}
              onDrop={(e) => handleDrop(e, true)}
              className={`block border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                isDraggingSecondary
                  ? 'border-accent bg-accent-light/70'
                  : 'border-border-main bg-surface-secondary/40 hover:border-accent/70'
              }`}
            >
              <input
                ref={secondaryFileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => handleFileChange(e, true)}
                className="hidden"
              />
              <div className="text-xs font-semibold text-text-primary">
                {secondaryFiles.length > 0
                  ? `Comparison File B: ${secondaryFiles[0].name} (${formatByteSize(secondaryFiles[0].size)})`
                  : language === 'es'
                    ? 'Seleccionar segundo archivo PDF (Documento B) para comparar'
                    : 'Select Second PDF File (Document B) for Comparison'}
              </div>
            </label>
          )}

          {/* Interactive PDF Redaction Editor */}
          {uiConfig.showsRedactionEditor && files.length > 0 && (
            <PdfRedactionEditor
              file={files[0]}
              password={passwordInput || undefined}
              regions={redactionRegions}
              onRegionsChange={(next) => {
                setRedactionRegions(next);
                setResultOutput(null);
                setPdfError(null);
              }}
              stripMetadata={stripMetadataOnRedact}
              onStripMetadataChange={setStripMetadataOnRedact}
              redactionMode={redactionMode}
              onRedactionModeChange={setRedactionMode}
              language={language}
            />
          )}

          {/* Shared PDF Thumbnail Preview / Visual Page Range Preview Grid */}
          {canRenderPdfThumbnails &&
            (uiConfig.canonicalId === 'pdf-extract-pages' ? (
              <PdfPageRangePreviewGrid
                file={files[0]}
                pageRangeText={pageRangeText}
                selectedPageIndices={selectedPages}
                processing={processing}
                onPageSelectionChange={handlePageRangeSelectionChange}
                onExtractSelected={executePdfOperation}
              />
            ) : (
              <PdfThumbnailPreview
                file={files[0]}
                selectedPageIndices={selectedPages}
                onTogglePageSelection={handleTogglePage}
              />
            ))}

          {/* Page Range / Order Input */}
          {uiConfig.showsPageRangeInput &&
            !(uiConfig.canonicalId === 'pdf-extractor-merger' && files.length > 1) && (
            <div className="space-y-1.5">
              <label className="ui-label block">
                {uiConfig.canonicalId.includes('reorder')
                  ? language === 'es'
                    ? 'Nuevo orden de páginas (ej. 3, 1, 2)'
                    : 'New Page Order (e.g. 3, 1, 2)'
                  : language === 'es'
                    ? 'Rango o selección de páginas (ej. 1-3, 5)'
                    : 'Page Range or Selection (e.g. 1-3, 5)'}
              </label>
              <input
                type="text"
                value={pageRangeText}
                onChange={(e) => handlePageRangeTextChange(e.target.value)}
                placeholder={
                  uiConfig.canonicalId.includes('reorder')
                    ? language === 'es'
                      ? 'ej. 3, 1, 2 (o haz clic en las miniaturas arriba)'
                      : 'e.g. 3, 1, 2 (or click page thumbnails above)'
                    : language === 'es'
                      ? 'ej. 1-2, 4 (o haz clic en las miniaturas arriba)'
                      : 'e.g. 1-2, 4 (or click page thumbnails above)'
                }
                className="ui-input"
              />
              {uiConfig.canonicalId === 'pdf-delete-pages' && (
                <p className="text-[11px] text-text-tertiary">
                  {language === 'es'
                    ? 'Las páginas seleccionadas se eliminarán; debe quedar al menos 1 página.'
                    : 'Selected pages will be removed; at least 1 page must remain in the document.'}
                </p>
              )}
              {uiConfig.canonicalId === 'pdf-rotate-pages' && (
                <p className="text-[11px] text-text-tertiary">
                  {language === 'es'
                    ? 'Deja este campo vacío para rotar todas las páginas, o selecciona páginas específicas.'
                    : 'Leave blank to rotate all pages, or select specific pages above / enter ranges.'}
                </p>
              )}
              {uiConfig.canonicalId === 'pdf-extractor-merger' && (
                <p className="text-[11px] text-text-tertiary">
                  {language === 'es'
                    ? 'Haz clic en miniaturas o escribe páginas/rangos (ej. 1-3, all) para extraer de este PDF; o carga un segundo PDF arriba para combinar archivos.'
                    : 'Click thumbnails above or enter pages/ranges (e.g. 1-3, all) to extract from this PDF, or add a second PDF above to merge files.'}
                </p>
              )}
            </div>
          )}

          {/* Split Chunk Size */}
          {uiConfig.showsSplitChunkInput && (
            <div className="space-y-1.5">
              <label className="ui-label block">
                {language === 'es' ? 'Páginas por archivo dividido' : 'Pages Per Split File'}
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={pagesPerChunk}
                onChange={(e) => setPagesPerChunk(Math.max(1, Number(e.target.value) || 1))}
                className="ui-input font-mono tabular-nums"
              />
            </div>
          )}

          {/* Text Parameter */}
          {uiConfig.showsTextInput && (
            <div className="space-y-1.5">
              <label className="ui-label block">{uiConfig.textInputLabel}</label>
              <input
                type="text"
                value={paramText}
                onChange={(e) => setParamText(e.target.value)}
                placeholder={uiConfig.textInputPlaceholder}
                className="ui-input"
              />
            </div>
          )}

          {/* Add Text Position & Styling (DEF-12R-02) */}
          {uiConfig.showsAddTextControls && (
            <div className="p-4 rounded-xl bg-surface-secondary/60 border border-border-subtle space-y-3">
              <div className="text-xs font-semibold text-text-primary">
                {language === 'es' ? 'Posición y Estilo del Texto' : 'Text Position & Styling'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Posición horizontal X (pt)' : 'Horizontal X (pt)'}
                  </label>
                  <input
                    type="number"
                    value={textXInput}
                    onChange={(e) => setTextXInput(e.target.value)}
                    placeholder="50"
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Posición vertical Y (pt)' : 'Vertical Y (pt)'}
                  </label>
                  <input
                    type="number"
                    value={textYInput}
                    onChange={(e) => setTextYInput(e.target.value)}
                    placeholder="700"
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Origen de coordenadas' : 'Coordinate Origin'}
                  </label>
                  <select
                    value={textCoordinateOrigin}
                    onChange={(e) =>
                      setTextCoordinateOrigin(e.target.value as 'bottom-left' | 'top-left')
                    }
                    className="ui-select"
                  >
                    <option value="bottom-left">
                      {language === 'es' ? 'Inferior izquierda (estándar PDF)' : 'Bottom-Left (PDF Standard)'}
                    </option>
                    <option value="top-left">
                      {language === 'es' ? 'Superior izquierda' : 'Top-Left'}
                    </option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Tamaño de fuente (2–300 pt)' : 'Font Size (2–300 pt)'}
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={300}
                    value={textFontSizeInput}
                    onChange={(e) => setTextFontSizeInput(e.target.value)}
                    placeholder="14"
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Familia tipográfica' : 'Font Family'}
                  </label>
                  <select
                    value={textFontFamily}
                    onChange={(e) =>
                      setTextFontFamily(
                        e.target.value as 'Helvetica' | 'HelveticaBold' | 'TimesRoman' | 'Courier'
                      )
                    }
                    className="ui-select"
                  >
                    <option value="Helvetica">Helvetica</option>
                    <option value="HelveticaBold">
                      {language === 'es' ? 'Helvetica Negrita' : 'Helvetica Bold'}
                    </option>
                    <option value="TimesRoman">Times Roman</option>
                    <option value="Courier">
                      {language === 'es' ? 'Courier (Monoespaciada)' : 'Courier (Monospace)'}
                    </option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Alineación' : 'Alignment'}
                  </label>
                  <select
                    value={textAlign}
                    onChange={(e) => setTextAlign(e.target.value as 'left' | 'center' | 'right')}
                    className="ui-select"
                  >
                    <option value="left">{language === 'es' ? 'Izquierda' : 'Left'}</option>
                    <option value="center">{language === 'es' ? 'Centro' : 'Center'}</option>
                    <option value="right">{language === 'es' ? 'Derecha' : 'Right'}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Color del texto (Hex)' : 'Text Color (Hex)'}
                  </label>
                  <input
                    type="text"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    placeholder="#000000"
                    className="ui-input font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Opacidad (0.05–1.0)' : 'Opacity (0.05–1.0)'}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0.05}
                    max={1}
                    value={textOpacityInput}
                    onChange={(e) => setTextOpacityInput(e.target.value)}
                    placeholder="1.0"
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Rotación (-360° a 360°)' : 'Rotation (-360° to 360°)'}
                  </label>
                  <input
                    type="number"
                    min={-360}
                    max={360}
                    value={textRotationInput}
                    onChange={(e) => setTextRotationInput(e.target.value)}
                    placeholder="0"
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Metadata Editor Fields */}
          {uiConfig.showsMetadataFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="ui-label block">New PDF Title</label>
                <input
                  type="text"
                  value={paramText}
                  onChange={(e) => setParamText(e.target.value)}
                  placeholder="Document Title"
                  className="ui-input"
                />
              </div>
              <div className="space-y-1">
                <label className="ui-label block">Author</label>
                <input
                  type="text"
                  value={metadataAuthor}
                  onChange={(e) => setMetadataAuthor(e.target.value)}
                  placeholder="Author Name"
                  className="ui-input"
                />
              </div>
              <div className="space-y-1">
                <label className="ui-label block">Subject</label>
                <input
                  type="text"
                  value={metadataSubject}
                  onChange={(e) => setMetadataSubject(e.target.value)}
                  placeholder="Document Subject"
                  className="ui-input"
                />
              </div>
              <div className="space-y-1">
                <label className="ui-label block">Keywords</label>
                <input
                  type="text"
                  value={metadataKeywords}
                  onChange={(e) => setMetadataKeywords(e.target.value)}
                  placeholder="comma, separated, keywords"
                  className="ui-input"
                />
              </div>
            </div>
          )}

          {/* Rotation Angle */}
          {uiConfig.showsRotationSelector && (
            <div className="space-y-1.5">
              <label className="ui-label block">Rotation Angle (Degrees)</label>
              <select
                value={paramText || '90'}
                onChange={(e) => setParamText(e.target.value)}
                className="ui-select"
              >
                <option value="90">90° Clockwise</option>
                <option value="180">180°</option>
                <option value="270">270° Clockwise (90° Counter-Clockwise)</option>
              </select>
            </div>
          )}

          {/* Crop Margin */}
          {uiConfig.showsCropMarginInput && (
            <div className="space-y-1.5">
              <label className="ui-label block">Crop Margin (Points, 72 pt = 1 inch)</label>
              <input
                type="number"
                min={1}
                max={200}
                value={cropMarginPt}
                onChange={(e) => setCropMarginPt(Math.max(1, Number(e.target.value) || 20))}
                className="ui-input font-mono tabular-nums"
              />
            </div>
          )}

          {/* Page Size Selector (DEF-12R-02) */}
          {uiConfig.showsPageSizeSelector && (
            <div className="p-4 rounded-xl bg-surface-secondary/60 border border-border-subtle space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Tamaño de papel de destino' : 'Target Paper Size'}
                  </label>
                  <select
                    value={pageSizePreset}
                    onChange={(e) =>
                      setPageSizePreset(
                        e.target.value as
                          | 'A4'
                          | 'Letter'
                          | 'Legal'
                          | 'A3'
                          | 'A5'
                          | 'B5'
                          | 'Tabloid'
                          | 'Executive'
                          | 'Custom'
                      )
                    }
                    className="ui-select"
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="Letter">
                      {language === 'es' ? 'Carta EE. UU. (8.5 × 11 in)' : 'US Letter (8.5 × 11 in)'}
                    </option>
                    <option value="Legal">
                      {language === 'es' ? 'Oficio EE. UU. (8.5 × 14 in)' : 'US Legal (8.5 × 14 in)'}
                    </option>
                    <option value="A3">A3 (297 × 420 mm)</option>
                    <option value="A5">A5 (148 × 210 mm)</option>
                    <option value="B5">B5 (176 × 250 mm)</option>
                    <option value="Tabloid">Tabloid / Ledger (11 × 17 in)</option>
                    <option value="Executive">Executive (7.25 × 10.5 in)</option>
                    <option value="Custom">
                      {language === 'es' ? 'Dimensiones personalizadas' : 'Custom Dimensions'}
                    </option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Orientación' : 'Orientation'}
                  </label>
                  <select
                    value={pageOrientation}
                    onChange={(e) =>
                      setPageOrientation(e.target.value as 'portrait' | 'landscape' | 'auto')
                    }
                    className="ui-select"
                  >
                    <option value="portrait">{language === 'es' ? 'Vertical' : 'Portrait'}</option>
                    <option value="landscape">{language === 'es' ? 'Horizontal' : 'Landscape'}</option>
                    <option value="auto">
                      {language === 'es' ? 'Automática (según origen)' : 'Auto (Match Source)'}
                    </option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Modo de escalado' : 'Scaling Mode'}
                  </label>
                  <select
                    value={pageFitMode}
                    onChange={(e) =>
                      setPageFitMode(
                        e.target.value as 'contain-center' | 'stretch' | 'pad-center'
                      )
                    }
                    className="ui-select"
                  >
                    <option value="contain-center">
                      {language === 'es' ? 'Contener y centrar' : 'Contain & Center'}
                    </option>
                    <option value="stretch">
                      {language === 'es' ? 'Estirar para rellenar' : 'Stretch to Fill'}
                    </option>
                    <option value="pad-center">
                      {language === 'es' ? 'Rellenar y centrar (sin escalar)' : 'Pad & Center (No Scale)'}
                    </option>
                  </select>
                </div>
              </div>

              {pageSizePreset === 'Custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="ui-label block">
                      {language === 'es' ? 'Ancho personalizado' : 'Custom Width'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      value={customPageWidthInput}
                      onChange={(e) => setCustomPageWidthInput(e.target.value)}
                      placeholder="612"
                      className="ui-input font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="ui-label block">
                      {language === 'es' ? 'Alto personalizado' : 'Custom Height'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      value={customPageHeightInput}
                      onChange={(e) => setCustomPageHeightInput(e.target.value)}
                      placeholder="792"
                      className="ui-input font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="ui-label block">
                      {language === 'es' ? 'Unidades' : 'Units'}
                    </label>
                    <select
                      value={pageSizeUnit}
                      onChange={(e) => setPageSizeUnit(e.target.value as 'pt' | 'mm' | 'in')}
                      className="ui-select"
                    >
                      <option value="pt">{language === 'es' ? 'Puntos (pt)' : 'Points (pt)'}</option>
                      <option value="mm">{language === 'es' ? 'Milímetros (mm)' : 'Millimeters (mm)'}</option>
                      <option value="in">{language === 'es' ? 'Pulgadas (in)' : 'Inches (in)'}</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Image Output Format */}
          {uiConfig.showsImageFormatSelector && (
            <div className="space-y-1.5">
              <label className="ui-label block">Output Image Format</label>
              <select
                value={imageFormat}
                onChange={(e) => setImageFormat(e.target.value as 'png' | 'jpeg')}
                className="ui-select"
              >
                <option value="png">PNG (Lossless High-Fidelity)</option>
                <option value="jpeg">JPG / JPEG (Compact)</option>
              </select>
            </div>
          )}

          {/* OCR Controls */}
          {uiConfig.showsOcrControls && (
            <div className="p-4 rounded-xl bg-surface-secondary/60 border border-border-subtle space-y-3">
              <div className="text-xs font-semibold text-text-primary">
                {language === 'es' ? 'Configuración de OCR' : 'OCR Recognition Configuration'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="space-y-1">
                  <label className="ui-label block">
                    {language === 'es' ? 'Idioma de reconocimiento OCR' : 'OCR Recognition Language'}
                  </label>
                  <select
                    value={ocrLanguage}
                    onChange={(e) => setOcrLanguage(e.target.value)}
                    className="ui-select"
                  >
                    <option value="eng">English (eng)</option>
                    <option value="spa">Español (spa)</option>
                    <option value="eng+spa">Bilingual English + Español (eng+spa)</option>
                    <option value="fra">Français (fra)</option>
                    <option value="deu">Deutsch (deu)</option>
                    <option value="por">Português (por)</option>
                    <option value="ita">Italiano (ita)</option>
                    <option value="nld">Nederlands (nld)</option>
                    <option value="pol">Polski (pol)</option>
                    <option value="rus">Русский (rus)</option>
                    <option value="jpn">日本語 (jpn)</option>
                    <option value="kor">한국어 (kor)</option>
                    <option value="chi_sim">简体中文 (chi_sim)</option>
                  </select>
                </div>

                {uiConfig.canonicalId === 'pdf-ocr' && (
                  <div className="space-y-1">
                    <label className="ui-label block">
                      {language === 'es' ? 'Formato de salida' : 'Output Mode'}
                    </label>
                    <select
                      value={ocrOutputMode}
                      onChange={(e) =>
                        setOcrOutputMode(
                          e.target.value as
                            | 'searchable-pdf-and-text'
                            | 'searchable-pdf'
                            | 'text-only'
                        )
                      }
                      className="ui-select"
                    >
                      <option value="searchable-pdf-and-text">
                        Searchable PDF + Extracted TXT (.pdf + .txt)
                      </option>
                      <option value="searchable-pdf">Searchable PDF Only (.pdf)</option>
                      <option value="text-only">Extracted Text Transcript Only (.txt)</option>
                    </select>
                  </div>
                )}

                {uiConfig.canonicalId === 'pdf-to-text' && (
                  <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer pt-5">
                    <input
                      type="checkbox"
                      checked={enableOcrFallback}
                      onChange={(e) => setEnableOcrFallback(e.target.checked)}
                      className="rounded border-border-main accent-accent"
                    />
                    <span>Enable OCR Fallback for Scanned Pages</span>
                  </label>
                )}
              </div>

              {uiConfig.canonicalId === 'pdf-ocr' && (
                <label className="flex items-center gap-2 text-xs text-text-primary cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={ocrSkipExistingText}
                    onChange={(e) => setOcrSkipExistingText(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>
                    {language === 'es'
                      ? 'Modo PDF mixto: conservar el texto seleccionable existente y aplicar OCR solo a páginas escaneadas'
                      : 'Mixed PDF mode: preserve existing selectable text and run OCR only on scanned pages'}
                  </span>
                </label>
              )}
            </div>
          )}

          {/* PDF Overlay Configuration Controls */}
          {uiConfig.showsPdfOverlayControls && (
            <div className="p-4 rounded-xl bg-surface-secondary/60 border border-border-subtle space-y-3">
              <div className="text-xs font-semibold text-text-primary">
                {language === 'es' ? 'Opciones de Superposición de PDF' : 'PDF Overlay Options'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="ui-label block">Page Mapping Mode</label>
                  <select
                    value={overlayMappingMode}
                    onChange={(e) => setOverlayMappingMode(e.target.value as 'matching' | 'single' | 'custom')}
                    className="ui-select"
                  >
                    <option value="matching">Matching Page-to-Page (1:1)</option>
                    <option value="single">Single Overlay Page Across All Base Pages</option>
                  </select>
                </div>
                {overlayMappingMode === 'single' && (
                  <div className="space-y-1">
                    <label className="ui-label block">Overlay Page Index (0-based)</label>
                    <input
                      type="number"
                      min={0}
                      value={singleOverlayPageIndex}
                      onChange={(e) => setSingleOverlayPageIndex(Math.max(0, Number(e.target.value) || 0))}
                      className="ui-input font-mono tabular-nums"
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="ui-label block">Position Preset</label>
                  <select
                    value={overlayPosition}
                    onChange={(e) => setOverlayPosition(e.target.value as any)}
                    className="ui-select"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                    <option value="custom">Custom Coordinates (pt)</option>
                  </select>
                </div>
                {overlayPosition === 'custom' && (
                  <>
                    <div className="space-y-1">
                      <label className="ui-label block">Custom X (pt)</label>
                      <input
                        type="number"
                        value={overlayCustomXInput}
                        onChange={(e) => setOverlayCustomXInput(e.target.value)}
                        className="ui-input font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="ui-label block">Custom Y (pt)</label>
                      <input
                        type="number"
                        value={overlayCustomYInput}
                        onChange={(e) => setOverlayCustomYInput(e.target.value)}
                        className="ui-input font-mono tabular-nums"
                      />
                    </div>
                  </>
                )}
                <div className="space-y-1">
                  <label className="ui-label block">Scale Factor (0.05 – 5.0)</label>
                  <input
                    type="number"
                    step="0.05"
                    min={0.05}
                    max={5}
                    value={overlayScaleInput}
                    onChange={(e) => setOverlayScaleInput(e.target.value)}
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">Opacity (0.05 – 1.0)</label>
                  <input
                    type="number"
                    step="0.05"
                    min={0.05}
                    max={1}
                    value={overlayOpacityInput}
                    onChange={(e) => setOverlayOpacityInput(e.target.value)}
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Password Inputs */}
          {uiConfig.showsPasswordInputs === 'protect' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="ui-label block">Document Open Password (Required)</label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password to encrypt PDF..."
                  autoComplete="new-password"
                  className="ui-input"
                />
              </div>
              <div className="space-y-1">
                <label className="ui-label block">Owner Password (Optional)</label>
                <input
                  type="password"
                  value={ownerPasswordInput}
                  onChange={(e) => setOwnerPasswordInput(e.target.value)}
                  placeholder="Optional owner password..."
                  autoComplete="new-password"
                  className="ui-input"
                />
              </div>
            </div>
          )}

          {uiConfig.showsPasswordInputs === 'unlock-or-open' && (
            <div className="space-y-1.5">
              <label className="ui-label block">
                {uiConfig.canonicalId === 'pdf-remove-password'
                  ? 'Current PDF Password (Required to Unlock)'
                  : 'PDF Password (Optional — if encrypted)'}
              </label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={
                  uiConfig.canonicalId === 'pdf-remove-password'
                    ? 'Enter current PDF password...'
                    : 'Leave blank if PDF is not password-protected'
                }
                autoComplete="current-password"
                className="ui-input"
              />
            </div>
          )}

          {/* PDF Flatten Selective Controls */}
          {uiConfig.showsPdfFlattenControls && (
            <div className="p-4 rounded-xl bg-surface-secondary/60 border border-border-subtle space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-text-primary">
                  {t('pdfFlatten.optionsHeading') || 'Elements to Flatten into Page Content'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allSelected =
                      flattenTextFields &&
                      flattenCheckboxesAndRadios &&
                      flattenDropdownsAndLists &&
                      flattenAnnotations &&
                      flattenSignatureAppearances;
                    const next = !allSelected;
                    setFlattenTextFields(next);
                    setFlattenCheckboxesAndRadios(next);
                    setFlattenDropdownsAndLists(next);
                    setFlattenAnnotations(next);
                    setFlattenSignatureAppearances(next);
                  }}
                  className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                >
                  {flattenTextFields &&
                  flattenCheckboxesAndRadios &&
                  flattenDropdownsAndLists &&
                  flattenAnnotations &&
                  flattenSignatureAppearances
                    ? 'Deselect All'
                    : 'Select All'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-text-primary">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flattenTextFields}
                    onChange={(e) => setFlattenTextFields(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>{t('pdfFlatten.textFields') || 'Interactive text fields'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flattenCheckboxesAndRadios}
                    onChange={(e) => setFlattenCheckboxesAndRadios(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>{t('pdfFlatten.checkboxesRadios') || 'Checkboxes & radio buttons'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flattenDropdownsAndLists}
                    onChange={(e) => setFlattenDropdownsAndLists(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>{t('pdfFlatten.dropdownsLists') || 'Dropdown & list fields'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flattenAnnotations}
                    onChange={(e) => setFlattenAnnotations(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>{t('pdfFlatten.annotations') || 'Supported annotations & markups'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={flattenSignatureAppearances}
                    onChange={(e) => setFlattenSignatureAppearances(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>
                    {t('pdfFlatten.signatureAppearances') ||
                      'Digital signature appearances (breaks cryptographic validity)'}
                  </span>
                </label>
              </div>

              {flattenSignatureAppearances && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-text-primary">
                  {t('pdfFlatten.signatureWarning') ||
                    'Flattening digital signature appearances strips cryptographic signature dictionaries—signature validity will NOT be preserved.'}
                </div>
              )}

              <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2.5 text-[11px] text-text-secondary">
                {t('pdfFlatten.securityNotice') ||
                  'Flattening permanently converts form values and annotations into static page graphics. It is NOT secure redaction and does not erase hidden document text or metadata.'}
              </div>
            </div>
          )}

          {/* PDF Bates Numbering Controls */}
          {uiConfig.showsBatesNumberingControls && (
            <div className="p-4 rounded-xl bg-surface-secondary/60 border border-border-subtle space-y-3.5">
              <div className="text-xs font-semibold text-text-primary">
                {t('pdfBates.optionsHeading') || 'Bates Numbering Configuration'}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="ui-label block">{t('pdfBates.prefixLabel') || 'Prefix'}</label>
                  <input
                    type="text"
                    value={batesPrefix}
                    onChange={(e) => setBatesPrefix(e.target.value)}
                    placeholder="CASE-2026-"
                    className="ui-input font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">{t('pdfBates.suffixLabel') || 'Suffix'}</label>
                  <input
                    type="text"
                    value={batesSuffix}
                    onChange={(e) => setBatesSuffix(e.target.value)}
                    placeholder="Optional suffix..."
                    className="ui-input font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {t('pdfBates.startNumberLabel') || 'Starting Number'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={batesStartNumber}
                    onChange={(e) => setBatesStartNumber(Math.max(0, Number(e.target.value) || 1))}
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">
                    {t('pdfBates.digitPaddingLabel') || 'Digit Padding (Zero Padded)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={batesDigitPadding}
                    onChange={(e) => setBatesDigitPadding(Math.max(1, Math.min(12, Number(e.target.value) || 6)))}
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">{t('pdfBates.positionLabel') || 'Position Preset'}</label>
                  <select
                    value={batesPosition}
                    onChange={(e) => setBatesPosition(e.target.value as any)}
                    className="ui-select"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-left">Top Left</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">{t('pdfBates.fontSizeLabel') || 'Font Size (pt)'}</label>
                  <input
                    type="number"
                    min={4}
                    max={48}
                    value={batesFontSize}
                    onChange={(e) => setBatesFontSize(Math.max(4, Number(e.target.value) || 10))}
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="ui-label block">{t('pdfBates.marginLabel') || 'Margin (pt)'}</label>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={batesMarginPt}
                    onChange={(e) => setBatesMarginPt(Math.max(0, Number(e.target.value) || 36))}
                    className="ui-input font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-border-subtle text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-text-primary">
                  <input
                    type="checkbox"
                    checked={batesRestartPerDoc}
                    onChange={(e) => setBatesRestartPerDoc(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>
                    {t('pdfBates.restartPerDocLabel') || 'Restart numbering for each document'}
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-text-primary">
                  <input
                    type="checkbox"
                    checked={batesPackageZip}
                    onChange={(e) => setBatesPackageZip(e.target.checked)}
                    className="rounded border-border-main accent-accent"
                  />
                  <span>
                    {t('pdfBates.packageZipLabel') || 'Package multi-document output as ZIP archive'}
                  </span>
                </label>
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-text-primary">
                {t('pdfBates.signatureWarning') ||
                  'Warning: Bates numbering modifies document content streams and can invalidate cryptographic digital signatures.'}
              </div>
            </div>
          )}

          {/* Primary Action & Cancel */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={processing || files.length === 0}
              onClick={executePdfOperation}
              className="ui-btn-primary flex-1 py-2.5"
            >
              {processing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{progressText || 'Processing...'}</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>
                    {uiConfig.showsRepairDiagnosticsDashboard
                      ? language === 'es'
                        ? 'Analizar y reparar PDF'
                        : 'Analyze & Repair PDF'
                      : uiConfig.showsPdfFlattenControls
                        ? language === 'es'
                          ? 'Aplanar PDF'
                          : t('pdfFlatten.ctaButton') || 'Flatten PDF Document'
                        : uiConfig.showsBatesNumberingControls
                          ? language === 'es'
                            ? 'Aplicar numeración Bates'
                            : t('pdfBates.ctaButton') || 'Apply Bates Numbering'
                          : language === 'es'
                            ? 'Procesar PDF'
                            : 'Process PDF Document'}
                  </span>
                </>
              )}
            </button>

            {processing && (
              <button
                type="button"
                onClick={cancelActiveOperation}
                className="ui-btn-secondary py-2.5 text-status-error border-status-error/30"
              >
                {language === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
            )}
          </div>
        </section>
      }
      results={
        <section
          aria-live="polite"
          className="glovo-print-results-panel ui-panel p-5 sm:p-6 space-y-4 lg:sticky lg:top-28"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border-subtle">
            <h2 className="text-sm font-bold text-text-primary tracking-tight">
              {language === 'es' ? 'Salida y descarga' : 'Output & Download'}
            </h2>
            {resultOutput && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-text-tertiary">
                  {resultOutput.sizeText}
                </span>
                <PrintResultButton scope="result-only" />
              </div>
            )}
          </div>

          {pdfError ? (
            <PdfErrorDisplay
              errorMessage={pdfError}
              language={language}
              title={language === 'es' ? 'No se pudo procesar' : 'Processing error'}
              onDismiss={() => setPdfError(null)}
              onRetry={files.length > 0 ? executePdfOperation : undefined}
              onReset={handleReset}
            />
          ) : processing ? (
            <div className="ui-empty-state space-y-2">
              <RefreshCw className="w-5 h-5 text-accent animate-spin mx-auto" />
              <p className="text-sm font-semibold text-text-primary">
                {progressText || (language === 'es' ? 'Procesando...' : 'Processing document...')}
              </p>
              <p className="text-xs text-text-secondary">
                {language === 'es'
                  ? 'Procesamiento seguro en el navegador.'
                  : 'Running locally in your browser.'}
              </p>
            </div>
          ) : resultOutput ? (
            uiConfig.showsAccessibilityDashboard && resultOutput.details?.accessibilityReport ? (
              <PdfAccessibilityDashboard
                report={resultOutput.details.accessibilityReport}
                primaryDownload={{
                  fileName: resultOutput.fileName,
                  blobUrl: resultOutput.blobUrl,
                  sizeText: resultOutput.sizeText,
                }}
                additionalOutputs={resultOutput.additionalOutputs}
              />
            ) : uiConfig.showsPdfAValidatorDashboard && resultOutput.details?.pdfaReport ? (
              <PdfAValidatorDashboard
                report={resultOutput.details.pdfaReport}
                primaryDownload={{
                  fileName: resultOutput.fileName,
                  blobUrl: resultOutput.blobUrl,
                  sizeText: resultOutput.sizeText,
                }}
                additionalOutputs={resultOutput.additionalOutputs}
              />
            ) : uiConfig.showsComparisonDashboard && resultOutput.details?.pages ? (
              <PdfComparisonDashboard
                report={resultOutput.details as unknown as PdfComparisonReportData}
                primaryDownload={{
                  fileName: resultOutput.fileName,
                  blobUrl: resultOutput.blobUrl,
                  sizeText: resultOutput.sizeText,
                }}
                additionalOutputs={resultOutput.additionalOutputs}
                summary={resultOutput.summary}
                warnings={resultOutput.warnings}
                limitations={resultOutput.limitations}
              />
            ) : uiConfig.showsSensitiveScannerDashboard && resultOutput.details?.findings ? (
              <PdfSensitiveScannerDashboard
                report={resultOutput.details as unknown as PdfSensitiveScanReportData}
                primaryDownload={{
                  fileName: resultOutput.fileName,
                  blobUrl: resultOutput.blobUrl,
                  sizeText: resultOutput.sizeText,
                }}
                additionalOutputs={resultOutput.additionalOutputs}
                summary={resultOutput.summary}
                warnings={resultOutput.warnings}
                limitations={resultOutput.limitations}
              />
            ) : uiConfig.showsRepairDiagnosticsDashboard && resultOutput.details?.repair ? (
              <PdfRepairDiagnosticsDashboard
                diagnostics={resultOutput.details.repair}
                summary={resultOutput.summary}
                warnings={resultOutput.warnings}
                limitations={resultOutput.limitations}
                primaryDownload={{
                  fileName: resultOutput.fileName,
                  blobUrl: resultOutput.blobUrl,
                  sizeText: resultOutput.sizeText,
                }}
                previewFile={resultOutput.previewFile}
              />
            ) : (
            <div className="space-y-4">
              <div className="print-avoid-break glovo-print-primary-card kpi-hover-pulse rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white break-all">
                      {resultOutput.fileName}
                    </h3>
                    <p className="text-xs font-mono tabular-nums text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {language === 'es' ? 'Tamaño:' : 'Size:'} {resultOutput.sizeText}
                    </p>
                  </div>
                </div>

                <a
                  href={resultOutput.blobUrl}
                  download={resultOutput.fileName}
                  className="no-print inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>{language === 'es' ? 'Descargar resultado' : 'Download Result'}</span>
                </a>
              </div>

              <p className="text-xs text-text-secondary leading-relaxed rounded-xl border border-border-subtle bg-surface-secondary/50 p-3.5">
                {resultOutput.summary}
              </p>

              {uiConfig.showsPdfFlattenControls && resultOutput.details?.flatten && (
                <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3.5 space-y-2.5 text-xs">
                  <div className="font-semibold text-text-primary">Flattening Breakdown & Verification</div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Text Fields Flattened</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.flatten.counts.flattenedTextFields}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Checkboxes & Radios</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.flatten.counts.flattenedCheckboxes +
                          resultOutput.details.flatten.counts.flattenedRadioGroups}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Dropdowns & Lists</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.flatten.counts.flattenedDropdowns +
                          resultOutput.details.flatten.counts.flattenedOptionLists}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Annotations & Signatures</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.flatten.counts.flattenedAnnotations +
                          resultOutput.details.flatten.counts.flattenedSignatureAppearances}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] text-text-secondary space-y-1 pt-1">
                    <div>
                      Remaining interactive AcroForm fields:{' '}
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.flatten.reopenVerification.remainingInteractiveFieldsCount}
                      </span>
                      {' · '}Dimensions preserved:{' '}
                      <span className="font-semibold text-text-primary">
                        {resultOutput.details.flatten.reopenVerification.dimensionsPreserved ? 'Yes' : 'Changed'}
                      </span>
                    </div>
                    <div>
                      PDF.js reopen check:{' '}
                      <span className="font-semibold text-text-primary">
                        {resultOutput.details.flatten.reopenVerification.verifiedWithPdfJs ? 'Passed' : 'Failed'}
                      </span>
                      {' · '}Searchable text pages:{' '}
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.flatten.reopenVerification.preservedTextPageCount}/
                        {resultOutput.details.flatten.outputPageCount}
                      </span>
                    </div>
                  </div>
                  {Array.isArray(resultOutput.details.flatten.unsupportedElements) &&
                    resultOutput.details.flatten.unsupportedElements.length > 0 && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-text-primary space-y-1">
                        <div className="font-semibold">Preserved / Unsupported Elements</div>
                        {resultOutput.details.flatten.unsupportedElements.map(
                          (item: { subtype: string; pageNumber?: number; reason: string }, idx: number) => (
                            <p key={idx}>
                              /{item.subtype}
                              {item.pageNumber ? ` (p. ${item.pageNumber})` : ''}: {item.reason}
                            </p>
                          )
                        )}
                      </div>
                    )}
                </div>
              )}

              {uiConfig.showsBatesNumberingControls && resultOutput.details?.bates && (
                <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3.5 space-y-2.5 text-xs">
                  <div className="font-semibold text-text-primary">Bates Numbering Summary & Ranges</div>
                  <div className="text-[11px] text-text-secondary space-y-1">
                    <div>
                      Documents processed:{' '}
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.bates.documentsProcessed}
                      </span>
                      {' · '}Total pages numbered:{' '}
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.bates.totalPagesNumbered}
                      </span>
                    </div>
                  </div>
                  {Array.isArray(resultOutput.details.bates.documentSummaries) &&
                    resultOutput.details.bates.documentSummaries.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {resultOutput.details.bates.documentSummaries.map(
                          (
                            docSum: { fileName: string; pageCount: number; startBatesNumber: string; endBatesNumber: string },
                            idx: number
                          ) => (
                            <div
                              key={idx}
                              className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2 text-[11px] flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-text-primary truncate">{docSum.fileName}</span>
                              <span className="font-mono text-text-secondary shrink-0">
                                {docSum.pageCount} p. · [{docSum.startBatesNumber} → {docSum.endBatesNumber}]
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    )}
                </div>
              )}

              {uiConfig.canonicalId === 'pdf-ocr' && Array.isArray(resultOutput.details?.pages) && (
                <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3.5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-text-primary">
                      {language === 'es'
                        ? 'Resumen de OCR y estado por página'
                        : 'OCR Summary & Page-Level Status'}
                    </div>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-surface-primary border border-border-subtle text-text-secondary">
                      {resultOutput.details.language || ocrLanguage}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Pages Processed</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.pages.length} / {resultOutput.details.totalPagesInDocument || resultOutput.details.pages.length}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Scanned / Native</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.ocrPagesProcessedCount ?? 0} OCR ·{' '}
                        {resultOutput.details.nativeTextPagesPreservedCount ?? 0} Native
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Mean Confidence</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.meanConfidence ?? 0}%
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Words Extracted</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.totalWords ?? 0}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Low-Conf Words</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.totalLowConfidenceWords ?? 0}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2">
                      <span className="text-text-secondary block">Failed Pages</span>
                      <span className="font-mono font-semibold text-text-primary">
                        {resultOutput.details.failedPagesCount ?? 0}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-border-subtle bg-surface-primary/70">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="border-b border-border-subtle text-text-secondary bg-surface-secondary/50">
                          <th className="py-1.5 px-2.5 font-semibold">Page</th>
                          <th className="py-1.5 px-2.5 font-semibold">Source</th>
                          <th className="py-1.5 px-2.5 font-semibold">Words</th>
                          <th className="py-1.5 px-2.5 font-semibold">Low-Conf</th>
                          <th className="py-1.5 px-2.5 font-semibold">Confidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {resultOutput.details.pages.map((pg: any) => (
                          <tr key={pg.pageNumber}>
                            <td className="py-1.5 px-2.5 font-mono font-medium text-text-primary">
                              p. {pg.pageNumber}
                            </td>
                            <td className="py-1.5 px-2.5 text-text-secondary">
                              {pg.extractionSource === 'tesseract-ocr'
                                ? 'Scanned OCR (Raster)'
                                : pg.extractionSource === 'ocr-failed'
                                ? `Failed (${pg.errorReason || 'Error'})`
                                : 'Native Selectable Text'}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-text-primary">
                              {pg.wordCount}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-text-primary">
                              {pg.lowConfidenceWordCount}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono font-semibold text-text-primary">
                              {pg.extractionSource === 'ocr-failed' ? '0%' : `${pg.confidence}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {resultOutput.previewFile && (
                <div className="rounded-xl border border-border-subtle bg-surface-secondary/30 p-3 space-y-2">
                  <div className="text-xs font-semibold text-text-primary">
                    {uiConfig.showsRedactionEditor
                      ? language === 'es'
                        ? 'Vista previa del resultado redactado'
                        : 'Redacted Output Preview'
                      : uiConfig.showsPdfFlattenControls
                        ? language === 'es'
                          ? 'Vista previa del PDF aplanado'
                          : t('pdfFlatten.resultPreview') || 'Flattened PDF Preview'
                        : uiConfig.canonicalId === 'pdf-ocr'
                          ? language === 'es'
                            ? 'Vista previa del PDF buscable'
                            : 'Searchable PDF Output Preview'
                          : language === 'es'
                            ? 'Vista previa del PDF'
                            : 'Output PDF Preview'}
                  </div>
                  <PdfThumbnailPreview file={resultOutput.previewFile} />
                </div>
              )}

              {resultOutput.warnings && resultOutput.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-text-primary space-y-1">
                  {resultOutput.warnings.map((w, idx) => (
                    <p key={idx}>{w}</p>
                  ))}
                </div>
              )}

              {resultOutput.limitations && resultOutput.limitations.length > 0 && (
                <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3 text-[11px] text-text-secondary space-y-1">
                  <div className="font-semibold text-text-primary">
                    {language === 'es' ? 'Alcance y limitaciones' : 'Redaction Scope & Limitations'}
                  </div>
                  {resultOutput.limitations.map((lim, idx) => (
                    <p key={idx}>{lim}</p>
                  ))}
                </div>
              )}

              {resultOutput.additionalOutputs && resultOutput.additionalOutputs.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-text-secondary">
                    {language === 'es'
                      ? `Archivos de salida adicionales (${resultOutput.additionalOutputs.length})`
                      : `Additional Output Files (${resultOutput.additionalOutputs.length})`}
                  </h4>
                  <div className="space-y-1.5">
                    {resultOutput.additionalOutputs.map((extra) => (
                      <div
                        key={extra.fileName}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-result-border bg-result-bg text-xs"
                      >
                        <span className="truncate font-medium text-result-text">
                          {extra.fileName}{' '}
                          <span className="text-result-text-secondary font-mono">({extra.sizeText})</span>
                        </span>
                        <a
                          href={extra.blobUrl}
                          download={extra.fileName}
                          className="no-print text-result-icon font-semibold hover:underline shrink-0"
                        >
                          {language === 'es' ? 'Descargar' : 'Download'}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {resultOutput.previewText && (
                <pre className="p-3.5 rounded-xl border border-border-subtle bg-surface-secondary/60 text-xs font-mono text-text-primary overflow-x-auto max-h-64 whitespace-pre-wrap">
                  {resultOutput.previewText.length > 6000
                    ? `${resultOutput.previewText.slice(0, 6000)}\n... [Preview truncated at 6,000 characters — download the full report above]`
                    : resultOutput.previewText}
                </pre>
              )}
            </div>
            )
          ) : (
            <div className="ui-empty-state space-y-1.5">
              <FileText className="w-6 h-6 text-text-tertiary mx-auto" />
              <p className="text-sm font-semibold text-text-primary">
                {language === 'es' ? 'Listo para procesar' : 'Ready to process'}
              </p>
              <p className="text-xs text-text-secondary max-w-xs mx-auto">
                {language === 'es'
                  ? 'Carga tus archivos a la izquierda, ajusta las opciones y haz clic en Procesar PDF.'
                  : 'Upload your file(s) on the left, adjust any options, and click Process PDF Document.'}
              </p>
            </div>
          )}
        </section>
      }
    />
  );
}
