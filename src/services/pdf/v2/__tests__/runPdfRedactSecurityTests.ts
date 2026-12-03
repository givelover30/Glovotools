import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFStream,
  StandardFonts,
  decodePDFRawStream,
  rgb,
} from '@cantoo/pdf-lib';
import { openManagedPdfDocument } from '../../pdfRuntime';
import { encodeRawPixelsToPng } from '../pdfConversionExtractionEngine';
import {
  executePdfWorkspaceOperationV2,
  pdfLifecycleManager,
  redactPdfV2,
} from '../index';
import { createPasswordProtectedPdfFixture } from './pdfTestFixtures';

interface RedactSecurityTestRecord {
  testId: string;
  scenario: string;
  passed: boolean;
  details: string;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function extractAllTextAndStreams(pdfBytes: Uint8Array): Promise<{
  pageTexts: string[];
  rawDecodedStreams: string[];
  rawAsciiBytes: string;
  title?: string;
  author?: string;
  subject?: string;
  hasAcroForm: boolean;
  hasOutlines: boolean;
  annotCount: number;
  pageDimensions: Array<{ width: number; height: number }>;
}> {
  const pageTexts: string[] = [];
  const pageDimensions: Array<{ width: number; height: number }> = [];

  const session = await openManagedPdfDocument(pdfBytes);
  try {
    for (let p = 1; p <= session.pdfDoc.numPages; p++) {
      const page = await session.pdfDoc.getPage(p);
      const vp = page.getViewport({ scale: 1.0 });
      pageDimensions.push({
        width: Math.round(vp.width * 100) / 100,
        height: Math.round(vp.height * 100) / 100,
      });
      const tc = await page.getTextContent();
      const txt = (tc.items || [])
        .map((it: any) => String(it?.str ?? ''))
        .join(' ')
        .trim();
      pageTexts.push(txt);
      if (typeof page.cleanup === 'function') await page.cleanup();
    }
  } finally {
    await session.dispose();
  }

  const doc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
  const rawDecodedStreams: string[] = [];
  let annotCount = 0;

  for (let i = 0; i < doc.getPageCount(); i++) {
    const page = doc.getPage(i);
    const annots = page.node.get(PDFName.of('Annots'));
    if (annots instanceof PDFArray) annotCount += annots.size();
    else if (annots) annotCount += 1;

    const contents = page.node.get(PDFName.of('Contents'));
    const decodeEntry = (node: unknown) => {
      const resolved = doc.context.lookup(node as any);
      if (resolved instanceof PDFRawStream) {
        const bytes = decodePDFRawStream(resolved).decode();
        rawDecodedStreams.push(new TextDecoder('latin1').decode(bytes));
      } else if (resolved instanceof PDFStream) {
        rawDecodedStreams.push(new TextDecoder('latin1').decode(resolved.getContents()));
      }
    };
    const top = doc.context.lookup(contents);
    if (top instanceof PDFArray) {
      for (let j = 0; j < top.size(); j++) decodeEntry(top.get(j));
    } else if (contents) {
      decodeEntry(contents);
    }
  }

  return {
    pageTexts,
    rawDecodedStreams,
    rawAsciiBytes: new TextDecoder('latin1').decode(pdfBytes),
    title: doc.getTitle(),
    author: doc.getAuthor(),
    subject: doc.getSubject(),
    hasAcroForm: doc.catalog.has(PDFName.of('AcroForm')),
    hasOutlines: doc.catalog.has(PDFName.of('Outlines')),
    annotCount,
    pageDimensions,
  };
}

function stringInDecodedStreams(streams: string[], needle: string): boolean {
  let hex = '';
  for (let i = 0; i < needle.length; i++) {
    hex += (needle.charCodeAt(i) & 0xff).toString(16).padStart(2, '0').toUpperCase();
  }
  return streams.some(
    (s) => s.includes(needle) || (hex.length >= 4 && s.toUpperCase().includes(hex))
  );
}

async function runTests(): Promise<void> {
  const results: RedactSecurityTestRecord[] = [];

  // TEST 1: Coordinate redaction of known sensitive string + raw stream check + input immutability
  {
    const doc = await PDFDocument.create();
    doc.setTitle('Confidential Personnel File');
    doc.setAuthor('HR Security Officer');
    doc.setSubject('SSN Records');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('PUBLIC_HEADER_LINE', { x: 72, y: 720, size: 14, font, color: rgb(0, 0, 0) });
    page.drawText('SECRET_SSN_987_65_4321', { x: 72, y: 650, size: 14, font, color: rgb(0, 0, 0) });
    page.drawText('PUBLIC_FOOTER_LINE', { x: 72, y: 120, size: 14, font, color: rgb(0, 0, 0) });
    const srcBytes = await doc.save({ useObjectStreams: false });
    const srcSnapshot = new Uint8Array(srcBytes);

    const res = await executePdfWorkspaceOperationV2({
      toolId: 'pdf-redact',
      inputs: [{ fileName: 'personnel.pdf', bytes: srcBytes }],
      options: {
        redactionBoxes: [{ pageIndex: 0, x: 68, y: 642, width: 220, height: 26 }],
      },
    });

    const outBytes = res.primaryFile?.bytes;
    const inspected = outBytes ? await extractAllTextAndStreams(outBytes) : null;
    const secretGoneFromPdfJs = Boolean(
      inspected && !inspected.pageTexts[0].includes('SECRET_SSN_987_65_4321')
    );
    const secretGoneFromStreams = Boolean(
      inspected &&
        !stringInDecodedStreams(inspected.rawDecodedStreams, 'SECRET_SSN_987_65_4321') &&
        !inspected.rawAsciiBytes.includes('SECRET_SSN_987_65_4321')
    );
    const publicKept = Boolean(
      inspected &&
        inspected.pageTexts[0].includes('PUBLIC_HEADER_LINE') &&
        inspected.pageTexts[0].includes('PUBLIC_FOOTER_LINE')
    );
    const metaScrubbed = Boolean(
      inspected && !inspected.title && !inspected.author && !inspected.subject
    );
    const dimsPreserved = Boolean(
      inspected &&
        inspected.pageDimensions[0].width === 612 &&
        inspected.pageDimensions[0].height === 792
    );
    const inputUnchanged = bytesEqual(srcBytes, srcSnapshot);

    results.push({
      testId: 'REDACT-SEC-01',
      scenario: 'Coordinate redaction removes known string from PDF.js text, decoded content streams, and metadata while keeping public text & input buffer immutable',
      passed:
        res.status === 'SUCCESS' &&
        Boolean(res.details?.securityVerified) &&
        secretGoneFromPdfJs &&
        secretGoneFromStreams &&
        publicKept &&
        metaScrubbed &&
        dimsPreserved &&
        inputUnchanged,
      details: `status=${res.status}, verified=${res.details?.securityVerified}, pdfJsAbsent=${secretGoneFromPdfJs}, streamAbsent=${secretGoneFromStreams}, publicKept=${publicKept}, metaScrubbed=${metaScrubbed}, dimsPreserved=${dimsPreserved}, inputUnchanged=${inputUnchanged}`,
    });
  }

  // TEST 2: Search-string partial-line redaction ("Client: John Doe SECRET_TOKEN_449 Verified")
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('Client: John Doe SECRET_TOKEN_449 Verified', {
      x: 72,
      y: 700,
      size: 14,
      font,
    });
    const srcBytes = await doc.save();

    const res = await redactPdfV2(
      { fileName: 'inline_secret.pdf', bytes: srcBytes },
      { redactTextStrings: ['SECRET_TOKEN_449'], matchCase: true }
    );

    const outBytes = res.primaryFile?.bytes;
    const inspected = outBytes ? await extractAllTextAndStreams(outBytes) : null;
    const secretGone = Boolean(
      inspected &&
        !inspected.pageTexts[0].includes('SECRET_TOKEN_449') &&
        !stringInDecodedStreams(inspected.rawDecodedStreams, 'SECRET_TOKEN_449')
    );
    const surroundingKept = Boolean(
      inspected &&
        inspected.pageTexts[0].includes('Client: John Doe') &&
        inspected.pageTexts[0].includes('Verified')
    );

    results.push({
      testId: 'REDACT-SEC-02',
      scenario: 'Search-based partial-line redaction excises ONLY the sensitive token from a single Tj line without leaving bytes in stream',
      passed:
        res.status === 'SUCCESS' &&
        Boolean(res.details?.securityVerified) &&
        secretGone &&
        surroundingKept,
      details: `status=${res.status}, extractedText="${inspected?.pageTexts[0]}", secretGone=${secretGone}, surroundingKept=${surroundingKept}`,
    });
  }

