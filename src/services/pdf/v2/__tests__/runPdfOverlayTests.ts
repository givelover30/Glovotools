import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import { overlayPdfV2 } from '../pdfOverlayEngine';
import { loadPdfDocumentV2 } from '../pdfDocumentLoader';

async function generateTestPdf(title: string, pageCount = 2, width = 612, height = 792, rotation = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([width, height]);
    if (rotation !== 0) {
      page.setRotation(degrees(rotation));
    }
    page.drawText(`${title} - Page ${i + 1}`, { x: 50, y: height - 100, size: 16, font, color: rgb(0, 0, 0) });
  }
  return await doc.save();
}

async function runPdfOverlayTests() {
  console.log('=== PDF-06: PDF Overlay Verification Suite ===');
  let passed = 0;
  let failed = 0;

  try {
    // Test 1: Two PDFs with identical page dimensions
    try {
      const baseBytes = await generateTestPdf('Base Doc 1', 2, 612, 792);
      const overlayBytes = await generateTestPdf('Overlay Doc 1', 2, 612, 792);
      const baseCopy = new Uint8Array(baseBytes);

      const res = await overlayPdfV2(
        { fileName: 'base1.pdf', bytes: baseBytes },
        { fileName: 'overlay1.pdf', bytes: overlayBytes },
        { mappingMode: 'matching', position: 'center', opacity: 0.8 }
      );

      if (res.status === 'SUCCESS' && res.primaryFile && res.primaryFile.pageCount === 2) {
        // Verify original base bytes unchanged
        const baseUnchanged = baseBytes.every((b, idx) => b === baseCopy[idx]);
        if (baseUnchanged) {
          console.log('[PASS] TC-01 — Two PDFs with identical page dimensions successfully overlaid.');
          passed++;
        } else {
          console.error('[FAIL] TC-01 — Base PDF bytes were mutated!');
          failed++;
        }
      } else {
        console.error('[FAIL] TC-01 — Failed:', res.summary);
        failed++;
      }
    } catch (err) {
      console.error('[FAIL] TC-01 threw exception:', err);
      failed++;
    }

    // Test 2: PDFs with different page dimensions
    try {
      const baseBytes = await generateTestPdf('Base A4', 2, 595.28, 841.89);
      const overlayBytes = await generateTestPdf('Overlay Letter', 2, 612, 792);

      const res = await overlayPdfV2(
        { fileName: 'base_a4.pdf', bytes: baseBytes },
        { fileName: 'overlay_letter.pdf', bytes: overlayBytes },
        { mappingMode: 'matching', position: 'top', scale: 0.8, opacity: 0.5 }
      );

      if (res.status === 'SUCCESS' && res.primaryFile) {
        console.log('[PASS] TC-02 — PDFs with different page dimensions successfully handled.');
        passed++;
      } else {
        console.error('[FAIL] TC-02 — Failed:', res.summary);
        failed++;
      }
    } catch (err) {
      console.error('[FAIL] TC-02 threw exception:', err);
      failed++;
    }

    // Test 3: Single-page overlay across multiple base pages
    try {
      const baseBytes = await generateTestPdf('Base Multi', 4, 612, 792);
      const overlayBytes = await generateTestPdf('Stamp Single', 1, 612, 792);

      const res = await overlayPdfV2(
        { fileName: 'base_multi.pdf', bytes: baseBytes },
        { fileName: 'stamp.pdf', bytes: overlayBytes },
        { mappingMode: 'single', singleOverlayPageIndex: 0, position: 'bottom', opacity: 0.3 }
      );

      if (res.status === 'SUCCESS' && res.primaryFile && res.primaryFile.pageCount === 4) {
        console.log('[PASS] TC-03 — Single-page overlay successfully stamped across all 4 base pages.');
        passed++;
      } else {
        console.error('[FAIL] TC-03 — Failed:', res.summary);
        failed++;
      }
    } catch (err) {
      console.error('[FAIL] TC-03 threw exception:', err);
      failed++;
    }

    // Test 4: Opacity and positioning controls (custom coordinates)
    try {
      const baseBytes = await generateTestPdf('Base Custom', 1, 612, 792);
      const overlayBytes = await generateTestPdf('Overlay Custom', 1, 612, 792);

      const res = await overlayPdfV2(
        { fileName: 'base_c.pdf', bytes: baseBytes },
        { fileName: 'overlay_c.pdf', bytes: overlayBytes },
        { mappingMode: 'matching', position: 'custom', customX: 100, customY: 200, scale: 0.5, opacity: 0.9 }
      );

      if (res.status === 'SUCCESS' && res.primaryFile) {
        console.log('[PASS] TC-04 — Custom coordinates, scale, and opacity controls applied successfully.');
        passed++;
      } else {
        console.error('[FAIL] TC-04 — Failed:', res.summary);
        failed++;
      }
    } catch (err) {
      console.error('[FAIL] TC-04 threw exception:', err);
      failed++;
    }

    // Test 5: Rotated pages
    try {
      const baseBytes = await generateTestPdf('Base Rotated', 2, 612, 792, 90);
      const overlayBytes = await generateTestPdf('Overlay Rotated', 2, 612, 792, 0);

      const res = await overlayPdfV2(
        { fileName: 'base_rot.pdf', bytes: baseBytes },
        { fileName: 'overlay_rot.pdf', bytes: overlayBytes },
        { mappingMode: 'matching', position: 'center', opacity: 1.0 }
      );

      if (res.status === 'SUCCESS' && res.primaryFile) {
        console.log('[PASS] TC-05 — Rotated base pages handled safely without error.');
        passed++;
      } else {
        console.error('[FAIL] TC-05 — Failed:', res.summary);
        failed++;
      }
    } catch (err) {
      console.error('[FAIL] TC-05 threw exception:', err);
      failed++;
    }

    // Test 6: Reopen resulting PDF and verify persistence
    try {
      const baseBytes = await generateTestPdf('Base Reopen', 1, 612, 792);
      const overlayBytes = await generateTestPdf('Overlay Reopen', 1, 612, 792);

      const res = await overlayPdfV2(
        { fileName: 'base_rop.pdf', bytes: baseBytes },
        { fileName: 'overlay_rop.pdf', bytes: overlayBytes },
        { mappingMode: 'matching', position: 'center' }
      );

      if (res.status === 'SUCCESS' && res.primaryFile) {
        const reloadRes = await loadPdfDocumentV2({ fileName: 'res.pdf', bytes: res.primaryFile.bytes });
        if (reloadRes.success && reloadRes.document && reloadRes.document.getPageCount() === 1) {
          console.log('[PASS] TC-06 — Resulting PDF successfully reopened and verified.');
          passed++;
        } else {
          console.error('[FAIL] TC-06 — Reopened PDF validation failed.');
          failed++;
        }
        await reloadRes.dispose();
      } else {
        console.error('[FAIL] TC-06 — Failed:', res.summary);
        failed++;
      }
    } catch (err) {
      console.error('[FAIL] TC-06 threw exception:', err);
      failed++;
    }

    console.log(`=== SUMMARY === Passed: ${passed} | Failed: ${failed}`);
    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test suite crashed:', err);
    process.exit(1);
  }
}

runPdfOverlayTests();
