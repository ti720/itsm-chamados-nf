export const categoryLabels = {
  internet_wifi: 'Internet/Wi-Fi',
  computador: 'Computador',
  impressora: 'Impressora',
  email: 'E-mail',
  sistemas: 'Sistemas',
  acessos_senhas: 'Acessos/Senhas',
  telefonia: 'Telefonia',
  outros: 'Outros',
};

export const priorityLabels = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  critica: 'Crítica',
};

export const statusLabels = {
  aberto: 'Aberto',
  em_atendimento: 'Em Atendimento',
  aguardando_usuario: 'Aguardando Usuário',
  resolvido: 'Resolvido',
  encerrado: 'Encerrado',
  encerrado_usuario: 'Encerrado pelo Usuário',
  encerrado_tecnico: 'Encerrado pelo Técnico',
  cancelado: 'Cancelado',
  pausado: 'Pausado',
  reaberto: 'Reaberto',
};

export const priorityColors = {
  baixa: 'bg-blue-100 text-blue-700 border-blue-200',
  media: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  alta: 'bg-orange-100 text-orange-700 border-orange-200',
  critica: 'bg-red-100 text-red-700 border-red-200',
};

export const statusColors = {
  aberto: 'bg-blue-100 text-blue-700 border-blue-200',
  em_atendimento: 'bg-purple-100 text-purple-700 border-purple-200',
  aguardando_usuario: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  resolvido: 'bg-green-100 text-green-700 border-green-200',
  encerrado: 'bg-gray-100 text-gray-600 border-gray-200',
  encerrado_usuario: 'bg-gray-100 text-gray-600 border-gray-200',
  encerrado_tecnico: 'bg-gray-100 text-gray-600 border-gray-200',
  pausado: 'bg-amber-100 text-amber-700 border-amber-200',
  cancelado: 'bg-red-100 text-red-700 border-red-200',
  reaberto: 'bg-cyan-100 text-cyan-700 border-cyan-200',
};

// Statuses that are considered "active" (not closed)
export const activeStatuses = ['aberto', 'em_atendimento', 'aguardando_usuario', 'pausado', 'reaberto'];

// Statuses that are considered "closed"
export const closedStatuses = ['encerrado', 'encerrado_usuario', 'encerrado_tecnico', 'cancelado'];

import { manausDateOnly } from './timeService';

export function generateProtocol() {
  // Data no fuso GMT-4 (America/Manaus), independente do dispositivo
  const dateStr = manausDateOnly(); // YYYY-MM-DD
  const y = dateStr.slice(0, 4);
  const m = dateStr.slice(5, 7);
  const d = dateStr.slice(8, 10);
  const r = String(Math.floor(Math.random() * 9999)).padStart(4, '0');
  return `TI${y}${m}${d}${r}`;
}