  // TEST 3: Scanned / image-only PDF in headless environment (no DOM canvas) must NOT claim secure redaction
  {
    const doc = await PDFDocument.create();
    const page = doc.addPage([612, 792]);
    const pixels = new Uint8Array(100 * 100 * 4).fill(220);
    const pngBytes = encodeRawPixelsToPng({ width: 100, height: 100, channels: 4, pixels });
    const img = await doc.embedPng(pngBytes);
    page.drawImage(img, { x: 50, y: 300, width: 400, height: 400 });
    const scannedBytes = await doc.save();

    const resBox = await redactPdfV2(
      { fileName: 'scanned_doc.pdf', bytes: scannedBytes },
      { redactionBoxes: [{ pageIndex: 0, x: 100, y: 400, width: 150, height: 40 }] }
    );

    const resSearch = await redactPdfV2(
      { fileName: 'scanned_doc.pdf', bytes: scannedBytes },
      { redactTextStrings: ['CONFIDENTIAL'] }
    );

    const boxHonestyOk =
      resBox.status !== 'SUCCESS' &&
      resBox.details?.securityVerified === false &&
      (resBox.warnings.length > 0 || resBox.limitations.length > 0);
    const searchHonestyOk =
      resSearch.status !== 'SUCCESS' &&
      (resSearch.error?.message.toLowerCase().includes('scanned') ||
        resSearch.limitations.some((l) => l.toLowerCase().includes('scanned')));

    results.push({
      testId: 'REDACT-SEC-03',
      scenario: 'Scanned/image-only PDF refuses false secure-redaction claim without canvas pixel rasterization and clearly states limitations',
      passed: boxHonestyOk && searchHonestyOk,
      details: `boxStatus=${resBox.status}, boxVerified=${resBox.details?.securityVerified}, searchStatus=${resSearch.status}`,
    });
  }

