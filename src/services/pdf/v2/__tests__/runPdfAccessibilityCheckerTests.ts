/**
 * GLOVOTOOLS PDF ENGINE 2.0 — PDF-04: PDF ACCESSIBILITY CHECKER TEST SUITE
 *
 * Tests `pdf-accessibility-checker` (`checkPdfAccessibilityV2` + workspace dispatch)
 * across all 6 required scenarios plus input immutability and lifecycle cleanup:
 *   1. Tagged PDF with title & language (passing core structural checks)
 *   2. Untagged PDF (accurate failures + NOT_CHECKED for unverified checks)
 *   3. PDF with images missing alternative text (both untagged raster + tagged Figure missing /Alt)
 *   4. PDF with form fields (missing /TU fails with field identification; complete /TU passes)
 *   5. Scanned / image-only PDF (flagged likely scanned; no false PASS on text/structure/contrast)
 *   6. Corrupted and password-protected PDFs (missing/wrong/correct password & corrupted handling)
 */

import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  rgb,
} from '@cantoo/pdf-lib';
import { encodeRawPixelsToPng } from '../pdfConversionExtractionEngine';
import {
  PdfAccessibilityReportData,
  checkPdfAccessibilityV2,
} from '../pdfAccessibilityEngine';
import { executeInspectionAnalysisOperationV2 } from '../pdfInspectionAnalysisEngine';
import { pdfLifecycleManager } from '../pdfLifecycle';
import {
  executePdfWorkspaceOperationV2,
  getWorkspaceToolUiConfigV2,
  resolvePdfWorkspaceToolV2,
} from '../pdfWorkspaceIntegration';
import {
  createInvalidMagicBytesFixture,
  createMalformedPdfWithBrokenStructureFixture,
  createPasswordProtectedPdfFixture,
  createTruncatedPdfMissingEofFixture,
} from './pdfTestFixtures';

interface TestCaseRecord {
  testId: string;
  scenario: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  details: string;
}

const results: TestCaseRecord[] = [];

function assertCondition(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function computeFnv1aChecksumHex(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.byteLength; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function createSolidPngBytes(width: number, height: number, r: number, g: number, b: number): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = 255;
  }
  return encodeRawPixelsToPng({
    width,
    height,
    channels: 4,
    pixels: rgba,
  });
}

async function createAccessibleTaggedPdfFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Annual Accessibility Compliance Summary');
  doc.setAuthor('GLOVOTOOLS QA');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([612, 792]);
  page.drawText('Executive Summary', {
    x: 72,
    y: 720,
    size: 22,
    font: boldFont,
    color: rgb(0.05, 0.05, 0.05),
  });
  page.drawText('Overview Section', {
    x: 72,
    y: 685,
    size: 16,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText('All systems operated normally during the reporting quarter.', {
    x: 72,
    y: 655,
    size: 12,
    font,
    color: rgb(0.12, 0.12, 0.12),
  });

  // Embed image on Page 2 (dedicated figure page so Page 1 text sits on clean white paper background)
  const page2 = doc.addPage([612, 792]);
  page2.node.set(PDFName.of('Tabs'), PDFName.of('S'));
  const pngBytes = createSolidPngBytes(64, 48, 30, 80, 140);
  const pngImage = await doc.embedPng(pngBytes);
  page2.drawImage(pngImage, { x: 72, y: 540, width: 120, height: 90 });

  // Catalog metadata: Lang, ViewerPreferences.DisplayDocTitle, MarkInfo.Marked
  doc.catalog.set(PDFName.of('Lang'), PDFString.of('en-US'));
  const viewerPrefs = doc.context.obj({ DisplayDocTitle: true });
  doc.catalog.set(PDFName.of('ViewerPreferences'), doc.context.register(viewerPrefs));
  const markInfo = doc.context.obj({ Marked: true });
  doc.catalog.set(PDFName.of('MarkInfo'), doc.context.register(markInfo));
  page.node.set(PDFName.of('Tabs'), PDFName.of('S'));

  // Build valid StructTreeRoot with H1 -> H2 -> P -> Figure (with Alt) -> Table (TR -> TH with Scope)
  const structTreeRef = doc.context.nextRef();
  const docElemRef = doc.context.nextRef();
  const h1Ref = doc.context.nextRef();
  const h2Ref = doc.context.nextRef();
  const pRef = doc.context.nextRef();
  const figRef = doc.context.nextRef();
  const tableRef = doc.context.nextRef();
  const trRef = doc.context.nextRef();
  const thRef = doc.context.nextRef();
  const tdRef = doc.context.nextRef();

  const thAttrDict = doc.context.obj({ O: PDFName.of('Table'), Scope: PDFName.of('Column') });
  doc.context.assign(
    thRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('TH'),
      P: trRef,
      Pg: page.ref,
      A: thAttrDict,
    })
  );
  doc.context.assign(
    tdRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('TD'),
      P: trRef,
      Pg: page.ref,
    })
  );
  doc.context.assign(
    trRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('TR'),
      P: tableRef,
      Pg: page.ref,
      K: [thRef, tdRef],
    })
  );
  doc.context.assign(
    tableRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('Table'),
      P: docElemRef,
      Pg: page.ref,
      K: [trRef],
    })
  );
  doc.context.assign(
    figRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('Figure'),
      P: docElemRef,
      Pg: page2.ref,
      Alt: PDFString.of('Blue quarterly status chart illustrating uptime metrics.'),
    })
  );
  doc.context.assign(
    pRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('P'),
      P: docElemRef,
      Pg: page.ref,
    })
  );
  doc.context.assign(
    h2Ref,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('H2'),
      P: docElemRef,
      Pg: page.ref,
    })
  );
  doc.context.assign(
    h1Ref,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('H1'),
      P: docElemRef,
      Pg: page.ref,
    })
  );
  doc.context.assign(
    docElemRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('Document'),
      P: structTreeRef,
      Pg: page.ref,
      K: [h1Ref, h2Ref, pRef, figRef, tableRef],
    })
  );
  doc.context.assign(
    structTreeRef,
    doc.context.obj({
      Type: PDFName.of('StructTreeRoot'),
      K: [docElemRef],
    })
  );
  doc.catalog.set(PDFName.of('StructTreeRoot'), structTreeRef);

  // Add valid Outlines bookmark pointing to page 1
  const outlinesRef = doc.context.nextRef();
  const itemRef = doc.context.nextRef();
  const destArray = PDFArray.withContext(doc.context);
  destArray.push(page.ref);
  destArray.push(PDFName.of('Fit'));
  doc.context.assign(
    itemRef,
    doc.context.obj({
      Title: PDFString.of('Executive Summary'),
      Parent: outlinesRef,
      Dest: destArray,
    })
  );
  doc.context.assign(
    outlinesRef,
    doc.context.obj({
      Type: PDFName.of('Outlines'),
      First: itemRef,
      Last: itemRef,
      Count: PDFNumber.of(1),
    })
  );
  doc.catalog.set(PDFName.of('Outlines'), outlinesRef);

  return await doc.save();
}

async function createUntaggedLowContrastMultiPageFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  // Intentionally omit Title, Lang, MarkInfo, StructTreeRoot, Outlines
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= 4; i++) {
    const page = doc.addPage([612, 792]);
    // Very light gray text on white background (~1.7:1 contrast -> WCAG AA FAIL)
    page.drawText(`Low contrast untagged text on page ${i}`, {
      x: 72,
      y: 700,
      size: 12,
      font,
      color: rgb(0.75, 0.75, 0.75),
    });
  }
  return await doc.save();
}

async function createTaggedFigureMissingAltFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Figure Alt Audit Fixture');
  doc.catalog.set(PDFName.of('Lang'), PDFString.of('en'));
  doc.catalog.set(
    PDFName.of('ViewerPreferences'),
    doc.context.register(doc.context.obj({ DisplayDocTitle: true }))
  );
  doc.catalog.set(PDFName.of('MarkInfo'), doc.context.register(doc.context.obj({ Marked: true })));

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([612, 792]);
  p1.drawText('Page 1 text', { x: 72, y: 720, size: 14, font, color: rgb(0, 0, 0) });

  const p2 = doc.addPage([612, 792]);
  p2.drawText('Page 2 diagram below:', { x: 72, y: 720, size: 14, font, color: rgb(0, 0, 0) });
  const pngBytes = createSolidPngBytes(40, 40, 200, 60, 60);
  const img = await doc.embedPng(pngBytes);
  p2.drawImage(img, { x: 72, y: 620, width: 100, height: 100 });

  const rootRef = doc.context.nextRef();
  const figMissingRef = doc.context.nextRef();
  doc.context.assign(
    figMissingRef,
    doc.context.obj({
      Type: PDFName.of('StructElem'),
      S: PDFName.of('Figure'),
      P: rootRef,
      Pg: p2.ref,
      // Deliberately NO /Alt and NO /ActualText
    })
  );
  doc.context.assign(
    rootRef,
    doc.context.obj({
      Type: PDFName.of('StructTreeRoot'),
      K: [figMissingRef],
    })
  );
  doc.catalog.set(PDFName.of('StructTreeRoot'), rootRef);

  return await doc.save();
}

async function createFormFixture(withAllTooltips: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Form Accessibility Fixture');
  doc.catalog.set(PDFName.of('Lang'), PDFString.of('en'));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Application Form', { x: 72, y: 740, size: 16, font, color: rgb(0, 0, 0) });

  const form = doc.getForm();
  const nameField = form.createTextField('applicant_full_name');
  nameField.addToPage(page, { x: 72, y: 680, width: 220, height: 24 });
  nameField.acroField.dict.set(PDFName.of('TU'), PDFString.of('Applicant full legal name'));

  const emailField = form.createTextField('applicant_email_addr');
  emailField.addToPage(page, { x: 72, y: 630, width: 220, height: 24 });
  if (withAllTooltips) {
    emailField.acroField.dict.set(PDFName.of('TU'), PDFString.of('Applicant contact email address'));
  }

  return await doc.save();
}

async function createScannedImageOnlyPdfFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  // Pure scanned page: zero text operators, full-page raster image only
  const page = doc.addPage([612, 792]);
  const pngBytes = createSolidPngBytes(200, 260, 240, 240, 240);
  const img = await doc.embedPng(pngBytes);
  page.drawImage(img, { x: 0, y: 0, width: 612, height: 792 });
  return await doc.save();
}

async function runTestCase(
  testId: string,
  scenario: string,
  fn: () => Promise<string>
): Promise<void> {
  const t0 = performance.now();
  try {
    const details = await fn();
    const durationMs = Math.round((performance.now() - t0) * 100) / 100;
    results.push({ testId, scenario, status: 'PASS', durationMs, details });
    console.log(`[PASS] ${testId} — ${scenario}: ${details} (${durationMs} ms)`);
  } catch (err: any) {
    const durationMs = Math.round((performance.now() - t0) * 100) / 100;
    const message = err?.message || String(err);
    results.push({ testId, scenario, status: 'FAIL', durationMs, details: message });
    console.error(`[FAIL] ${testId} — ${scenario}: ${message}`);
  }
}

function getCheck(report: PdfAccessibilityReportData, checkId: string) {
  const found = report.checks.find((c) => c.id === checkId);
  assertCondition(Boolean(found), `Missing expected check "${checkId}"`);
  return found!;
}

