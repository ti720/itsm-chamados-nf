// Saída de Bens — rótulos e cores de status (remessa e procedimento fiscal).

export const EXIT_STATUS = {
  rascunho: { label: 'Rascunho', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  aguardando_liberacao: { label: 'Aguardando liberação', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  recusada: { label: 'Recusada', color: 'bg-red-100 text-red-700 border-red-200' },
  aguardando_nota_fiscal: { label: 'Aguardando nota fiscal', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  pronta_para_saida: { label: 'Pronta para saída', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  em_manutencao_externa: { label: 'Em manutenção externa', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  retorno_parcial: { label: 'Retorno parcial', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  encerrada: { label: 'Encerrada', color: 'bg-green-100 text-green-700 border-green-200' },
  cancelada: { label: 'Cancelada', color: 'bg-gray-100 text-gray-600 border-gray-200' },
};

export const FISCAL_STATUS = {
  nao_solicitada: { label: 'Não solicitada', color: 'bg-gray-100 text-gray-600 border-gray-200' },
  solicitada: { label: 'Solicitada', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  em_emissao: { label: 'Em emissão', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  emitida: { label: 'Emitida', color: 'bg-green-100 text-green-700 border-green-200' },
  pendencia: { label: 'Pendência', color: 'bg-red-100 text-red-700 border-red-200' },
};

export const FREIGHT_RESPONSIBLE = {
  fornecedor: 'Fornecedor',
  nortefilm: 'Nortefilm',
  outro: 'Outro',
};

export function exitStatusLabel(value) {
  return EXIT_STATUS[value]?.label || value || '—';
}

export function fiscalStatusLabel(value) {
  return FISCAL_STATUS[value]?.label || value || '—';
}