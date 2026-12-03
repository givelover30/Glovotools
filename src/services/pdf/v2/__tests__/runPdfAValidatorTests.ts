/**
 * GLOVOTOOLS PDF ENGINE 2.0 — PDF-05: PDF/A VALIDATOR TEST SUITE
 *
 * Tests `pdfa-validator` (`checkPdfAComplianceV2` + workspace dispatch) across:
 *   1. PDF declaring PDF/A metadata (clean PDF/A-2b preflight + false PDF/A-1b declaration caught)
 *   2. Regular PDF without PDF/A metadata (no false compliance; unverified ICC marked NOT_CHECKED)
 *   3. PDF with embedded fonts (/FontDescriptor + /FontFile2 + /ToUnicode -> PASS)
 *   4. PDF with missing/unembedded font embedding (Standard 14 Helvetica -> FAIL)
 *   5. PDF with encryption (without password -> FAIL encryption + 9 NOT_CHECKED; with password -> FAIL encryption; wrong password & corrupted handling)
 *   6. PDF with JavaScript, NeedAppearances, transparency, and embedded attachments
 */

import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFString,
  StandardFonts,
  rgb,
} from '@cantoo/pdf-lib';
import {
  PdfAValidationReportData,
  checkPdfAComplianceV2,
} from '../pdfAValidationEngine';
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

function buildMinimalValidIccV2RgbStream(): Uint8Array {
  // Minimal 128-byte ICC v2.1 header with required 'acsp' signature and 'RGB ' color space
  const icc = new Uint8Array(132);
  // Size (big endian 132)
  icc[0] = 0;
  icc[1] = 0;
  icc[2] = 0;
  icc[3] = 132;
  // Version 2.1.0.0 -> offset 8 = 2, offset 9 = 0x10
  icc[8] = 2;
  icc[9] = 0x10;
  // Color space 'RGB ' at bytes 16..19
  icc.set([0x52, 0x47, 0x42, 0x20], 16);
  // PCS 'XYZ ' at bytes 20..23
  icc.set([0x58, 0x59, 0x5a, 0x20], 20);
  // 'acsp' magic signature at bytes 36..39
  icc.set([0x61, 0x63, 0x73, 0x70], 36);
  return icc;
}

function buildXmpPacket(opts: {
  part?: string;
  conformance?: string;
  title?: string;
  creatorTool?: string;
  producer?: string;
}): string {
  const partBlock = opts.part ? `<pdfaid:part>${opts.part}</pdfaid:part>` : '';
  const confBlock = opts.conformance ? `<pdfaid:conformance>${opts.conformance}</pdfaid:conformance>` : '';
  const titleBlock = opts.title
    ? `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${opts.title}</rdf:li></rdf:Alt></dc:title>`
    : '';
  const creatorBlock = opts.creatorTool ? `<xmp:CreatorTool>${opts.creatorTool}</xmp:CreatorTool>` : '';
  const producerBlock = opts.producer ? `<pdf:Producer>${opts.producer}</pdf:Producer>` : '';

  return [
    '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about=""',
    ' xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"',
    ' xmlns:dc="http://purl.org/dc/elements/1.1/"',
    ' xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    ' xmlns:pdf="http://ns.adobe.com/pdf/1.3/">',
    partBlock,
    confBlock,
    titleBlock,
    creatorBlock,
    producerBlock,
    '</rdf:Description>',
    '</rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
  ].join('\n');
}

