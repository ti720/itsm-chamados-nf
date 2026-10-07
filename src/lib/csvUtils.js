// Utilitários de importação de CSV para colaboradores.

const splitLine = (line, delim) => {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === delim) { out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out.map(s => s.trim());
};

// Converte um texto CSV em objetos { nome, cargo, departamento, whatsapp }.
// Cabeçalhos esperados: "Nome completo", "Cargo", "Departamento", "WhatsApp".
export const parseCollaboratorsCsv = (text) => {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const delim = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = splitLine(lines[0], delim).map(h => h.toLowerCase().trim());
  const findIdx = (...names) => {
    for (const n of names) {
      const i = headers.findIndex(h => h === n || h.includes(n));
      if (i >= 0) return i;
    }
    return -1;
  };
  const iNome = findIdx('nome completo', 'nome');
  const iCargo = findIdx('cargo');
  const iDept = findIdx('departamento', 'setor');
  const iWhats = findIdx('whatsapp', 'whats', 'telefone', 'celular', 'fone');
  const rows = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = splitLine(lines[r], delim);
    const nome = iNome >= 0 ? cols[iNome] : '';
    if (!nome) continue;
    rows.push({
      nome,
      cargo: iCargo >= 0 ? cols[iCargo] : '',
      departamento: iDept >= 0 ? cols[iDept] : '',
      whatsapp: iWhats >= 0 ? cols[iWhats] : '',
    });
  }
  return rows;
};