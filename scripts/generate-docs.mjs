import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const BRAND = 'Oliter Energy Technology';
const BRAND_LINE_1 = 'OLITER';
const BRAND_LINE_2 = 'ENERGY TECHNOLOGY';
const DEEP = '#06332b';
const BRAND_GREEN = '#0b4a3f';
const ACCENT = '#129a7c';
const ACCENT_SOFT = '#8fe0cd';
const LIGHT = '#eef5f2';
const SLATE = '#475569';
const OUT = 'public/docs';
fs.mkdirSync(OUT, { recursive: true });

const ascii = (value) =>
  String(value)
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/×/g, 'x')
    .replace(/±/g, '+/-')
    .replace(/°C/g, ' deg C')
    .replace(/°/g, ' deg C')
    .replace(/Ω/g, 'ohm')
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7E]/g, '');

function drawHeader(doc, label, title) {
  doc.rect(0, 0, doc.page.width, 92).fill(BRAND_GREEN);
  doc.rect(0, 92, doc.page.width, 4).fill(ACCENT);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text(BRAND_LINE_1, 50, 26, { characterSpacing: 3 });
  doc.fillColor(ACCENT_SOFT).font('Helvetica-Bold').fontSize(7).text(BRAND_LINE_2, 52, 52, { characterSpacing: 2.6 });
  doc.fillColor('#cfe6dd').font('Helvetica').fontSize(8.5).text(label, 50, 27, { width: doc.page.width - 100, align: 'right' });
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text(ascii(title), 50, 118, { width: doc.page.width - 100, lineGap: 2 });
  doc.y = Math.max(doc.y, 150) + 12;
}

function addFooters(doc, note) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const y = doc.page.height - 66;
    doc.moveTo(50, y).lineTo(doc.page.width - 50, y).strokeColor('#cbd5d1').lineWidth(0.6).stroke();
    doc.fillColor('#64748b').font('Helvetica').fontSize(7.5).text(`${BRAND}  |  ${note}`, 50, y + 6, { width: doc.page.width - 170, lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, doc.page.width - 120, y + 6, { width: 70, align: 'right', lineBreak: false });
  }
}

function ensure(doc, needed) {
  if (doc.y + needed > doc.page.height - 70) doc.addPage();
}

function sectionTitle(doc, text) {
  ensure(doc, 34);
  doc.moveDown(0.5);
  doc.fillColor(DEEP).font('Helvetica-Bold').fontSize(12.5).text(ascii(text), 50);
  doc.moveDown(0.35);
}

function paragraph(doc, text, size = 9.5) {
  ensure(doc, 26);
  doc.fillColor(SLATE).font('Helvetica').fontSize(size).text(ascii(text), 50, doc.y, {
    width: doc.page.width - 100,
    lineGap: 3,
    align: 'left',
  });
}

function table(doc, headers, rows, widths, options = {}) {
  const x0 = 50;
  const fontSize = options.fontSize ?? 8.6;
  const drawRow = (cells, isHeader, shade) => {
    const pad = 6;
    doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize);
    let rowH = 18;
    cells.forEach((cell, i) => {
      const h = doc.heightOfString(ascii(cell), { width: widths[i] - pad * 2, lineGap: 1.5 });
      rowH = Math.max(rowH, h + pad * 2);
    });
    ensure(doc, rowH);
    const y = doc.y;
    let x = x0;
    cells.forEach((cell, i) => {
      const fill = isHeader ? BRAND_GREEN : shade ? LIGHT : '#ffffff';
      doc.rect(x, y, widths[i], rowH).fill(fill);
      doc.rect(x, y, widths[i], rowH).strokeColor('#d3e0db').lineWidth(0.5).stroke();
      doc
        .fillColor(isHeader ? '#ffffff' : SLATE)
        .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
        .text(ascii(cell), x + pad, y + pad, { width: widths[i] - pad * 2, lineGap: 1.5 });
      x += widths[i];
    });
    doc.y = y + rowH;
  };
  drawRow(headers, true, false);
  rows.forEach((row, idx) => drawRow(row, false, idx % 2 === 1));
  doc.moveDown(0.8);
}

