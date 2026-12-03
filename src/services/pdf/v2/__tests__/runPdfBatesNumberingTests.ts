import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import { batesNumberingPdfV2, type PdfBatesNumberingDetails } from '../pdfBatesNumberingEngine';
import { openManagedPdfDocument } from '../../pdfRuntime';
import { resolvePdfWorkspaceToolV2, executePdfWorkspaceOperationV2 } from '../pdfWorkspaceIntegration';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

async function createTestPdf(title: string, pageCount = 2, width = 612, height = 792, rotation = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([width, height]);
    if (rotation !== 0) {
      page.setRotation(degrees(rotation));
    }
    page.drawText(`${title} - Page ${i + 1}`, { x: 50, y: height - 100, size: 14, font, color: rgb(0, 0, 0) });
  }
  return await doc.save();
}

async function runPdfBatesNumberingTests(): Promise<void> {
  console.log('=== PDF-09: Bates Numbering Focused Verification Suite ===');
  let passed = 0;
  let failed = 0;

  const runCase = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
      console.log(`[PASS] ${label}`);
      passed++;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[FAIL] ${label}: ${msg}`);
      failed++;
    }
  };

  // TC-01: Single PDF with sequential numbering
  await runCase('TC-01 — Single PDF with sequential numbering', async () => {
    const bytes = await createTestPdf('Single Doc', 3);
    const res = await batesNumberingPdfV2(
      { fileName: 'single.pdf', bytes },
      { prefix: 'DOC-', startNumber: 1, digitPadding: 4 }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), `Expected SUCCESS, got ${res.status}`);
    const details = res.details?.bates as PdfBatesNumberingDetails;
    assert(details.totalPagesNumbered === 3, `Expected 3 pages numbered, got ${details.totalPagesNumbered}`);
    assert(details.documentSummaries[0].startBatesNumber === 'DOC-0001', `Expected DOC-0001, got ${details.documentSummaries[0].startBatesNumber}`);
    assert(details.documentSummaries[0].endBatesNumber === 'DOC-0003', `Expected DOC-0003, got ${details.documentSummaries[0].endBatesNumber}`);
  });

  // TC-02: Custom prefix, suffix, and zero padding
  await runCase('TC-02 — Custom prefix, suffix, and zero padding', async () => {
    const bytes = await createTestPdf('Custom Doc', 2);
    const res = await batesNumberingPdfV2(
      { fileName: 'custom.pdf', bytes },
      { prefix: 'EXHIBIT-', suffix: '-V2', startNumber: 12, digitPadding: 6 }
    );
    assert(res.status === 'SUCCESS', `Expected SUCCESS, got ${res.status}`);
    const session = await openManagedPdfDocument(res.outputBytes!);
    try {
      const page = await session.pdfDoc.getPage(1);
      const tc = await page.getTextContent();
      const text = (tc.items as Array<{ str?: string }>).map((i) => i.str || '').join(' ');
      assert(text.includes('EXHIBIT-000012-V2'), `Expected Bates string EXHIBIT-000012-V2 in page text, got: ${text}`);
    } finally {
      await session.dispose();
    }
  });

  // TC-03: Starting number other than 1
  await runCase('TC-03 — Starting number other than 1', async () => {
    const bytes = await createTestPdf('Start Num', 2);
    const res = await batesNumberingPdfV2(
      { fileName: 'start.pdf', bytes },
      { prefix: 'CASE-', startNumber: 500, digitPadding: 5 }
    );
    assert(res.status === 'SUCCESS', 'Failed start number test');
    const details = res.details?.bates as PdfBatesNumberingDetails;
    assert(details.documentSummaries[0].startBatesNumber === 'CASE-00500', `Got ${details.documentSummaries[0].startBatesNumber}`);
    assert(details.documentSummaries[0].endBatesNumber === 'CASE-00501', `Got ${details.documentSummaries[0].endBatesNumber}`);
  });

  // TC-04: Selected page ranges
  await runCase('TC-04 — Selected page ranges', async () => {
    const bytes = await createTestPdf('Range Doc', 4);
    const res = await batesNumberingPdfV2(
      { fileName: 'range.pdf', bytes },
      { prefix: 'RN-', startNumber: 1, digitPadding: 3, selection: '2-3' }
    );
    assert(res.status === 'SUCCESS', 'Failed range selection');
    const details = res.details?.bates as PdfBatesNumberingDetails;
    assert(details.totalPagesNumbered === 2, `Expected 2 numbered pages, got ${details.totalPagesNumbered}`);
  });

  // TC-05: Multiple PDFs with continuous numbering
  await runCase('TC-05 — Multiple PDFs with continuous numbering', async () => {
    const fileA = await createTestPdf('Doc A', 2);
    const fileB = await createTestPdf('Doc B', 2);
    const res = await batesNumberingPdfV2(
      [
        { fileName: 'a.pdf', bytes: fileA },
        { fileName: 'b.pdf', bytes: fileB },
      ],
      { prefix: 'CONT-', startNumber: 1, digitPadding: 4, restartPerDocument: false, packageZipWhenMultiple: true }
    );
    assert(res.status === 'SUCCESS' && res.primaryFile?.mimeType === 'application/zip', 'Expected ZIP package for multi-doc');
    const details = res.details?.bates as PdfBatesNumberingDetails;
    assert(details.documentsProcessed === 2, 'Expected 2 documents processed');
    assert(details.totalPagesNumbered === 4, 'Expected 4 total pages numbered');
    assert(details.documentSummaries[0].startBatesNumber === 'CONT-0001', 'Expected CONT-0001');
    assert(details.documentSummaries[0].endBatesNumber === 'CONT-0002', 'Expected CONT-0002');
    assert(details.documentSummaries[1].startBatesNumber === 'CONT-0003', 'Expected CONT-0003');
    assert(details.documentSummaries[1].endBatesNumber === 'CONT-0004', 'Expected CONT-0004');
  });

  // TC-06: Multiple PDFs with numbering restarted per document
  await runCase('TC-06 — Multiple PDFs with numbering restarted per document', async () => {
    const fileA = await createTestPdf('Doc A', 2);
    const fileB = await createTestPdf('Doc B', 2);
    const res = await batesNumberingPdfV2(
      [
        { fileName: 'a.pdf', bytes: fileA },
        { fileName: 'b.pdf', bytes: fileB },
      ],
      { prefix: 'REST-', startNumber: 1, digitPadding: 4, restartPerDocument: true }
    );
    assert(res.status === 'SUCCESS', 'Failed restart per doc');
    const details = res.details?.bates as PdfBatesNumberingDetails;
    assert(details.documentSummaries[0].startBatesNumber === 'REST-0001', 'Expected REST-0001');
    assert(details.documentSummaries[0].endBatesNumber === 'REST-0002', 'Expected REST-0002');
    assert(details.documentSummaries[1].startBatesNumber === 'REST-0001', 'Expected REST-0001');
    assert(details.documentSummaries[1].endBatesNumber === 'REST-0002', 'Expected REST-0002');
  });

  // TC-07: Different page dimensions and rotated pages
  await runCase('TC-07 — Different page dimensions and rotated pages', async () => {
    const bytesA = await createTestPdf('Portrait A4', 1, 595.28, 841.89, 0);
    const bytesB = await createTestPdf('Landscape Letter', 1, 792, 612, 90);
    const res = await batesNumberingPdfV2(
      [
        { fileName: 'portrait.pdf', bytes: bytesA },
        { fileName: 'rotated.pdf', bytes: bytesB },
      ],
      { prefix: 'MIX-', startNumber: 10, digitPadding: 4, packageZipWhenMultiple: false }
    );
    assert(res.status === 'SUCCESS', 'Failed rotated/different dimensions');
    assert(res.outputFiles.length === 2, 'Expected 2 output files when ZIP packaging is disabled');
  });

  // TC-08: Export and reopen verification
  await runCase('TC-08 — Export and reopen verification via PDF.js', async () => {
    const bytes = await createTestPdf('Reopen Test', 2);
    const res = await batesNumberingPdfV2(
      { fileName: 'reopen.pdf', bytes },
      { prefix: 'REV-', startNumber: 1, digitPadding: 4 }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), 'Expected SUCCESS for reopen test');
    const session = await openManagedPdfDocument(res.outputBytes!);
    try {
      assert(session.pdfDoc.numPages === 2, 'Expected 2 pages in reopened PDF');
      const page = await session.pdfDoc.getPage(1);
      const textContent = await page.getTextContent();
      const txt = (textContent.items as Array<{ str?: string }>).map((i) => i.str || '').join(' ');
      assert(txt.includes('REV-0001'), 'Expected REV-0001 in first page text');
    } finally {
      await session.dispose();
    }
  });

  // TC-09: Original uploaded bytes remain unchanged & workspace routing
  await runCase('TC-09 — Original bytes unchanged and workspace integration', async () => {
    const resolved = resolvePdfWorkspaceToolV2('pdf-bates-numbering');
    assert(resolved.supported && resolved.canonicalId === 'pdf-bates-numbering', 'Registry resolution failed');

    const bytes = await createTestPdf('Immortal', 2);
    const snapshot = new Uint8Array(bytes);

    const wsRes = await executePdfWorkspaceOperationV2({
      toolId: 'pdf-bates-numbering',
      inputs: [{ fileName: 'immortal.pdf', bytes }],
      options: { prefix: 'IMM-', startNumber: 1, digitPadding: 4 },
    });

    assert(wsRes.status === 'SUCCESS' && Boolean(wsRes.primaryOutput), `Workspace execution failed: ${wsRes.summary}`);
    assert(
      bytes.length === snapshot.length && bytes.every((b, idx) => b === snapshot[idx]),
      'Original input bytes were modified!'
    );
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

void runPdfBatesNumberingTests();
