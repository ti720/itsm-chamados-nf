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
};

export function generateProtocol() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const r = String(Math.floor(Math.random() * 9999)).padStart(4, '0');
  return `TI${y}${m}${d}${r}`;
}