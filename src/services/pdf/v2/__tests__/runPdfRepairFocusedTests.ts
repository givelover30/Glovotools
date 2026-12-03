import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { openManagedPdfDocument } from '../../pdfRuntime';
import { executePdfWorkspaceOperationV2, repairPdfDocumentV2 } from '../index';
import {
  createPasswordProtectedPdfFixture,
  createValidMultiPagePdfFixture,
} from './pdfTestFixtures';

interface FocusedTestResult {
  testId: string;
  scenario: string;
  status: 'PASSED' | 'FAILED';
  evidence: string;
}

function shaLikeChecksum(bytes: Uint8Array): string {
  let h = 2166136261;
  for (let i = 0; i < bytes.byteLength; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `${bytes.byteLength}:${h.toString(16).padStart(8, '0')}`;
}

async function reopenAndInspectPdfJs(
  bytes: Uint8Array,
  password?: string
): Promise<{
  numPages: number;
  pages: Array<{ pageNumber: number; widthPt: number; heightPt: number; text: string; ops: number }>;
}> {
  const session = await openManagedPdfDocument(bytes, password ? { password } : {});
  try {
    const numPages = Number(session.pdfDoc.numPages || 0);
    const pages: Array<{ pageNumber: number; widthPt: number; heightPt: number; text: string; ops: number }> = [];
    for (let p = 1; p <= numPages; p++) {
      const page = await session.pdfDoc.getPage(p);
      try {
        const vp = page.getViewport({ scale: 1.0 });
        const tc = await page.getTextContent();
        const text = (tc?.items || [])
          .map((it: any) => String(it?.str || ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        const opList = await page.getOperatorList();
        pages.push({
          pageNumber: p,
          widthPt: Math.round(vp.width * 100) / 100,
          heightPt: Math.round(vp.height * 100) / 100,
          text,
          ops: Array.isArray(opList?.fnArray) ? opList.fnArray.length : 0,
        });
      } finally {
        if (page && typeof page.cleanup === 'function') {
          await page.cleanup();
        }
      }
    }
    return { numPages, pages };
  } finally {
    await session.dispose();
  }
}

function buildRawThreePagePdf(opts?: {
  prependGarbage?: number;
  corruptXrefOffsets?: boolean;
  corruptPageTreeAndTrailer?: boolean;
  stripEof?: boolean;
  truncateAfterPageTwoMidPageThree?: boolean;
}): Uint8Array {
  const streams = [
    'BT /F1 15 Tf 60 720 Td (REPAIR_TEST_PAGE_ONE_ALPHA) Tj ET',
    'BT /F1 15 Tf 60 540 Td (REPAIR_TEST_PAGE_TWO_BETA) Tj ET',
    'BT /F1 15 Tf 60 680 Td (REPAIR_TEST_PAGE_THREE_GAMMA) Tj ET',
  ];

  const objects: Array<{ num: number; body: string }> = [
    { num: 1, body: '<< /Type /Catalog /Pages 2 0 R >>' },
    {
      num: 2,
      body: opts?.corruptPageTreeAndTrailer
        ? '<< /Type /Pages /Kids [ 901 0 R 902 0 R 903 0 R ] /Count 3 >>'
        : '<< /Type /Pages /Kids [ 3 0 R 5 0 R 7 0 R ] /Count 3 >>',
    },
    {
      num: 3,
      body: '<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 612 792 ] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R >>',
    },
    { num: 4, body: `<< /Length ${streams[0].length} >>\nstream\n${streams[0]}\nendstream` },
    {
      num: 5,
      body: '<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 792 612 ] /Resources << /Font << /F1 9 0 R >> >> /Contents 6 0 R >>',
    },
    { num: 6, body: `<< /Length ${streams[1].length} >>\nstream\n${streams[1]}\nendstream` },
    {
      num: 7,
      body: '<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 595 842 ] /Resources << /Font << /F1 9 0 R >> >> /Contents 8 0 R >>',
    },
    { num: 8, body: `<< /Length ${streams[2].length} >>\nstream\n${streams[2]}\nendstream` },
    { num: 9, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>' },
  ];

  // Order font before pages when testing truncation so pages 1 & 2 stay intact with font 9 0 obj
  const ordered = opts?.truncateAfterPageTwoMidPageThree
    ? [objects[0], objects[1], objects[8], objects[2], objects[3], objects[4], objects[5], objects[6], objects[7]]
    : objects;

  let pdf = '%PDF-1.7\n';
  const offsets = new Map<number, number>();
  for (const o of ordered) {
    offsets.set(o.num, pdf.length);
    pdf += `${o.num} 0 obj\n${o.body}\nendobj\n`;
  }

  if (opts?.truncateAfterPageTwoMidPageThree) {
    // Cut off right inside Page 3 (`7 0 obj`) after `6 0 obj` ended, simulating incomplete file transfer / truncation
    const p3Start = offsets.get(7)!;
    const truncatedStr = pdf.slice(0, p3Start + 38); // incomplete dictionary, no endobj, no xref/trailer/EOF
    return new TextEncoder().encode(truncatedStr);
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    const off = offsets.get(i) ?? 0;
    const repOff = opts?.corruptXrefOffsets ? off + 44444 : off;
    pdf += `${String(repOff).padStart(10, '0')} 00000 n \n`;
  }

  if (opts?.corruptPageTreeAndTrailer) {
    pdf += `trailer\n<< /Size 99 /Root 777 0 R >>\nstartxref\n8888888\n`;
  } else {
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${
      opts?.corruptXrefOffsets ? xrefOffset + 12345 : xrefOffset
    }\n`;
  }

  if (!opts?.stripEof) {
    pdf += '%%EOF\n';
  }

  const raw = new TextEncoder().encode(pdf);
  if (opts?.prependGarbage && opts.prependGarbage > 0) {
    const out = new Uint8Array(opts.prependGarbage + raw.byteLength);
    out.fill(0x58, 0, opts.prependGarbage);
    out.set(raw, opts.prependGarbage);
    return out;
  }
  return raw;
}

export async function runPdfRepairFocusedTests(): Promise<FocusedTestResult[]> {
  const results: FocusedTestResult[] = [];

  // 1. Valid PDF
  {
    const valid = await createValidMultiPagePdfFixture({
      pageTexts: ['VALID_PDF_PAGE_1_CONTENT', 'VALID_PDF_PAGE_2_CONTENT'],
    });
    const before = shaLikeChecksum(valid);
    const res = await executePdfWorkspaceOperationV2({
      toolId: 'pdf-repair',
      inputs: [{ fileName: 'valid_input.pdf', bytes: valid }],
    });
    const after = shaLikeChecksum(valid);
    const diag = (res.details as any)?.repair;
    const reopened = await reopenAndInspectPdfJs(res.outputBytes!);

    const ok =
      res.status === 'SUCCESS' &&
      before === after &&
      diag?.recoveryClassification === 'HEALTHY_REINDEXED' &&
      diag?.reopenedVerified === true &&
      diag?.verifiedExtractableTextChars > 20 &&
      reopened.numPages === 2 &&
      reopened.pages[0].text.includes('VALID_PDF_PAGE_1_CONTENT') &&
      reopened.pages[1].text.includes('VALID_PDF_PAGE_2_CONTENT');

    results.push({
      testId: 'REPAIR-FOCUSED-01',
      scenario: 'Valid PDF',
      status: ok ? 'PASSED' : 'FAILED',
      evidence: `status=${res.status}, class=${diag?.recoveryClassification}, reopenedPages=${reopened.numPages}, extractableChars=${diag?.verifiedExtractableTextChars}, inputUnchanged=${before === after}`,
    });
  }

  // 2. PDF with recoverable structural damage (leading garbage + missing EOF + damaged trailer/page-tree)
  {
    const damaged = buildRawThreePagePdf({
      prependGarbage: 120,
      corruptPageTreeAndTrailer: true,
      stripEof: true,
    });
    const before = shaLikeChecksum(damaged);
    const res = await repairPdfDocumentV2({
      fileName: 'structurally_damaged.pdf',
      bytes: damaged,
    });
    const after = shaLikeChecksum(damaged);
    const diag = (res.details as any)?.repair;
    const reopened = await reopenAndInspectPdfJs(res.outputBytes!);

    const ok =
      res.status === 'SUCCESS' &&
      before === after &&
      diag?.recoveryClassification === 'REPAIRED_FULL' &&
      diag?.detectedAnomalies?.length >= 3 &&
      diag?.repairedAnomalies?.length >= 3 &&
      diag?.leadingGarbageBytesStripped === 120 &&
      diag?.eofMarkerSynthesized === true &&
      diag?.pageTreeReconstructed === true &&
      diag?.trailerReconstructed === true &&
      reopened.numPages === 3 &&
      reopened.pages[0].widthPt === 612 &&
      reopened.pages[1].widthPt === 792 &&
      reopened.pages[2].widthPt === 595 &&
      reopened.pages[0].text.includes('REPAIR_TEST_PAGE_ONE_ALPHA') &&
      reopened.pages[1].text.includes('REPAIR_TEST_PAGE_TWO_BETA') &&
      reopened.pages[2].text.includes('REPAIR_TEST_PAGE_THREE_GAMMA');

    results.push({
      testId: 'REPAIR-FOCUSED-02',
      scenario: 'PDF with recoverable structural damage',
      status: ok ? 'PASSED' : 'FAILED',
      evidence: `status=${res.status}, class=${diag?.recoveryClassification}, anomalies=${diag?.detectedAnomalies?.length}, fixed=${diag?.repairedAnomalies?.length}, reopenedPages=${reopened.numPages}`,
    });
  }

  // 3. PDF with broken cross-reference information (classic xref offsets + modern ObjStm broken startxref)
  {
    const brokenXref = buildRawThreePagePdf({ corruptXrefOffsets: true });
    const resClassic = await repairPdfDocumentV2({ fileName: 'broken_xref.pdf', bytes: brokenXref });
    const reopenedClassic = await reopenAndInspectPdfJs(resClassic.outputBytes!);
    const diagClassic = (resClassic.details as any)?.repair;

    // Also test a modern compressed-ObjStm PDF whose startxref pointer was overwritten with junk
    const modernDoc = await PDFDocument.create();
    const font = await modernDoc.embedFont(StandardFonts.Helvetica);
    const p1 = modernDoc.addPage([600, 800]);
    p1.drawText('OBJSTM_COMPRESSED_REPAIR_TOKEN', { x: 40, y: 740, size: 16, font, color: rgb(0, 0, 0) });
    const modernBytes = await modernDoc.save({ useObjectStreams: true });
    let modernRawStr = '';
    for (let i = 0; i < modernBytes.byteLength; i++) {
      modernRawStr += String.fromCharCode(modernBytes[i]);
    }
    const patchedModernStr = modernRawStr.replace(/startxref[\r\n]+\d+/, 'startxref\n9999999');
    const brokenModern = new Uint8Array(patchedModernStr.length);
    for (let i = 0; i < patchedModernStr.length; i++) {
      brokenModern[i] = patchedModernStr.charCodeAt(i) & 0xff;
    }

    const resModern = await repairPdfDocumentV2({ fileName: 'broken_objstm.pdf', bytes: brokenModern });
    const reopenedModern = await reopenAndInspectPdfJs(resModern.outputBytes!);

    const ok =
      resClassic.status === 'SUCCESS' &&
      diagClassic?.xrefTableRebuilt === true &&
      reopenedClassic.numPages === 3 &&
      reopenedClassic.pages[2].text.includes('REPAIR_TEST_PAGE_THREE_GAMMA') &&
      (resModern.status === 'SUCCESS' || resModern.status === 'PARTIAL_RECOVERY') &&
      reopenedModern.numPages === 1 &&
      reopenedModern.pages[0].text.includes('OBJSTM_COMPRESSED_REPAIR_TOKEN');

    results.push({
      testId: 'REPAIR-FOCUSED-03',
      scenario: 'PDF with broken cross-reference information (classic XRef + ObjStm startxref)',
      status: ok ? 'PASSED' : 'FAILED',
      evidence: `classic=${resClassic.status} (${reopenedClassic.numPages}p), modernObjStm=${resModern.status} (${reopenedModern.numPages}p, textOk=${reopenedModern.pages[0]?.text.includes('OBJSTM_COMPRESSED_REPAIR_TOKEN')})`,
    });
  }

  // 4. Truncated PDF (3-page PDF cut off mid-way during Page 3)
  {
    const truncated = buildRawThreePagePdf({ truncateAfterPageTwoMidPageThree: true });
    const before = shaLikeChecksum(truncated);
    const res = await repairPdfDocumentV2({
      fileName: 'truncated_3pages.pdf',
      bytes: truncated,
    });
    const after = shaLikeChecksum(truncated);
    const diag = (res.details as any)?.repair;
    const reopened = await reopenAndInspectPdfJs(res.outputBytes!);

    const ok =
      res.status === 'PARTIAL_RECOVERY' &&
      before === after &&
      diag?.recoveryClassification === 'PARTIALLY_RECOVERED' &&
      diag?.estimatedSourcePageCount === 3 &&
      diag?.recoveredPageCount === 2 &&
      diag?.lostPageCount === 1 &&
      diag?.unterminatedObjectCount >= 1 &&
      reopened.numPages === 2 &&
      reopened.pages[0].widthPt === 612 &&
      reopened.pages[1].widthPt === 792 &&
      reopened.pages[0].text.includes('REPAIR_TEST_PAGE_ONE_ALPHA') &&
      reopened.pages[1].text.includes('REPAIR_TEST_PAGE_TWO_BETA') &&
      diag?.unrecoveredAnomalies?.length > 0;

    results.push({
      testId: 'REPAIR-FOCUSED-04',
      scenario: 'Truncated PDF (salvages intact pages, reports lost page & limitations)',
      status: ok ? 'PASSED' : 'FAILED',
      evidence: `status=${res.status}, recovered=${diag?.recoveredPageCount}/${diag?.estimatedSourcePageCount}, lost=${diag?.lostPageCount}, unterminated=${diag?.unterminatedObjectCount}, reopenedPages=${reopened.numPages}`,
    });
  }

  // 5. Password-protected PDF (including damaged encrypted PDF missing %%EOF + leading garbage)
  {
    const encBytes = await createPasswordProtectedPdfFixture({
      userPassword: 'RepairSecret2026',
      pageText: 'ENCRYPTED_REPAIR_VERIFIED_TEXT',
    });

    // Inject leading garbage + strip trailing %%EOF onto encrypted PDF
    const eofIdx = new TextDecoder('latin1').decode(encBytes).lastIndexOf('%%EOF');
    const strippedEnc = encBytes.subarray(0, eofIdx);
    const damagedEnc = new Uint8Array(64 + strippedEnc.byteLength);
    damagedEnc.fill(0x5a, 0, 64);
    damagedEnc.set(strippedEnc, 64);

    const noPass = await repairPdfDocumentV2({ fileName: 'locked_damaged.pdf', bytes: damagedEnc });
    const wrongPass = await repairPdfDocumentV2(
      { fileName: 'locked_damaged.pdf', bytes: damagedEnc },
      { password: 'WrongPassword' }
    );
    const validPass = await repairPdfDocumentV2(
      { fileName: 'locked_damaged.pdf', bytes: damagedEnc },
      { password: 'RepairSecret2026' }
    );
    const reopenedEnc = await reopenAndInspectPdfJs(validPass.outputBytes!);

    const ok =
      noPass.status === 'PASSWORD_REQUIRED' &&
      noPass.error?.code === 'ERR_PASSWORD_REQUIRED' &&
      wrongPass.status === 'INCORRECT_PASSWORD' &&
      wrongPass.error?.code === 'ERR_INCORRECT_PASSWORD' &&
      validPass.status === 'SUCCESS' &&
      reopenedEnc.numPages === 1 &&
      reopenedEnc.pages[0].text.includes('ENCRYPTED_REPAIR_VERIFIED_TEXT');

    results.push({
      testId: 'REPAIR-FOCUSED-05',
      scenario: 'Password-protected PDF (missing pw, wrong pw, damaged+unlocked)',
      status: ok ? 'PASSED' : 'FAILED',
      evidence: `noPass=${noPass.error?.code}, wrongPass=${wrongPass.error?.code}, unlockedRepair=${validPass.status} (pages=${reopenedEnc.numPages})`,
    });
  }

  // 6. Exported repaired PDF reopening successfully (page count, dimensions, operators, extractable text)
  {
    const damaged = buildRawThreePagePdf({
      prependGarbage: 32,
      corruptXrefOffsets: true,
      corruptPageTreeAndTrailer: true,
    });
    const res = await executePdfWorkspaceOperationV2({
      toolId: 'pdf-repair',
      inputs: [{ fileName: 'export_verify.pdf', bytes: damaged }],
    });
    const diag = (res.details as any)?.repair;
    const reopened = await reopenAndInspectPdfJs(res.primaryFile!.bytes);

    const ok =
      Boolean(res.primaryFile?.bytes) &&
      res.primaryFile!.fileName === 'export_verify_repaired.pdf' &&
      diag?.reopenedVerified === true &&
      diag?.verifiedOutputPageCount === 3 &&
      diag?.verifiedExtractableTextChars > 40 &&
      diag?.verifiedOperatorCount > 0 &&
      reopened.numPages === 3 &&
      reopened.pages.every((p) => p.widthPt > 0 && p.heightPt > 0 && p.ops > 0 && p.text.length > 10);

    results.push({
      testId: 'REPAIR-FOCUSED-06',
      scenario: 'Exported repaired PDF reopens cleanly with page count & extractable content',
      status: ok ? 'PASSED' : 'FAILED',
      evidence: `file=${res.primaryFile?.fileName}, reopenedPages=${reopened.numPages}, totalChars=${diag?.verifiedExtractableTextChars}, ops=${diag?.verifiedOperatorCount}`,
    });
  }

  return results;
}

if (
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv.some((a) => a.includes('runPdfRepairFocusedTests'))
) {
  runPdfRepairFocusedTests()
    .then((rows) => {
      for (const r of rows) {
        console.log(`[${r.status}] ${r.testId} | ${r.scenario}\n  ${r.evidence}`);
      }
      const failed = rows.filter((r) => r.status === 'FAILED').length;
      console.log(`PASSED: ${rows.length - failed} / ${rows.length}`);
      if (failed > 0) process.exit(1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