function bulletList(doc, items) {
  items.forEach((item) => {
    ensure(doc, 26);
    const y = doc.y;
    doc.circle(54, y + 4.5, 1.8).fill(ACCENT);
    doc.fillColor(SLATE).font('Helvetica').fontSize(9.5).text(ascii(item), 64, y, {
      width: doc.page.width - 114,
      lineGap: 3,
    });
    doc.y += 4;
  });
}

function newDoc() {
  return new PDFDocument({ size: 'A4', margin: 50, bufferPages: true, autoFirstPage: true });
}

function save(doc, filename) {
  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(path.join(OUT, filename));
    doc.pipe(stream);
    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

// ---------- Product datasheets ----------
const productDir = 'src/content/products';
const products = fs
  .readdirSync(productDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(productDir, f), 'utf8')))
  .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));

for (const p of products) {
  const doc = newDoc();
  const category = p.category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  drawHeader(doc, 'TECHNICAL DATASHEET', p.title);
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(8.5).text(category.toUpperCase(), 50, doc.y, { characterSpacing: 1.2 });
  doc.moveDown(0.45);
  paragraph(doc, p.summary);

  sectionTitle(doc, 'Technical specifications');
  table(doc, ['Parameter', 'Value'], p.specs.map((s) => [s.label, s.value]), [190, 305]);

  if (p.highlights?.length) {
    sectionTitle(doc, 'Key features');
    bulletList(doc, p.highlights);
  }

  if (p.applications?.length) {
    sectionTitle(doc, 'Typical applications');
    bulletList(doc, p.applications);
  }

  if (p.faq?.length) {
    sectionTitle(doc, 'Selection notes');
    p.faq.slice(0, 2).forEach((f) => {
      ensure(doc, 60);
      doc.fillColor(DEEP).font('Helvetica-Bold').fontSize(9.3).text(ascii(f.question), 50, doc.y, { width: doc.page.width - 100 });
      doc.moveDown(0.2);
      paragraph(doc, f.answer, 8.8);
      doc.moveDown(0.5);
    });
  }

  sectionTitle(doc, 'Important notice');
  paragraph(
    doc,
    'This datasheet summarises the published specification of the model and is provided for preliminary selection. Electrical values are nominal unless stated otherwise and depend on cell temperature, rate and state of charge. Certification marks, packaging, lead time and price are confirmed in the formal quotation and approved specification for the exact model and destination.',
    8.4,
  );

  addFooters(doc, 'Product datasheet - specifications subject to the approved quotation');
  await save(doc, `oliter-${p.slug}-datasheet.pdf`);
  console.log(`datasheet: oliter-${p.slug}-datasheet.pdf`);
}

