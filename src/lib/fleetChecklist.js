// Itens padrão da vistoria de saída e retorno do módulo Driver.

export const CHECKLIST_ITEMS = [
  { key: 'pneus', label: 'Pneus e estepe' },
  { key: 'freios', label: 'Freios' },
  { key: 'luzes', label: 'Luzes e sinalização' },
  { key: 'oleo', label: 'Óleo e fluidos' },
  { key: 'agua', label: 'Água do radiador' },
  { key: 'documentos', label: 'Documentos do veículo' },
  { key: 'limpeza', label: 'Limpeza e conservação' },
  { key: 'equipamentos', label: 'Macaco, chave e triângulo' },
];

export function blankItems() {
  return CHECKLIST_ITEMS.map((item) => ({ ...item, condition: '', observation: '', photo: '' }));
}

export const CHECKLIST_TYPES = {
  saida: 'Checklist de saída',
  retorno: 'Checklist de retorno',
};

export const CONDITION_LABELS = {
  ok: 'Sem problemas',
  avaria: 'Com avaria',
};

export const FUEL_LEVEL_OPTIONS = [
  { value: 0, label: 'Vazio' },
  { value: 25, label: '1/4' },
  { value: 50, label: '1/2' },
  { value: 75, label: '3/4' },
  { value: 100, label: 'Cheio' },
];