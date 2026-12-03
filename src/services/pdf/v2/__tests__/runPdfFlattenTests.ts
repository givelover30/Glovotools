import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  rgb,
} from '@cantoo/pdf-lib';
import { openManagedPdfDocument } from '../../pdfRuntime';
import { flattenPdfV2, type PdfFlattenDetails } from '../pdfFlattenEngine';
import {
  executePdfWorkspaceOperationV2,
  resolvePdfWorkspaceToolV2,
} from '../pdfWorkspaceIntegration';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

async function createTextFieldPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Base Document Searchable Heading', {
    x: 50,
    y: 740,
    size: 16,
    font,
    color: rgb(0, 0, 0),
  });

  const form = doc.getForm();
  const nameField = form.createTextField('ApplicantName');
  nameField.setText('Jane Doe');
  nameField.addToPage(page, { x: 50, y: 660, width: 260, height: 28 });

  const notesField = form.createTextField('DepartmentCode');
  notesField.setText('FIN-2026-FLATTEN');
  notesField.addToPage(page, { x: 50, y: 610, width: 200, height: 28 });

  return await doc.save();
}

async function createCheckboxAndRadioPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Consent & Plan Selection Form', {
    x: 50,
    y: 740,
    size: 15,
    font,
    color: rgb(0, 0, 0),
  });

  const form = doc.getForm();
  const agreeBox = form.createCheckBox('AgreeTerms');
  agreeBox.check();
  agreeBox.addToPage(page, { x: 50, y: 680, width: 20, height: 20 });

  const optOutBox = form.createCheckBox('OptOutMarketing');
  optOutBox.addToPage(page, { x: 50, y: 640, width: 20, height: 20 });

  const planRadio = form.createRadioGroup('PlanTier');
  planRadio.addOptionToPage('Standard', page, { x: 50, y: 580, width: 18, height: 18 });
  planRadio.addOptionToPage('Enterprise', page, { x: 140, y: 580, width: 18, height: 18 });
  planRadio.select('Enterprise');

  return await doc.save();
}

async function createDropdownAndListPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595.28, 841.89]);
  page.drawText('Region & Currency Selection', {
    x: 50,
    y: 780,
    size: 15,
    font,
    color: rgb(0, 0, 0),
  });

  const form = doc.getForm();
  const country = form.createDropdown('CountrySelect');
  country.setOptions(['United States', 'Canada', 'Spain', 'Japan']);
  country.select('Spain');
  country.addToPage(page, { x: 50, y: 700, width: 220, height: 28 });

  const currencies = form.createOptionList('AllowedCurrencies');
  currencies.setOptions(['USD', 'EUR', 'GBP', 'JPY']);
  currencies.select('EUR');
  currencies.addToPage(page, { x: 50, y: 590, width: 140, height: 80 });

  return await doc.save();
}

async function createAnnotatedPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Reviewed Contract Clause 4.2', {
    x: 50,
    y: 720,
    size: 14,
    font,
    color: rgb(0, 0, 0),
  });

  const highlightDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Highlight'),
    Rect: [48, 715, 250, 738],
    C: [1, 0.92, 0.2],
    CA: 0.4,
    Contents: PDFString.of('Important payment deadline'),
  });
  const freeTextDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('FreeText'),
    Rect: [50, 640, 290, 680],
    C: [0.2, 0.4, 0.85],
    Contents: PDFString.of('Approved by Legal Team'),
  });
  const squareDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Square'),
    Rect: [50, 560, 180, 610],
    C: [0.85, 0.15, 0.15],
  });
  // Unsupported /Link annotation to ensure it is preserved rather than silently dropped
  const linkDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Link'),
    Rect: [50, 500, 220, 520],
    A: doc.context.obj({
      S: PDFName.of('URI'),
      URI: PDFString.of('https://example.com/terms'),
    }),
  });

  const annotsArr = doc.context.obj([
    doc.context.register(highlightDict),
    doc.context.register(freeTextDict),
    doc.context.register(squareDict),
    doc.context.register(linkDict),
  ]);
  page.node.set(PDFName.of('Annots'), annotsArr);

  return await doc.save();
}