// ---------- Compliance summaries ----------
const complianceDir = 'src/content/compliance';
const frontMatter = (file) => {
  const txt = fs.readFileSync(file, 'utf8');
  const block = txt.split('---')[1];
  const out = {};
  for (const line of block.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
};

const compFiles = {
  'iso-9001-iso-14001.md': 'oliter-iso-9001-iso-14001-summary.pdf',
  'iec-62619-battery-safety.md': 'oliter-iec-62619-summary.pdf',
  'un-38-3-transport-testing.md': 'oliter-un-38-3-summary.pdf',
  'ce-tuv-ul-certifications.md': 'oliter-ce-tuv-ul-summary.pdf',
};

const bodies = {
  'iso-9001-iso-14001.md': [
    'This summary describes the quality and environmental management systems Oliter maintains at its Gaoyou production base for the design, manufacture and supply of lithium batteries, battery packs and energy storage systems.',
    'The systems cover quotation review, incoming inspection of cells and components, cell grading and matching, pack and module assembly, electrical and safety testing, non-conforming product control, final release and dispatch. The environmental system addresses waste, energy use and the handling of production materials.',
    'Oliter does not publish certificate numbers or validity dates on its website because they change on renewal and are specific to the certified legal entity and scope. Current certificate copies, the certification body and the validity dates are supplied on request so your compliance team can verify them against the supplier name on the purchase order.',
  ],
  'iec-62619-battery-safety.md': [
    'This summary describes how IEC 62619 applies to Oliter lithium iron phosphate cells and battery systems intended for stationary and industrial energy storage.',
    'IEC 62619 addresses abnormal operating conditions at cell level, including over-charge, external short circuit, impact, drop, thermal abuse and over-discharge, together with battery-system requirements for over-charge and over-discharge protection, temperature monitoring and the safety-related functions of the battery management system.',
    'Test reports issued by accredited third-party laboratories are specific to the model, cell, battery management system and series-parallel configuration tested. Report numbers, issuing laboratories, standards editions and validity information are provided on request for the exact models in your order or tender. The report itself is the controlling document; this summary is not a certificate.',
  ],
  'un-38-3-transport-testing.md': [
    'This summary describes the UN 38.3 transport test requirements that apply to Oliter lithium batteries supplied for export, from 12.8 V drop-in packs to 204.8 V rack batteries and container battery modules.',
    'UN 38.3 covers the T.1 to T.8 test series: altitude simulation, thermal cycling, vibration, shock, external short circuit, impact or crush, over-charge and forced discharge. A test summary identifies the battery model, the cell used in it, the issuing laboratory, the tests performed and the results, and supports the shipper and carrier in accepting the battery for transport.',
    'Test summary numbers, issuing laboratories and report dates are supplied on request for the exact models being shipped. Because the test summary must describe the current design, Oliter updates it when the cell, battery management system, enclosure or configuration changes. Packing, state of charge, marking and documentation requirements are still confirmed for each shipment and mode of transport. This summary is not a test report.',
  ],
  'ce-tuv-ul-certifications.md': [
    'This summary describes the CE, TUV, IEC and UL certification position for Oliter batteries. Oliter states that its products have obtained TUV, CE, IEC and UL certifications where applicable.',
    'CE marking is the European Union market-access requirement covering directives such as the Low Voltage Directive, the EMC Directive and, where applicable, the Battery Regulation. TUV marks are issued by German certification bodies and are widely recognised for safety and quality. UL is a North American safety certification organisation whose marks are commonly required in the United States and Canada. IEC 62619 is a product safety standard rather than a mark, and its test reports support certification in several markets.',
    'Certification applies to a specific model, cell, battery management system and configuration, and not every model is certified for every market. Certificate numbers, issuing bodies, validity dates and the list of covered models are confirmed at quotation for the models and destination country in each order. Copies of applicable certificates are provided on request. This summary is not a certificate or declaration of conformity.',
  ],
};

for (const [file, outName] of Object.entries(compFiles)) {
  const fm = frontMatter(path.join(complianceDir, file));
  const doc = newDoc();
  drawHeader(doc, 'COMPLIANCE SUMMARY', fm.certificateName || fm.title);

  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(9).text('COMPLIANCE SUMMARY  |  CERTIFICATE COPIES AND REPORT NUMBERS ON REQUEST', 50, doc.y);
  doc.moveDown(0.6);

  table(
    doc,
    ['Record field', 'Detail'],
    [
      ['Document', fm.certificateName || fm.title],
      ['Document number', fm.certificateNumber],
      ['Issued by', fm.issuedBy],
      ['Valid from', fm.validFrom],
      ['Valid until', fm.validUntil],
      ['Scope', fm.scope],
    ],
    [135, 360],
    { fontSize: 9 },
  );

  doc.fillColor(SLATE).font('Helvetica').fontSize(9.5);
  for (const para of bodies[file]) {
    paragraph(doc, para);
    doc.moveDown(0.7);
  }

  doc.moveDown(0.6);
  const boxTop = doc.y;
  ensure(doc, 96);
  doc.roundedRect(50, boxTop, 495, 80, 6).fill('#eef5f2').stroke('#129a7c').lineWidth(0.8);
  doc.fillColor(DEEP).font('Helvetica-Bold').fontSize(9).text('How to obtain the controlling document', 64, boxTop + 12);
  doc.fillColor(SLATE).font('Helvetica').fontSize(8.5).text(
    'Send the exact model or models, the destination country and the documents your customer, insurer or tender requires to info@oltmail.com or +86 514 8443 3999. Oliter will confirm which certificates, test reports or test summaries apply and provide copies for verification. This summary is for information and does not replace the certificate, test report or declaration of conformity.',
    64,
    boxTop + 28,
    { width: 467, lineGap: 2.5 },
  );
  doc.y = boxTop + 94;

  addFooters(doc, 'Compliance summary - not a certificate; request the controlling document');
  await save(doc, outName);
  console.log(`compliance: ${outName}`);
}