function attachEmbeddedFontToPage(
  doc: PDFDocument,
  pageIdx: number,
  fontName: string,
  includeFontFile2: boolean,
  includeToUnicode: boolean
): void {
  const page = doc.getPage(pageIdx);
  const descriptorDict = doc.context.obj({
    Type: PDFName.of('FontDescriptor'),
    FontName: PDFName.of(fontName),
    Flags: PDFNumber.of(32),
    FontBBox: [0, -200, 1000, 900],
    ItalicAngle: PDFNumber.of(0),
    Ascent: PDFNumber.of(800),
    Descent: PDFNumber.of(-200),
    CapHeight: PDFNumber.of(700),
    StemV: PDFNumber.of(80),
  });

  if (includeFontFile2) {
    const fakeTtfBytes = new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x00, 0x08, 0x00, 0x80, 0x00, 0x03, 0x00, 0x00]);
    const ffStream = PDFRawStream.of(
      doc.context.obj({ Length: fakeTtfBytes.byteLength, Length1: fakeTtfBytes.byteLength }),
      fakeTtfBytes
    );
    descriptorDict.set(PDFName.of('FontFile2'), doc.context.register(ffStream));
  }

  const descriptorRef = doc.context.register(descriptorDict);

  const fontDict = doc.context.obj({
    Type: PDFName.of('Font'),
    Subtype: PDFName.of('TrueType'),
    BaseFont: PDFName.of(fontName),
    FontDescriptor: descriptorRef,
  });

  if (includeToUnicode) {
    const cmapBytes = new TextEncoder().encode('/CIDInit /ProcSet findresource begin begincmap endcmap');
    const cmapStream = PDFRawStream.of(doc.context.obj({ Length: cmapBytes.byteLength }), cmapBytes);
    fontDict.set(PDFName.of('ToUnicode'), doc.context.register(cmapStream));
  }

  const fontRef = doc.context.register(fontDict);
  const resources = page.node.Resources() || doc.context.obj({});
  const fontsDict = resources.lookupMaybe(PDFName.of('Font'), PDFDict) || doc.context.obj({});
  fontsDict.set(PDFName.of('FCustom1'), fontRef);
  resources.set(PDFName.of('Font'), fontsDict);
  page.node.set(PDFName.of('Resources'), resources);
}

function attachPdfAOutputIntent(doc: PDFDocument, iccMajorVersion: 2 | 4 = 2): void {
  const iccBytes = buildMinimalValidIccV2RgbStream();
  iccBytes[8] = iccMajorVersion;
  const iccStream = PDFRawStream.of(
    doc.context.obj({ N: PDFNumber.of(3), Length: iccBytes.byteLength }),
    iccBytes
  );
  const iccRef = doc.context.register(iccStream);

  const oiDict = doc.context.obj({
    Type: PDFName.of('OutputIntent'),
    S: PDFName.of('GTS_PDFA1'),
    OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'),
    DestOutputProfile: iccRef,
  });
  const oiArr = PDFArray.withContext(doc.context);
  oiArr.push(oiDict);
  doc.catalog.set(PDFName.of('OutputIntents'), oiArr);
}

async function createCleanPdfA2bCandidateFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('GLOVOTOOLS Archive Sample');
  doc.setCreator('GLOVOTOOLS Producer');
  doc.setProducer('GLOVOTOOLS PDF Engine');
  const page = doc.addPage([612, 792]);
  // Draw vector shape using RGB (covered by sRGB GTS_PDFA1 OutputIntent) and attach embedded font
  page.drawRectangle({ x: 72, y: 650, width: 120, height: 40, color: rgb(0.1, 0.2, 0.6) });
  attachEmbeddedFontToPage(doc, 0, 'EmbeddedTestSans', true, true);
  attachPdfAOutputIntent(doc, 2);

  const xmp = buildXmpPacket({
    part: '2',
    conformance: 'B',
    title: 'GLOVOTOOLS Archive Sample',
    creatorTool: 'GLOVOTOOLS Producer',
    producer: 'GLOVOTOOLS PDF Engine',
  });
  const xmpBytes = new TextEncoder().encode(xmp);
  const metaStream = PDFRawStream.of(
    doc.context.obj({ Type: PDFName.of('Metadata'), Subtype: PDFName.of('XML'), Length: xmpBytes.byteLength }),
    xmpBytes
  );
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(metaStream));

  return await doc.save();
}