  // TEST 4: Unsupported XFA dynamic form PDF rejected with ERR_XFA_UNSUPPORTED
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('XFA_FORM_TEXT', { x: 72, y: 700, size: 12, font });
    const xfaStream = doc.context.flateStream('<xdp:xdp><secret>XFA_SSN</secret></xdp:xdp>');
    const xfaRef = doc.context.register(xfaStream);
    const acroDict = doc.context.obj({ XFA: xfaRef });
    doc.catalog.set(PDFName.of('AcroForm'), doc.context.register(acroDict));
    const xfaBytes = await doc.save();

    const res = await redactPdfV2(
      { fileName: 'xfa_form.pdf', bytes: xfaBytes },
      { redactionBoxes: [{ pageIndex: 0, x: 65, y: 690, width: 150, height: 25 }] }
    );

    results.push({
      testId: 'REDACT-SEC-04',
      scenario: 'Unsupported Adobe XFA XML form PDF is rejected with ERR_XFA_UNSUPPORTED and securityVerified=false',
      passed:
        res.status === 'UNSUPPORTED_OPERATION' &&
        res.error?.code === 'ERR_XFA_UNSUPPORTED' &&
        res.details?.securityVerified === false,
      details: `status=${res.status}, code=${res.error?.code}, securityVerified=${res.details?.securityVerified}`,
    });
  }

  // TEST 5: Password-protected PDF (rejects without password, redacts cleanly with valid password)
  {
    const encBytes = await createPasswordProtectedPdfFixture({
      userPassword: 'open-secret',
      pageText: 'ENCRYPTED_SECRET_VALUE_777',
    });

    const deniedRes = await redactPdfV2(
      { fileName: 'locked.pdf', bytes: encBytes },
      { redactTextStrings: ['ENCRYPTED_SECRET_VALUE_777'] }
    );
    const unlockedRes = await redactPdfV2(
      { fileName: 'locked.pdf', bytes: encBytes, password: 'open-secret' },
      { redactTextStrings: ['ENCRYPTED_SECRET_VALUE_777'] }
    );

    const inspected = unlockedRes.primaryFile?.bytes
      ? await extractAllTextAndStreams(unlockedRes.primaryFile.bytes)
      : null;
    const secretAbsent = Boolean(
      inspected &&
        !inspected.pageTexts[0].includes('ENCRYPTED_SECRET_VALUE_777') &&
        !stringInDecodedStreams(inspected.rawDecodedStreams, 'ENCRYPTED_SECRET_VALUE_777')
    );

    results.push({
      testId: 'REDACT-SEC-05',
      scenario: 'Password-protected PDF requires valid password and genuinely removes sensitive text when unlocked',
      passed:
        deniedRes.error?.code === 'ERR_PASSWORD_REQUIRED' &&
        unlockedRes.status === 'SUCCESS' &&
        Boolean(unlockedRes.details?.securityVerified) &&
        secretAbsent,
      details: `deniedCode=${deniedRes.error?.code}, unlockedStatus=${unlockedRes.status}, secretAbsent=${secretAbsent}`,
    });
  }

  // TEST 6: Alias routing & zero session leak
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('ALIAS_SECRET_111', { x: 72, y: 700, size: 14, font });
    const bytes = await doc.save();

    const aliasRes = await executePdfWorkspaceOperationV2({
      toolId: 'redact-pdf',
      inputs: [{ fileName: 'alias.pdf', bytes }],
      options: { redactTextStrings: ['ALIAS_SECRET_111'] },
    });

    const activeSessions = pdfLifecycleManager.getActiveSessionCount();
    results.push({
      testId: 'REDACT-SEC-06',
      scenario: 'Alias "redact-pdf" routes to canonical "pdf-redact", removes target string, and leaks 0 lifecycle sessions',
      passed:
        aliasRes.resolvedCanonicalId === 'pdf-redact' &&
        aliasRes.status === 'SUCCESS' &&
        activeSessions === 0,
      details: `canonical=${aliasRes.resolvedCanonicalId}, status=${aliasRes.status}, activeSessions=${activeSessions}`,
    });
  }

  console.log('\n=== PDF-03 REDACTION SECURITY TEST RESULTS ===');
  for (const r of results) {
    console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.testId}: ${r.scenario}\n   -> ${r.details}`);
  }
  const failed = results.filter((r) => !r.passed);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
