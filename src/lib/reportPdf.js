import jsPDF from 'jspdf';
import {
  formatHours,
  formatRating,
  formatPercent,
  buildSummary,
  buildConclusions,
} from './reportUtils';

const NAVY = [14, 62, 129];
const NAVY_DARK = [10, 42, 92];
const NAVY_SOFT = [23, 74, 146];
const ACCENT = [37, 118, 214];
const GRAY = [107, 114, 128];
const LIGHT = [243, 246, 250];
const BORDER = [220, 224, 229];
const TEXT = [23, 29, 38];
const GREEN = [22, 163, 74];
const ORANGE = [234, 88, 12];
const RED = [220, 38, 38];

const PAGE_W = 210;
const PAGE_H = 297;
const M = 16;
const CONTENT_W = PAGE_W - M * 2;

const truncate = (text, max) => {
  const value = String(text || '');
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
};

function header(doc, subtitle) {
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PAGE_W, 18, 'F');
  doc.setFillColor(...ACCENT);
  doc.rect(0, 18, PAGE_W, 1.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('NORTEFILM', M, 8.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(200, 214, 235);
  doc.text('Relatório Gerencial de TI', M, 14);
  if (subtitle) {
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.text(subtitle, PAGE_W - M, 12, { align: 'right' });
  }
  return 26;
}

function ensureSpace(doc, y, needed, subtitle) {
  if (y + needed <= PAGE_H - 20) return y;
  doc.addPage();
  return header(doc, subtitle);
}

function sectionTitle(doc, y, text, subtitle) {
  y = ensureSpace(doc, y, 16, subtitle);
  doc.setFillColor(...ACCENT);
  doc.rect(M, y, 2.6, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...NAVY_DARK);
  doc.text(text, M + 5, y + 5.2);
  return y + 11;
}

function paragraph(doc, y, text, subtitle, options = {}) {
  const size = options.size || 9;
  doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  doc.setTextColor(...(options.color || TEXT));
  const lines = doc.splitTextToSize(String(text || ''), CONTENT_W);
  const lineH = size * 0.52;
  y = ensureSpace(doc, y, lines.length * lineH + 2, subtitle);
  doc.text(lines, M, y);
  return y + lines.length * lineH + (options.gap ?? 4);
}

function drawKpis(doc, y, report, subtitle) {
  const gap = 5;
  const boxW = (CONTENT_W - gap * 2) / 3;
  const items = [
    ['Total de chamados', String(report.total), NAVY],
    ['Pendentes', String(report.pending), ORANGE],
    ['Críticos em aberto', String(report.critical), RED],
    ['Tempo médio de resolução', formatHours(report.avgResolutionHours), GREEN],
    ['Satisfação média', formatRating(report.avgRating), ACCENT],
  ];
  for (let i = 0; i < items.length; i += 3) {
    y = ensureSpace(doc, y, 26, subtitle);
    items.slice(i, i + 3).forEach(([label, value, color], idx) => {
      const x = M + idx * (boxW + gap);
      doc.setFillColor(...LIGHT);
      doc.roundedRect(x, y, boxW, 21, 2, 2, 'F');
      doc.setFillColor(...color);
      doc.rect(x, y + 2, 1.8, 17, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(...GRAY);
      doc.text(label.toUpperCase(), x + 5, y + 7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...TEXT);
      doc.text(value, x + 5, y + 16);
    });
    y += 26;
  }
  return y + 1;
}

function drawBars(doc, y, rows, total, color, subtitle) {
  const labelW = 48;
  const barW = CONTENT_W - labelW - 32;
  const max = Math.max(...rows.map((r) => r.count), 1);
  rows.forEach((row) => {
    y = ensureSpace(doc, y, 9, subtitle);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT);
    doc.text(truncate(row.label, 30), M, y + 4.2);
    doc.setFillColor(...LIGHT);
    doc.roundedRect(M + labelW, y, barW, 5.5, 1, 1, 'F');
    const width = row.count > 0 ? Math.max((row.count / max) * barW, 1.5) : 0;
    if (width > 0) {
      doc.setFillColor(...color);
      doc.roundedRect(M + labelW, y, width, 5.5, 1, 1, 'F');
    }
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text(`${row.count} · ${formatPercent(row.count, total)}`, PAGE_W - M, y + 4.2, { align: 'right' });
    y += 9;
  });
  return y + 2;
}

function drawTable(doc, y, headers, rows, widths, subtitle) {
  const rowH = 7;
  const drawHeader = () => {
    doc.setFillColor(...NAVY);
    doc.rect(M, y, CONTENT_W, rowH, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    let x = M + 2;
    headers.forEach((label, i) => {
      doc.text(label, i === 0 ? x : x + widths[i] - 4, y + 4.7, { align: i === 0 ? 'left' : 'right' });
      x += widths[i];
    });
    y += rowH;
  };

  y = ensureSpace(doc, y, rowH * 2, subtitle);
  drawHeader();
  rows.forEach((row, index) => {
    if (y + rowH > PAGE_H - 20) {
      doc.addPage();
      y = header(doc, subtitle);
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
    }
    if (index % 2 === 1) {
      doc.setFillColor(...LIGHT);
      doc.rect(M, y, CONTENT_W, rowH, 'F');
    }
    let x = M + 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    row.forEach((cell, i) => {
      doc.setTextColor(...(i === 0 ? TEXT : GRAY));
      doc.text(String(cell), i === 0 ? x : x + widths[i] - 4, y + 4.7, { align: i === 0 ? 'left' : 'right' });
      x += widths[i];
    });
    y += rowH;
  });
  return y + 3;
}

function drawCover(doc, report, meta) {
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
  doc.setFillColor(...NAVY_DARK);
  doc.rect(0, 0, PAGE_W, 8, 'F');
  doc.setFillColor(...ACCENT);
  doc.rect(0, 8, PAGE_W, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text('NORTEFILM', M, 55);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(200, 214, 235);
  doc.text('INDÚSTRIA DE EMBALAGENS LTDA', M, 63);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.text('RELATÓRIO GERENCIAL', M, 120);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(15);
  doc.text('DE TECNOLOGIA DA INFORMAÇÃO', M, 131);

  doc.setFillColor(...ACCENT);
  doc.rect(M, 140, 40, 1.2, 'F');

  doc.setFontSize(10);
  doc.setTextColor(200, 214, 235);
  doc.text('Gestão de chamados · Suporte técnico', M, 152);

  doc.setFillColor(...NAVY_SOFT);
  doc.roundedRect(M, 172, CONTENT_W, 52, 3, 3, 'F');
  const info = [
    ['Período analisado', meta.periodLabel],
    ['Data de geração', meta.generatedAtLabel],
    ['Total de chamados', String(report.total)],
  ];
  info.forEach(([label, value], index) => {
    const ry = 182 + index * 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(186, 204, 231);
    doc.text(label.toUpperCase(), M + 8, ry);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(String(value), M + 8, ry + 6);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(170, 190, 220);
  doc.text('Documento gerado automaticamente pelo sistema ITSM · NorteFilm Indústria de Embalagens LTDA', M, PAGE_H - 18);
}

const SIGNATURE = {
  name: 'Daniel Sátiro',
  role: 'Analista TI - Pleno Tecnologia da Informação',
  company: 'Nortefilm',
  companyRest: 'Governança, Infraestrutura e Transformação Digital',
  specialty: 'Especialista Infraestrutura de Redes',
  phone: '+55 92 99291-4446 - Whatsapp',
  url: 'https://wa.me/5592992914446',
};

function drawSignature(doc, y, subtitle) {
  y = ensureSpace(doc, y, 44, subtitle);
  y += 4;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(M, y, PAGE_W - M, y);
  y += 9;

  doc.setFillColor(...ACCENT);
  doc.rect(M, y - 4, 2.6, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...NAVY_DARK);
  doc.text(SIGNATURE.name, M + 5, y);

  y += 5.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...TEXT);
  doc.text(SIGNATURE.role, M + 5, y);

  y += 4.8;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  doc.text(SIGNATURE.company, M + 5, y);
  const companyW = doc.getTextWidth(SIGNATURE.company);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY);
  doc.text(` ${SIGNATURE.companyRest}`, M + 5 + companyW, y);

  y += 4.8;
  doc.setTextColor(...TEXT);
  doc.text(SIGNATURE.specialty, M + 5, y);

  y += 5.2;
  doc.setTextColor(...ACCENT);
  doc.textWithLink(SIGNATURE.phone, M + 5, y, { url: SIGNATURE.url });
  const linkW = doc.getTextWidth(SIGNATURE.phone);
  doc.setDrawColor(...ACCENT);
  doc.setLineWidth(0.2);
  doc.line(M + 5, y + 1.1, M + 5 + linkW, y + 1.1);

  return y + 6;
}

function addFooters(doc) {
  const totalPages = doc.getNumberOfPages();
  const contentPages = totalPages - 1;
  for (let i = 2; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(M, PAGE_H - 13, PAGE_W - M, PAGE_H - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('NORTEFILM Indústria de Embalagens LTDA · Relatório Gerencial de TI', M, PAGE_H - 8);
    doc.text(`Página ${i - 1} de ${contentPages}`, PAGE_W - M, PAGE_H - 8, { align: 'right' });
  }
}

export function generateManagementReportPdf(report, meta) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const subtitle = meta.periodLabel;

  drawCover(doc, report, meta);

  doc.addPage();
  let y = header(doc, subtitle);

  // 3. Resumo executivo
  y = sectionTitle(doc, y, '3. Resumo executivo', subtitle);
  y = paragraph(doc, y, buildSummary(report, meta.periodLabel), subtitle, { size: 9.2, gap: 6 });

  // 4. Indicadores gerais
  y = sectionTitle(doc, y, '4. Indicadores gerais', subtitle);
  y = drawKpis(doc, y, report, subtitle);
  const integrity = `Integridade dos registros: ${report.unclassified.category} sem categoria, ${report.unclassified.sector} sem setor, ${report.unclassified.priority} sem prioridade e ${report.unclassified.technician} sem técnico atribuído. A soma das categorias e prioridades confere com o total de ${report.total} chamados.`;
  y = paragraph(doc, y, integrity, subtitle, { size: 7.6, color: GRAY, gap: 6 });

  // 5. Gráficos por categoria
  y = sectionTitle(doc, y, '5. Chamados por categoria', subtitle);
  if (report.categoryRows.length === 0) {
    y = paragraph(doc, y, 'Não disponível: nenhum chamado classificado por categoria no recorte.', subtitle, { size: 8.5, color: GRAY });
  } else {
    y = drawBars(doc, y, report.categoryRows, report.total, ACCENT, subtitle);
  }

  // 6. Distribuição por setor
  y = sectionTitle(doc, y, '6. Distribuição por setor', subtitle);
  if (report.sectorRows.length === 0) {
    y = paragraph(doc, y, 'Não disponível: nenhum chamado com setor informado no recorte.', subtitle, { size: 8.5, color: GRAY });
  } else {
    y = drawTable(
      doc,
      y,
      ['Setor', 'Chamados', 'Participação'],
      report.sectorRows.map((row) => [row.label, row.count, formatPercent(row.count, report.total)]),
      [98, 40, 40],
      subtitle,
    );
  }

  // 7. Distribuição por prioridade
  y = sectionTitle(doc, y, '7. Distribuição por prioridade', subtitle);
  y = drawTable(
    doc,
    y,
    ['Prioridade', 'Chamados', 'Participação'],
    report.priorityRows.map((row) => [row.label, row.count, formatPercent(row.count, report.total)]),
    [98, 40, 40],
    subtitle,
  );

  // 8. Distribuição por técnico
  y = sectionTitle(doc, y, '8. Distribuição por técnico', subtitle);
  if (report.technicianRows.length === 0) {
    y = paragraph(doc, y, 'Não disponível: nenhum chamado com técnico responsável no recorte.', subtitle, { size: 8.5, color: GRAY });
  } else {
    y = drawTable(
      doc,
      y,
      ['Técnico', 'Atendidos', 'Participação'],
      report.technicianRows.map((row) => [row.label, row.count, formatPercent(row.count, report.total)]),
      [98, 40, 40],
      subtitle,
    );
  }

  // 9. Análise gerencial
  y = sectionTitle(doc, y, '9. Análise gerencial', subtitle);
  if (meta.analysis.length === 0) {
    y = paragraph(doc, y, 'Não disponível: não há dados suficientes para análise no recorte selecionado.', subtitle, { size: 8.5, color: GRAY });
  } else {
    meta.analysis.forEach((item, index) => {
      y = ensureSpace(doc, y, 14, subtitle);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...NAVY_DARK);
      doc.text(`${index + 1}. ${item.title}`, M, y);
      y += 4.5;
      y = paragraph(doc, y, item.text, subtitle, { size: 8.8, gap: 3.5 });
    });
  }

  // 10. Considerações finais
  y = sectionTitle(doc, y, '10. Considerações finais', subtitle);
  buildConclusions(report).forEach((text) => {
    y = ensureSpace(doc, y, 10, subtitle);
    doc.setFillColor(...ACCENT);
    doc.circle(M + 1.2, y - 1.2, 0.9, 'F');
    y = paragraph(doc, y, text, subtitle, { size: 8.8, gap: 3 });
  });

  // Assinatura do responsável
  y = drawSignature(doc, y, subtitle);

  addFooters(doc);
  doc.save(meta.fileName || 'relatorio-gerencial-ti.pdf');
}