async function createFalseDeclaredPdfA1bFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Misleading PDF/A-1b Claim');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  // Unembedded Helvetica + RGB + no OutputIntent + transparency group on page
  page.drawText('Claims PDF/A-1b in metadata but violates font, color, and transparency rules.', {
    x: 72,
    y: 700,
    size: 12,
    font,
    color: rgb(0.2, 0.2, 0.2),
  });
  page.node.set(
    PDFName.of('Group'),
    doc.context.obj({ Type: PDFName.of('Group'), S: PDFName.of('Transparency') })
  );

  const xmp = buildXmpPacket({
    part: '1',
    conformance: 'B',
    title: 'Misleading PDF/A-1b Claim',
  });
  const xmpBytes = new TextEncoder().encode(xmp);
  const metaStream = PDFRawStream.of(
    doc.context.obj({ Type: PDFName.of('Metadata'), Subtype: PDFName.of('XML'), Length: xmpBytes.byteLength }),
    xmpBytes
  );
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(metaStream));

  return await doc.save();
}

function getCheck(report: PdfAValidationReportData, id: string) {
  const found = report.checks.find((c) => c.id === id);
  assertCondition(Boolean(found), `Expected check "${id}" to exist`);
  return found!;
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
    const msg = err?.message || String(err);
    results.push({ testId, scenario, status: 'FAIL', durationMs, details: messageOrString(msg) });
    console.error(`[FAIL] ${testId} — ${scenario}: ${msg}`);
  }
}

function messageOrString(v: unknown): string {
  return typeof v === 'string' ? v : String(v);
}