async function createSignatureAppearancePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Signed Agreement Document', {
    x: 50,
    y: 740,
    size: 16,
    font,
    color: rgb(0, 0, 0),
  });

  // Create a signature appearance Form XObject stream
  const apStream = doc.context.flateStream(
    'q 0.94 0.97 1 rg 0 0 220 50 re f 0.2 0.35 0.6 RG 1 w 0.5 0.5 219 49 re S Q',
    {
      Type: PDFName.of('XObject'),
      Subtype: PDFName.of('Form'),
      BBox: [0, 0, 220, 50],
    }
  );
  const apRef = doc.context.register(apStream);

  const vDict = doc.context.obj({
    Type: PDFName.of('Sig'),
    Filter: PDFName.of('Adobe.PPKLite'),
    SubFilter: PDFName.of('adbe.pkcs7.detached'),
    Name: PDFString.of('Alice Signer'),
    Reason: PDFString.of('Final executive approval'),
  });

  const sigFieldDict = doc.context.obj({
    FT: PDFName.of('Sig'),
    Subtype: PDFName.of('Widget'),
    T: PDFString.of('ExecutiveSignature'),
    Rect: [50, 620, 270, 670],
    P: page.ref,
    V: doc.context.register(vDict),
    AP: doc.context.obj({ N: apRef }),
    F: 4,
  });
  const sigRef = doc.context.register(sigFieldDict);

  page.node.set(PDFName.of('Annots'), doc.context.obj([sigRef]));

  const acroForm = doc.context.obj({
    Fields: [sigRef],
    SigFlags: 3,
  });
  doc.catalog.set(PDFName.of('AcroForm'), doc.context.register(acroForm));

  return await doc.save();
}

async function createPureDynamicXfaPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([612, 792]);
  const xfaStream = doc.context.flateStream('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"></xdp:xdp>');
  const acroForm = doc.context.obj({
    Fields: [],
    XFA: doc.context.register(xfaStream),
  });
  doc.catalog.set(PDFName.of('AcroForm'), doc.context.register(acroForm));
  return await doc.save();
}

async function createHybridXfaPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Hybrid XFA Static Fallback Body', { x: 50, y: 740, size: 14, font });

  const form = doc.getForm();
  const tf = form.createTextField('FallbackField');
  tf.setText('HybridValue');
  tf.addToPage(page, { x: 50, y: 660, width: 200, height: 28 });

  const acroForm = doc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
  assert(Boolean(acroForm), 'AcroForm dictionary should exist for hybrid XFA fixture');
  const xfaStream = doc.context.flateStream('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"></xdp:xdp>');
  acroForm!.set(PDFName.of('XFA'), doc.context.register(xfaStream));
  (doc as unknown as { preserveXFA: boolean }).preserveXFA = true;

  return await doc.save();
}