async function main() {
  console.log('=== PDF-04: PDF Accessibility Checker Verification Suite ===');

  // 1. Tagged PDF with title & language + Workspace integration check
  await runTestCase('A11Y-TC-01', 'Tagged PDF with title & language + alias routing', async () => {
    const resolvedAlias = resolvePdfWorkspaceToolV2('check-pdf-accessibility');
    assertCondition(
      resolvedAlias.canonicalId === 'pdf-accessibility-checker',
      `Expected alias check-pdf-accessibility -> pdf-accessibility-checker, got ${resolvedAlias.canonicalId}`
    );
    const uiCfg = getWorkspaceToolUiConfigV2('pdf-accessibility-checker');
    assertCondition(uiCfg.showsAccessibilityDashboard === true, 'Expected showsAccessibilityDashboard=true');

    const fixtureBytes = await createAccessibleTaggedPdfFixture();
    const originalChecksum = computeFnv1aChecksumHex(fixtureBytes);

    const res = await executePdfWorkspaceOperationV2({
      toolId: 'pdf-accessibility-checker',
      inputs: [{ fileName: 'tagged-accessible.pdf', bytes: fixtureBytes }],
    });

    assertCondition(res.status === 'SUCCESS', `Expected SUCCESS, got ${res.status}: ${res.error?.message}`);
    assertCondition(
      computeFnv1aChecksumHex(fixtureBytes) === originalChecksum,
      'Original input PDF bytes were mutated during inspection'
    );
    assertCondition(res.outputFiles.length === 2, `Expected TXT & JSON outputs, got ${res.outputFiles.length}`);
    assertCondition(res.outputFiles[0].fileName.endsWith('_accessibility_report.txt'), 'Expected .txt primary output');
    assertCondition(res.outputFiles[1].fileName.endsWith('_accessibility_report.json'), 'Expected .json secondary output');

    const report = res.details?.accessibilityReport as PdfAccessibilityReportData;
    assertCondition(Boolean(report), 'Missing details.accessibilityReport');
    assertCondition(report.checks.length === 12, `Expected 12 checks, got ${report.checks.length}`);
    assertCondition(report.isTagged === true, 'Expected isTagged === true');
    assertCondition(report.counts.failed === 0, `Expected 0 failed checks, got ${report.counts.failed}`);
    assertCondition(report.overallScore >= 85, `Expected score >= 85, got ${report.overallScore}`);

    assertCondition(getCheck(report, 'doc-title').status === 'PASS', 'doc-title should PASS');
    assertCondition(getCheck(report, 'doc-lang').status === 'PASS', 'doc-lang should PASS');
    assertCondition(getCheck(report, 'tagged-structure').status === 'PASS', 'tagged-structure should PASS');
    assertCondition(getCheck(report, 'heading-hierarchy').status === 'PASS', 'heading-hierarchy should PASS');
    assertCondition(getCheck(report, 'image-alt-text').status === 'PASS', 'image-alt-text should PASS');
    assertCondition(getCheck(report, 'tables').status === 'PASS', 'tables should PASS');
    assertCondition(getCheck(report, 'bookmarks').status === 'PASS', 'bookmarks should PASS');
    assertCondition(getCheck(report, 'color-contrast').status === 'PASS', 'color-contrast should PASS');
    assertCondition(
      report.disclaimer.toLowerCase().includes('not a certified'),
      'Expected explicit non-certification disclaimer'
    );

    return `Score=${report.overallScore}/100, passed=${report.counts.passed}, failed=${report.counts.failed}, warnings=${report.counts.warnings}`;
  });

  // 2. Untagged PDF (explicit failures + NOT_CHECKED honesty)
  await runTestCase('A11Y-TC-02', 'Untagged multi-page low-contrast PDF without metadata', async () => {
    const fixtureBytes = await createUntaggedLowContrastMultiPageFixture();
    const res = await checkPdfAccessibilityV2(
      { fileName: 'untagged-low-contrast.pdf', bytes: fixtureBytes },
      {}
    );
    assertCondition(res.status === 'SUCCESS', `Expected SUCCESS, got ${res.status}`);
    const report = res.details?.accessibilityReport as PdfAccessibilityReportData;

    assertCondition(report.isTagged === false, 'Expected isTagged === false');
    assertCondition(getCheck(report, 'doc-title').status === 'FAIL', 'doc-title should FAIL');
    assertCondition(getCheck(report, 'doc-lang').status === 'FAIL', 'doc-lang should FAIL');
    assertCondition(getCheck(report, 'tagged-structure').status === 'FAIL', 'tagged-structure should FAIL');
    assertCondition(getCheck(report, 'bookmarks').status === 'FAIL', '4-page PDF without outlines should FAIL bookmarks');
    assertCondition(getCheck(report, 'color-contrast').status === 'FAIL', 'Low-contrast text should FAIL color-contrast');

    // Honesty check: untagged PDFs must NOT falsely claim PASS for heading hierarchy or table tags
    assertCondition(
      getCheck(report, 'heading-hierarchy').status === 'NOT_CHECKED',
      `heading-hierarchy must be NOT_CHECKED on untagged PDF, got ${getCheck(report, 'heading-hierarchy').status}`
    );
    assertCondition(
      getCheck(report, 'tables').status === 'NOT_CHECKED',
      `tables must be NOT_CHECKED on untagged PDF, got ${getCheck(report, 'tables').status}`
    );
    assertCondition(report.counts.notChecked >= 2, 'Expected NOT_CHECKED count >= 2');

    return `Score=${report.overallScore}/100, failed=${report.counts.failed}, notChecked=${report.counts.notChecked}`;
  });

  // 3. Images missing alternative text
  await runTestCase('A11Y-TC-03', 'PDF with images missing alternative text (untagged & tagged Figure)', async () => {
    // 3a: Tagged Figure lacking /Alt on page 2
    const taggedMissingAlt = await createTaggedFigureMissingAltFixture();
    const resTagged = await checkPdfAccessibilityV2(
      { fileName: 'figure-missing-alt.pdf', bytes: taggedMissingAlt },
      {}
    );
    assertCondition(resTagged.status === 'SUCCESS', 'Expected SUCCESS on taggedMissingAlt');
    const reportTagged = resTagged.details?.accessibilityReport as PdfAccessibilityReportData;
    const altCheckTagged = getCheck(reportTagged, 'image-alt-text');
    assertCondition(altCheckTagged.status === 'FAIL', `Expected FAIL for Figure without /Alt, got ${altCheckTagged.status}`);
    assertCondition(
      altCheckTagged.findings.some((f) => f.pageNumber === 2),
      'Expected image-alt-text finding pinned specifically to Page 2'
    );

    // 3b: Untagged PDF with embedded image
    const docUntaggedImg = await PDFDocument.create();
    const pg = docUntaggedImg.addPage([612, 792]);
    const font = await docUntaggedImg.embedFont(StandardFonts.Helvetica);
    pg.drawText('Document with untagged image', { x: 72, y: 720, size: 12, font });
    const img = await docUntaggedImg.embedPng(createSolidPngBytes(32, 32, 10, 120, 200));
    pg.drawImage(img, { x: 72, y: 600, width: 80, height: 80 });
    const untaggedBytes = await docUntaggedImg.save();

    const resUntagged = await checkPdfAccessibilityV2(
      { fileName: 'untagged-image.pdf', bytes: untaggedBytes },
      {}
    );
    const reportUntagged = resUntagged.details?.accessibilityReport as PdfAccessibilityReportData;
    assertCondition(
      getCheck(reportUntagged, 'image-alt-text').status === 'FAIL',
      'Untagged raster image must FAIL image-alt-text'
    );

    return `Tagged Figure missing /Alt flagged on page 2; untagged image flagged FAIL`;
  });

  // 4. Form fields with missing and complete /TU accessible labels
  await runTestCase('A11Y-TC-04', 'PDF AcroForm field labels (/TU tooltip inspection)', async () => {
    const missingLabelPdf = await createFormFixture(false);
    const resMissing = await checkPdfAccessibilityV2(
      { fileName: 'form-missing-label.pdf', bytes: missingLabelPdf },
      {}
    );
    const repMissing = resMissing.details?.accessibilityReport as PdfAccessibilityReportData;
    const formCheckMissing = getCheck(repMissing, 'form-labels');
    assertCondition(formCheckMissing.status === 'FAIL', `Expected FAIL for missing /TU, got ${formCheckMissing.status}`);
    assertCondition(
      formCheckMissing.findings.some((f) => f.message.includes('applicant_email_addr') || f.location.includes('applicant_email_addr')),
      'Expected finding identifying exact unlabeled field applicant_email_addr'
    );

    const completeLabelPdf = await createFormFixture(true);
    const resComplete = await checkPdfAccessibilityV2(
      { fileName: 'form-complete-labels.pdf', bytes: completeLabelPdf },
      {}
    );
    const repComplete = resComplete.details?.accessibilityReport as PdfAccessibilityReportData;
    const formCheckComplete = getCheck(repComplete, 'form-labels');
    assertCondition(formCheckComplete.status === 'PASS', `Expected PASS when all fields have /TU, got ${formCheckComplete.status}`);

    return `Missing /TU identified applicant_email_addr -> FAIL; complete /TU -> PASS`;
  });

  // 5. Scanned / image-only PDF
  await runTestCase('A11Y-TC-05', 'Scanned image-only PDF detection & honest NOT_CHECKED boundaries', async () => {
    const scannedBytes = await createScannedImageOnlyPdfFixture();
    const res = await checkPdfAccessibilityV2(
      { fileName: 'scanned-page.pdf', bytes: scannedBytes },
      {}
    );
    assertCondition(res.status === 'SUCCESS', `Expected SUCCESS, got ${res.status}`);
    const report = res.details?.accessibilityReport as PdfAccessibilityReportData;

    assertCondition(report.isScannedLikely === true, 'Expected isScannedLikely === true');
    assertCondition(report.scannedPages.includes(1), 'Expected page 1 in scannedPages');
    assertCondition(getCheck(report, 'tagged-structure').status === 'FAIL', 'Scanned PDF must FAIL tagged-structure');
    assertCondition(getCheck(report, 'image-alt-text').status === 'FAIL', 'Scanned PDF must FAIL image-alt-text');
    assertCondition(getCheck(report, 'reading-order').status === 'FAIL', 'Scanned PDF must FAIL reading-order');
    assertCondition(
      getCheck(report, 'heading-hierarchy').status === 'NOT_CHECKED',
      'Scanned PDF heading-hierarchy must be NOT_CHECKED'
    );
    assertCondition(
      getCheck(report, 'color-contrast').status === 'NOT_CHECKED',
      'Scanned PDF color-contrast must be NOT_CHECKED (raster pixels)'
    );

    return `isScannedLikely=true, failed=${report.counts.failed}, notChecked=${report.counts.notChecked}`;
  });

  // 6. Corrupted & Password-Protected PDFs
  await runTestCase('A11Y-TC-06', 'Corrupted PDF & password-protected PDF handling', async () => {
    // 6a: Invalid magic bytes & malformed PDF structure
    const invalidBytes = createInvalidMagicBytesFixture();
    const resInvalid = await checkPdfAccessibilityV2(
      { fileName: 'not-a-pdf.pdf', bytes: invalidBytes },
      {}
    );
    assertCondition(resInvalid.status !== 'SUCCESS', 'Expected non-SUCCESS status for invalid magic bytes');
    assertCondition(
      resInvalid.error?.code === 'ERR_INVALID_PDF',
      `Expected ERR_INVALID_PDF, got ${resInvalid.error?.code}`
    );

    const malformedBytes = createMalformedPdfWithBrokenStructureFixture();
    const resMalformed = await checkPdfAccessibilityV2(
      { fileName: 'corrupted-xref.pdf', bytes: malformedBytes },
      {}
    );
    assertCondition(resMalformed.status !== 'SUCCESS', 'Expected non-SUCCESS status for malformed PDF structure');

    const truncatedBytes = await createTruncatedPdfMissingEofFixture();
    const resTruncated = await checkPdfAccessibilityV2(
      { fileName: 'truncated.pdf', bytes: truncatedBytes },
      {}
    );
    assertCondition(resTruncated.status !== 'SUCCESS', 'Expected non-SUCCESS status for truncated PDF');

    // 6b: Encrypted PDF without password, wrong password, and correct password
    const secretPdf = await createPasswordProtectedPdfFixture({
      userPassword: 'OpenSesame2026!',
      pageText: 'Accessible text inside encrypted document',
    });
    const secretChecksum = computeFnv1aChecksumHex(secretPdf);

    const resNoPw = await checkPdfAccessibilityV2({ fileName: 'locked.pdf', bytes: secretPdf }, {});
    assertCondition(resNoPw.status === 'PASSWORD_REQUIRED', `Expected PASSWORD_REQUIRED, got ${resNoPw.status}`);
    assertCondition(
      resNoPw.error?.code === 'ERR_PASSWORD_REQUIRED',
      `Expected ERR_PASSWORD_REQUIRED, got ${resNoPw.error?.code}`
    );

    const resWrongPw = await checkPdfAccessibilityV2(
      { fileName: 'locked.pdf', bytes: secretPdf, password: 'WrongPassword' },
      { password: 'WrongPassword' }
    );
    assertCondition(resWrongPw.status === 'INCORRECT_PASSWORD', `Expected INCORRECT_PASSWORD, got ${resWrongPw.status}`);
    assertCondition(
      resWrongPw.error?.code === 'ERR_INCORRECT_PASSWORD',
      `Expected ERR_INCORRECT_PASSWORD, got ${resWrongPw.error?.code}`
    );

    const resUnlocked = await executeInspectionAnalysisOperationV2({
      toolId: 'pdf-accessibility-checker',
      inputs: [{ fileName: 'locked.pdf', bytes: secretPdf, password: 'OpenSesame2026!' }],
      options: { password: 'OpenSesame2026!' },
    });
    assertCondition(resUnlocked.status === 'SUCCESS', `Expected SUCCESS with valid password, got ${resUnlocked.error?.message}`);
    assertCondition(
      computeFnv1aChecksumHex(secretPdf) === secretChecksum,
      'Original encrypted input bytes were mutated'
    );
    const repUnlocked = resUnlocked.details?.accessibilityReport as PdfAccessibilityReportData;
    assertCondition(repUnlocked.isEncrypted === true, 'Expected isEncrypted === true in unlocked report');
    assertCondition(
      repUnlocked.isScannedLikely === false,
      'Expected unlocked AES-256 fixture text stream to be readable (isScannedLikely === false)'
    );
    assertCondition(repUnlocked.checks.length === 12, `Expected 12 checks, got ${repUnlocked.checks.length}`);
    assertCondition(
      getCheck(repUnlocked, 'tagged-structure').status === 'FAIL',
      `Expected untagged encrypted fixture tagged-structure to FAIL, got ${getCheck(repUnlocked, 'tagged-structure').status}`
    );

    const activeSessions = pdfLifecycleManager.getActiveSessionCount();
    assertCondition(activeSessions === 0, `Expected 0 active lifecycle sessions, got ${activeSessions}`);

    return `Corrupted errors caught cleanly (${resMalformed.error?.code}); encrypted tested: missing->${resNoPw.error?.code}, wrong->${resWrongPw.error?.code}, valid->SUCCESS; activeSessions=${activeSessions}`;
  });

  console.log('\n=== SUMMARY ===');
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`Passed: ${passed}/${results.length} | Failed: ${failed}`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Unhandled suite failure:', err);
  process.exit(1);
});