async function main() {
  console.log('=== PDF-05: PDF/A Validator Verification Suite ===');

  // 1. PDF declaring PDF/A metadata (valid PDF/A-2b preflight + false PDF/A-1b declaration rejected)
  await runTestCase('PDFA-TC-01', 'PDF declaring PDF/A metadata & non-certification accuracy', async () => {
    const alias = resolvePdfWorkspaceToolV2('validate-pdfa');
    assertCondition(alias.canonicalId === 'pdfa-validator', `Expected pdfa-validator alias, got ${alias.canonicalId}`);
    const uiCfg = getWorkspaceToolUiConfigV2('pdfa-validator');
    assertCondition(uiCfg.showsPdfAValidatorDashboard === true, 'Expected showsPdfAValidatorDashboard=true');

    const cleanBytes = await createCleanPdfA2bCandidateFixture();
    const checksum = computeFnv1aChecksumHex(cleanBytes);

    const res = await executePdfWorkspaceOperationV2({
      toolId: 'pdfa-validator',
      inputs: [{ fileName: 'archive-2b.pdf', bytes: cleanBytes }],
    });
    assertCondition(res.status === 'SUCCESS', `Expected SUCCESS, got ${res.status}: ${res.error?.message}`);
    assertCondition(computeFnv1aChecksumHex(cleanBytes) === checksum, 'Input PDF bytes were mutated');
    assertCondition(res.outputFiles.length === 2, `Expected 2 report files (.txt & .json), got ${res.outputFiles.length}`);

    const rep = res.details?.pdfaReport as PdfAValidationReportData;
    assertCondition(Boolean(rep), 'Missing details.pdfaReport');
    assertCondition(!('overallScore' in rep), 'Must NOT emit a misleading numeric compliance score');
    assertCondition(rep.declaredProfile.displayLabel === 'PDF/A-2b', `Expected PDF/A-2b, got ${rep.declaredProfile.displayLabel}`);
    assertCondition(rep.preflightStatus === 'PREFLIGHT_PASS_WITH_LIMITATIONS', `Expected PREFLIGHT_PASS_WITH_LIMITATIONS, got ${rep.preflightStatus}`);
    assertCondition(rep.disclaimer.toLowerCase().includes('verapdf'), 'Disclaimer must reference veraPDF');
    assertCondition(getCheck(rep, 'pdfa-identification').status === 'PASS', 'pdfa-identification should PASS');
    assertCondition(getCheck(rep, 'xmp-metadata-consistency').status === 'PASS', 'xmp-metadata-consistency should PASS');

    // Now test false PDF/A-1b declaration
    const falseClaimBytes = await createFalseDeclaredPdfA1bFixture();
    const resFalse = await checkPdfAComplianceV2({ fileName: 'false-1b.pdf', bytes: falseClaimBytes });
    const repFalse = resFalse.details?.pdfaReport as PdfAValidationReportData;
    assertCondition(repFalse.declaredProfile.displayLabel === 'PDF/A-1b', 'Expected declared PDF/A-1b');
    assertCondition(
      repFalse.preflightStatus === 'PREFLIGHT_FAILED',
      `Declaring PDF/A-1b with unembedded fonts/transparency/missing OutputIntent MUST fail preflight, got ${repFalse.preflightStatus}`
    );
    assertCondition(getCheck(repFalse, 'font-embedding').status === 'FAIL', 'Expected font-embedding FAIL');
    assertCondition(getCheck(repFalse, 'color-spaces-output-intent').status === 'FAIL', 'Expected color OutputIntent FAIL');
    assertCondition(getCheck(repFalse, 'transparency-features').status === 'FAIL', 'Expected PDF/A-1 transparency FAIL');

    return `Clean PDF/A-2b passed preflight (${rep.counts.passed}/10); deceptive PDF/A-1b failed (${repFalse.counts.failed} failures)`;
  });

  // 2. Regular PDF without PDF/A metadata
  await runTestCase('PDFA-TC-02', 'Regular PDF without PDF/A metadata & NOT_CHECKED accuracy', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    // Blank standard PDF: no XMP, no fonts, no color operators, no ICC
    const bytes = await doc.save();

    const res = await checkPdfAComplianceV2({ fileName: 'plain-regular.pdf', bytes });
    assertCondition(res.status === 'SUCCESS', `Expected SUCCESS, got ${res.status}`);
    const rep = res.details?.pdfaReport as PdfAValidationReportData;

    assertCondition(rep.declaredProfile.declared === false, 'Expected declaredProfile.declared === false');
    assertCondition(rep.preflightStatus === 'NO_PDFA_DECLARATION', `Expected NO_PDFA_DECLARATION, got ${rep.preflightStatus}`);
    assertCondition(getCheck(rep, 'pdfa-identification').status === 'FAIL', 'pdfa-identification must FAIL');
    assertCondition(getCheck(rep, 'xmp-metadata-consistency').status === 'FAIL', 'xmp-metadata-consistency must FAIL');
    assertCondition(getCheck(rep, 'font-embedding').status === 'NOT_CHECKED', 'Blank page with 0 fonts must be NOT_CHECKED');
    assertCondition(getCheck(rep, 'icc-profile').status === 'NOT_CHECKED', 'No ICC profiles must be NOT_CHECKED');

    return `preflightStatus=${rep.preflightStatus}, failed=${rep.counts.failed}, notChecked=${rep.counts.notChecked}`;
  });

  // 3. PDF with embedded fonts
  await runTestCase('PDFA-TC-03', 'PDF with embedded font stream (/FontDescriptor + /FontFile2)', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    attachEmbeddedFontToPage(doc, 0, 'EmbeddedBodyFont', true, true);
    const bytes = await doc.save();

    const res = await checkPdfAComplianceV2({ fileName: 'embedded-fonts.pdf', bytes });
    const rep = res.details?.pdfaReport as PdfAValidationReportData;
    const fontCheck = getCheck(rep, 'font-embedding');
    assertCondition(fontCheck.status === 'PASS', `Expected font-embedding PASS, got ${fontCheck.status}`);
    assertCondition(rep.summaryFacts.totalFontsInspected === 1, 'Expected 1 inspected font');
    assertCondition(rep.summaryFacts.unembeddedFontsCount === 0, 'Expected 0 unembedded fonts');

    return `inspected=${rep.summaryFacts.totalFontsInspected}, unembedded=${rep.summaryFacts.unembeddedFontsCount}, status=${fontCheck.status}`;
  });

  // 4. PDF with missing / problematic font embedding
  await runTestCase('PDFA-TC-04', 'PDF with missing/unembedded fonts (Standard 14 + descriptor without FontFile)', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('Standard 14 Helvetica unembedded text', { x: 72, y: 700, size: 12, font });
    attachEmbeddedFontToPage(doc, 0, 'BrokenDescriptorFont', false, false);
    const bytes = await doc.save();

    const res = await checkPdfAComplianceV2({ fileName: 'unembedded-fonts.pdf', bytes });
    const rep = res.details?.pdfaReport as PdfAValidationReportData;
    const fontCheck = getCheck(rep, 'font-embedding');
    assertCondition(fontCheck.status === 'FAIL', `Expected font-embedding FAIL, got ${fontCheck.status}`);
    assertCondition(rep.summaryFacts.unembeddedFontsCount === 2, `Expected 2 unembedded fonts, got ${rep.summaryFacts.unembeddedFontsCount}`);

    return `Caught ${rep.summaryFacts.unembeddedFontsCount} unembedded fonts -> FAIL`;
  });

  // 5. PDF with encryption (locked without password, unlocked with password, wrong password, corrupted)
  await runTestCase('PDFA-TC-05', 'Encrypted PDF & corrupted PDF safety handling', async () => {
    const encBytes = await createPasswordProtectedPdfFixture({
      userPassword: 'SecretPdfAPassword',
      pageText: 'Encrypted PDF/A violation test',
    });
    const encChecksum = computeFnv1aChecksumHex(encBytes);

    // 5a: Locked without password -> returns report flagging encryption FAIL & inner checks NOT_CHECKED
    const resLocked = await checkPdfAComplianceV2({ fileName: 'encrypted-locked.pdf', bytes: encBytes });
    assertCondition(resLocked.status === 'SUCCESS', `Expected structured report for locked encrypted PDF, got ${resLocked.status}`);
    const repLocked = resLocked.details?.pdfaReport as PdfAValidationReportData;
    assertCondition(repLocked.isEncrypted === true, 'Expected isEncrypted === true');
    assertCondition(repLocked.preflightStatus === 'PREFLIGHT_FAILED', 'Encrypted PDF must fail PDF/A preflight');
    assertCondition(getCheck(repLocked, 'encryption').status === 'FAIL', 'encryption check must FAIL');
    assertCondition(repLocked.counts.notChecked === 9, `Expected 9 NOT_CHECKED when locked without password, got ${repLocked.counts.notChecked}`);

    // 5b: Encrypted PDF opened with valid password -> inner checks run AND encryption still FAILS
    const resUnlocked = await executeInspectionAnalysisOperationV2({
      toolId: 'pdfa-validator',
      inputs: [{ fileName: 'encrypted-unlocked.pdf', bytes: encBytes, password: 'SecretPdfAPassword' }],
      options: { password: 'SecretPdfAPassword' },
    });
    assertCondition(resUnlocked.status === 'SUCCESS', 'Expected SUCCESS when valid password provided');
    assertCondition(computeFnv1aChecksumHex(encBytes) === encChecksum, 'Encrypted input bytes mutated');
    const repUnlocked = resUnlocked.details?.pdfaReport as PdfAValidationReportData;
    assertCondition(getCheck(repUnlocked, 'encryption').status === 'FAIL', 'Unlocked encrypted PDF must still FAIL encryption check');

    // 5c: Wrong password & corrupted bytes handled safely
    const resWrongPw = await checkPdfAComplianceV2(
      { fileName: 'encrypted.pdf', bytes: encBytes, password: 'Wrong' },
      { password: 'Wrong' }
    );
    assertCondition(resWrongPw.status === 'INCORRECT_PASSWORD', `Expected INCORRECT_PASSWORD, got ${resWrongPw.status}`);

    const resInvalid = await checkPdfAComplianceV2({ fileName: 'bad.pdf', bytes: createInvalidMagicBytesFixture() });
    assertCondition(resInvalid.status !== 'SUCCESS', 'Invalid magic bytes should fail safely');

    const resMalformed = await checkPdfAComplianceV2({
      fileName: 'corrupt.pdf',
      bytes: createMalformedPdfWithBrokenStructureFixture(),
    });
    assertCondition(resMalformed.status !== 'SUCCESS', 'Malformed xref PDF should fail safely');

    return `Locked->encryption FAIL + 9 NOT_CHECKED; Unlocked->encryption FAIL; WrongPW->INCORRECT_PASSWORD`;
  });

  // 6. PDF with JavaScript, prohibited interactive features, and embedded attachments
  await runTestCase('PDFA-TC-06', 'PDF with JavaScript, NeedAppearances, and embedded attachments', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);

    // Add PDF/A-1b identification
    const xmp = buildXmpPacket({ part: '1', conformance: 'B' });
    const xmpBytes = new TextEncoder().encode(xmp);
    doc.catalog.set(
      PDFName.of('Metadata'),
      doc.context.register(
        PDFRawStream.of(
          doc.context.obj({ Type: PDFName.of('Metadata'), Subtype: PDFName.of('XML'), Length: xmpBytes.byteLength }),
          xmpBytes
        )
      )
    );

    // Add OpenAction JavaScript
    doc.catalog.set(
      PDFName.of('OpenAction'),
      doc.context.obj({
        Type: PDFName.of('Action'),
        S: PDFName.of('JavaScript'),
        JS: PDFString.of('app.alert("hi");'),
      })
    );

    // Add AcroForm NeedAppearances: true
    doc.catalog.set(
      PDFName.of('AcroForm'),
      doc.context.obj({ NeedAppearances: PDFBool.True, Fields: [] })
    );

    // Add /Names/EmbeddedFiles attachment
    const attBytes = new TextEncoder().encode('attachment payload');
    const efStreamRef = doc.context.register(
      PDFRawStream.of(
        doc.context.obj({ Type: PDFName.of('EmbeddedFile'), Subtype: PDFName.of('text#2Fplain'), Length: attBytes.byteLength }),
        attBytes
      )
    );
    const filespecRef = doc.context.register(
      doc.context.obj({
        Type: PDFName.of('Filespec'),
        F: PDFString.of('notes.txt'),
        UF: PDFString.of('notes.txt'),
        EF: doc.context.obj({ F: efStreamRef, UF: efStreamRef }),
      })
    );
    const efNamesArr = PDFArray.withContext(doc.context);
    efNamesArr.push(PDFString.of('notes.txt'));
    efNamesArr.push(filespecRef);
    doc.catalog.set(
      PDFName.of('Names'),
      doc.context.obj({
        EmbeddedFiles: doc.context.obj({ Names: efNamesArr }),
      })
    );

    const bytes = await doc.save();
    const res = await checkPdfAComplianceV2({ fileName: 'js-and-attachments.pdf', bytes });
    const rep = res.details?.pdfaReport as PdfAValidationReportData;

    assertCondition(getCheck(rep, 'javascript-interactive').status === 'FAIL', 'JS + NeedAppearances must FAIL');
    assertCondition(rep.summaryFacts.hasJavaScript === true, 'Expected hasJavaScript === true');
    assertCondition(getCheck(rep, 'embedded-files').status === 'FAIL', 'Embedded file under PDF/A-1b must FAIL');
    assertCondition(rep.summaryFacts.embeddedFilesCount === 1, 'Expected embeddedFilesCount === 1');

    const activeSessions = pdfLifecycleManager.getActiveSessionCount();
    assertCondition(activeSessions === 0, `Expected 0 active sessions, got ${activeSessions}`);

    return `JS + NeedAppearances -> FAIL; 1 embedded file -> FAIL; activeSessions=${activeSessions}`;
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