async function runPdfFlattenTests(): Promise<void> {
  console.log('=== PDF-08: PDF Flatten Focused Verification Suite ===');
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

  // TC-01: Text fields + PDF.js text/value/dimensions verification
  await runCase('TC-01 — Flatten PDF containing interactive text fields', async () => {
    const bytes = await createTextFieldPdf();
    const res = await flattenPdfV2(
      { fileName: 'text-form.pdf', bytes },
      { flattenTextFields: true }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), `Expected SUCCESS, got ${res.status}: ${res.summary}`);
    const details = res.details?.flatten as PdfFlattenDetails;
    assert(details.counts.flattenedTextFields === 2, `Expected 2 flattened text fields, got ${details.counts.flattenedTextFields}`);
    assert(details.reopenVerification.remainingInteractiveFieldsCount === 0, 'Expected 0 remaining interactive fields');
    assert(details.reopenVerification.dimensionsPreserved, 'Expected page dimensions to be preserved');

    // Inspect reopened PDF in PDF.js for visible flattened value + preserved base text
    const session = await openManagedPdfDocument(res.outputBytes!);
    try {
      const page = await session.pdfDoc.getPage(1);
      const tc = await page.getTextContent();
      const extracted = (tc.items as Array<{ str?: string }>).map((i) => i.str || '').join(' ');
      const annots = await page.getAnnotations();
      assert(extracted.includes('Base Document Searchable Heading'), 'Base searchable text should remain intact');
      assert(extracted.includes('Jane Doe') && extracted.includes('FIN-2026-FLATTEN'), `Expected flattened field values in text/appearance stream, got: ${extracted}`);
      assert(annots.length === 0, `Expected 0 remaining annotations in PDF.js, got ${annots.length}`);
    } finally {
      await session.dispose();
    }
  });

  // TC-02: Checkboxes and radio buttons
  await runCase('TC-02 — Flatten PDF containing checkboxes and radio buttons', async () => {
    const bytes = await createCheckboxAndRadioPdf();
    const res = await flattenPdfV2(
      { fileName: 'checks-radios.pdf', bytes },
      { flattenCheckboxesAndRadios: true }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), `Expected SUCCESS, got ${res.status}`);
    const details = res.details?.flatten as PdfFlattenDetails;
    assert(details.counts.flattenedCheckboxes === 2, `Expected 2 checkboxes, got ${details.counts.flattenedCheckboxes}`);
    assert(details.counts.flattenedRadioGroups === 1, `Expected 1 radio group, got ${details.counts.flattenedRadioGroups}`);
    assert(details.reopenVerification.remainingInteractiveFieldsCount === 0, 'Expected 0 interactive fields remaining');

    const reopened = await PDFDocument.load(res.outputBytes!);
    assert(reopened.getForm().getFields().length === 0, 'Reopened AcroForm must contain 0 interactive fields');
    const opsSession = await openManagedPdfDocument(res.outputBytes!);
    try {
      const page = await opsSession.pdfDoc.getPage(1);
      const opList = await page.getOperatorList();
      const annots = await page.getAnnotations();
      assert(opList.fnArray.length > 10, 'Expected permanent drawing operators on page');
      assert(annots.length === 0, 'Expected 0 interactive widget annotations');
    } finally {
      await opsSession.dispose();
    }
  });

  // TC-03: Dropdown and option list fields
  await runCase('TC-03 — Flatten PDF containing dropdown and list fields', async () => {
    const bytes = await createDropdownAndListPdf();
    const res = await flattenPdfV2(
      { fileName: 'dropdowns.pdf', bytes },
      { flattenDropdownsAndLists: true }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), `Expected SUCCESS, got ${res.status}`);
    const details = res.details?.flatten as PdfFlattenDetails;
    assert(details.counts.flattenedDropdowns === 1, `Expected 1 dropdown flattened, got ${details.counts.flattenedDropdowns}`);
    assert(details.counts.flattenedOptionLists === 1, `Expected 1 option list flattened, got ${details.counts.flattenedOptionLists}`);
    assert(details.reopenVerification.remainingInteractiveFieldsCount === 0, 'Expected 0 interactive fields remaining');

    const session = await openManagedPdfDocument(res.outputBytes!);
    try {
      const page = await session.pdfDoc.getPage(1);
      const tc = await page.getTextContent();
      const text = (tc.items as Array<{ str?: string }>).map((i) => i.str || '').join(' ');
      assert(text.includes('Spain'), `Expected selected dropdown option 'Spain' in visible flattened content, got: ${text}`);
      assert((await page.getAnnotations()).length === 0, 'Expected dropdown/list widgets removed from page annotations');
    } finally {
      await session.dispose();
    }
  });

  // TC-04: Annotations (Highlight, FreeText, Square) + honest preservation of unsupported /Link
  await runCase('TC-04 — Flatten supported annotations while preserving unsupported /Link', async () => {
    const bytes = await createAnnotatedPdf();
    const res = await flattenPdfV2(
      { fileName: 'annotated.pdf', bytes },
      { flattenAnnotations: true }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), `Expected SUCCESS, got ${res.status}`);
    const details = res.details?.flatten as PdfFlattenDetails;
    assert(details.counts.flattenedAnnotations === 3, `Expected 3 flattened annotations, got ${details.counts.flattenedAnnotations}`);
    assert(details.counts.preservedAnnotationsCount === 1, `Expected 1 preserved /Link annotation, got ${details.counts.preservedAnnotationsCount}`);
    assert(
      details.unsupportedElements.some((u) => u.subtype === 'Link'),
      'Expected unsupported /Link annotation to be explicitly disclosed'
    );

    const session = await openManagedPdfDocument(res.outputBytes!);
    try {
      const page = await session.pdfDoc.getPage(1);
      const tc = await page.getTextContent();
      const text = (tc.items as Array<{ str?: string }>).map((i) => i.str || '').join(' ');
      const annots = await page.getAnnotations();
      assert(text.includes('Approved by Legal Team'), `Expected FreeText contents baked into page text, got: ${text}`);
      assert(annots.length === 1 && annots[0].subtype === 'Link', `Expected only preserved Link annotation, got ${annots.length}`);
    } finally {
      await session.dispose();
    }
  });

  // TC-05: Digital signature appearances + mandatory cryptographic validity warning
  await runCase('TC-05 — Flatten digital signature appearance with explicit validity warning', async () => {
    const bytes = await createSignatureAppearancePdf();
    const res = await flattenPdfV2(
      { fileName: 'signed.pdf', bytes },
      { flattenSignatureAppearances: true }
    );
    assert(res.status === 'SUCCESS' && Boolean(res.outputBytes), `Expected SUCCESS, got ${res.status}`);
    const details = res.details?.flatten as PdfFlattenDetails;
    assert(details.signatures.detectedCount === 1, 'Expected 1 detected signature field');
    assert(details.signatures.flattenedCount === 1, 'Expected 1 flattened signature appearance');
    assert(details.signatures.cryptographicValidityWarningIssued, 'Expected cryptographic validity warning flag');
    assert(
      res.warnings.some((w) => w.toLowerCase().includes('signature') && w.toLowerCase().includes('not preserved')),
      'Expected prominent warning that digital signature cryptographic validity is NOT preserved'
    );
    assert(details.reopenVerification.remainingInteractiveFieldsCount === 0, 'Expected signature field removed after flattening');
  });

  // TC-06: XFA forms detection (pure dynamic XFA rejection + hybrid XFA disclosure)
  await runCase('TC-06 — Detect pure and hybrid Adobe XFA forms cleanly', async () => {
    const pureXfaBytes = await createPureDynamicXfaPdf();
    const pureRes = await flattenPdfV2({ fileName: 'pure-xfa.pdf', bytes: pureXfaBytes });
    assert(
      pureRes.status === 'UNSUPPORTED_OPERATION' && pureRes.error?.code === 'ERR_XFA_UNSUPPORTED',
      `Expected ERR_XFA_UNSUPPORTED for pure XFA, got ${pureRes.status} (${pureRes.error?.code})`
    );

    const hybridXfaBytes = await createHybridXfaPdf();
    const hybridRes = await flattenPdfV2({ fileName: 'hybrid-xfa.pdf', bytes: hybridXfaBytes });
    assert(hybridRes.status === 'SUCCESS', `Expected SUCCESS with XFA warning for hybrid XFA, got ${hybridRes.status}`);
    const details = hybridRes.details?.flatten as PdfFlattenDetails;
    assert(details.xfa.detected && details.xfa.mode === 'hybrid-acroform-xfa', 'Expected hybrid XFA detection metadata');
    assert(
      hybridRes.warnings.some((w) => w.toLowerCase().includes('xfa')),
      'Expected explicit XFA unsupported warning on hybrid PDF'
    );
    assert(details.counts.flattenedTextFields === 1, 'Expected static AcroForm fallback field to flatten');
  });

  // TC-07: Exported PDF reopens cleanly, selective preservation works, and non-interactive guarantee holds
  await runCase('TC-07 — Selective flattening + independent reopen confirmation', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('Selective Flatten Header', { x: 50, y: 740, size: 14, font });
    const form = doc.getForm();
    const tf = form.createTextField('KeepOrFlattenText');
    tf.setText('StaticNow');
    tf.addToPage(page, { x: 50, y: 660, width: 180, height: 26 });
    const cb = form.createCheckBox('KeepInteractiveCheck');
    cb.check();
    cb.addToPage(page, { x: 50, y: 610, width: 20, height: 20 });
    const bytes = await doc.save();

    // Flatten ONLY text fields; preserve checkboxes
    const selectiveRes = await flattenPdfV2(
      { fileName: 'selective.pdf', bytes },
      { flattenTextFields: true, flattenCheckboxesAndRadios: false }
    );
    assert(selectiveRes.status === 'SUCCESS' && Boolean(selectiveRes.outputBytes), 'Selective flatten failed');
    const reopened = await PDFDocument.load(selectiveRes.outputBytes!);
    const remainingFields = reopened.getForm().getFields();
    assert(remainingFields.length === 1, `Expected 1 preserved checkbox field, got ${remainingFields.length}`);
    assert(remainingFields[0].getName() === 'KeepInteractiveCheck', 'Expected KeepInteractiveCheck to remain interactive');
    const selectiveDetails = selectiveRes.details?.flatten as PdfFlattenDetails;
    assert(
      selectiveDetails?.reopenVerification?.verifiedWithPdfJs === true,
      'Expected PDF.js reopen verification to pass'
    );
  });

  // TC-08: Workspace routing + original uploaded bytes unchanged
  await runCase('TC-08 — Workspace routing and original input bytes immutability', async () => {
    const resolved = resolvePdfWorkspaceToolV2('pdf-flatten');
    assert(resolved.supported && resolved.canonicalId === 'pdf-flatten', 'Registry resolution for pdf-flatten failed');
    const aliasResolved = resolvePdfWorkspaceToolV2('flatten-pdf');
    assert(aliasResolved.supported && aliasResolved.canonicalId === 'pdf-flatten', 'Alias resolution for flatten-pdf failed');

    const inputBytes = await createTextFieldPdf();
    const snapshot = new Uint8Array(inputBytes);

    const wsRes = await executePdfWorkspaceOperationV2({
      toolId: 'pdf-flatten',
      inputs: [{ fileName: 'original-upload.pdf', bytes: inputBytes }],
      options: { flattenAll: true },
    });

    assert(wsRes.status === 'SUCCESS' && Boolean(wsRes.primaryOutput), `Workspace execution failed: ${wsRes.summary}`);
    assert(wsRes.primaryOutput!.fileName === 'original-upload_flattened.pdf', `Unexpected output filename: ${wsRes.primaryOutput!.fileName}`);
    assert(
      inputBytes.length === snapshot.length && inputBytes.every((b, idx) => b === snapshot[idx]),
      'Original uploaded bytes were modified during execution!'
    );
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

void runPdfFlattenTests();
