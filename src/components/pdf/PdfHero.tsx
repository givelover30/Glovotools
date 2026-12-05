import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import type { CalculatorId } from '../../types.ts';
import PdfSearch from './PdfSearch.tsx';
import PdfUploadPanel from './PdfUploadPanel.tsx';

interface PdfHeroProps {
  totalPdfTools: number;
  onSelectTool: (toolId: CalculatorId) => void;
}

export default function PdfHero({ totalPdfTools, onSelectTool }: PdfHeroProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  return (
    <section
      id="pdf-hero-search"
      className="border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-slate-50 via-white to-white dark:from-[#0E1420] dark:via-[#0B0E11] dark:to-[#0B0E11] py-10 sm:py-12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Editorial SaaS Copy + Search */}
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isEs
                ? `Suite PDF privada en el navegador · ${totalPdfTools} herramientas`
                : `Browser-local PDF Suite · ${totalPdfTools} verified tools`}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] text-balance">
            {isEs ? 'Todas tus herramientas PDF en un solo lugar' : 'All Your PDF Tools in One Place'}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            {isEs
              ? 'Organiza, edita, comprime, convierte, firma y protege tus documentos PDF con herramientas potentes directamente en tu navegador.'
              : 'Organize, edit, compress, convert, sign and secure your PDF documents with powerful tools right in your browser.'}
          </p>

          <div className="pt-1">
            <PdfSearch onSelectTool={onSelectTool} />
          </div>

          <dl className="grid grid-cols-3 gap-4 pt-2 border-t border-slate-200/80 dark:border-slate-800 max-w-md">
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEs ? 'Herramientas' : 'PDF Tools'}
              </dt>
              <dd className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {totalPdfTools}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEs ? 'Categorías' : 'Categories'}
              </dt>
              <dd className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                10
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEs ? 'Privacidad' : 'Processing'}
              </dt>
              <dd className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {isEs ? '100% Local' : '100% Local'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Right: Prominent Drag-and-Drop PDF Upload Panel */}
        <div className="lg:col-span-6">
          <PdfUploadPanel
            onLaunchToolWithFiles={(toolId) => onSelectTool(toolId)}
            onQuickOpenTool={(toolId) => onSelectTool(toolId)}
          />
        </div>
      </div>
    </section>
  );
}
