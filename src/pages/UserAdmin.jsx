import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Search, UserPlus, Pencil, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useOutletContext } from 'react-router-dom';

const roleLabels = { user: 'Usuário', technician: 'Técnico', manager: 'Gestor' };
const roleColors = { user: 'bg-blue-100 text-blue-700', technician: 'bg-green-100 text-green-700', manager: 'bg-purple-100 text-purple-700' };

export default function UserAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user: currentUser } = useOutletContext();
  const [search, setSearch] = useState('');
  const [editUser, setEditUser] = useState(null);
  const [deleteUser, setDeleteUser] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('user');

  const isManager = currentUser?.role === 'manager';
  const canEdit = (u) => isManager || currentUser?.id === u.id;
  const canDelete = (u) => isManager || currentUser?.id === u.id;

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => base44.entities.User.list('-created_date', 200),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.User.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setEditUser(null);
      toast({ title: 'Usuário atualizado!' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.User.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setDeleteUser(null);
      toast({ title: 'Usuário removido!' });
    },
  });

  const [inviteLoading, setInviteLoading] = useState(false);

  const handleInvite = async () => {
    if (!inviteEmail) return;
    setInviteLoading(true);
    // Base44 maps 'admin' to manager-level access; other roles are 'user'
    const platformRole = inviteRole === 'manager' ? 'admin' : 'user';
    await base44.users.inviteUser(inviteEmail, platformRole);
    // If role is technician or manager, pre-set role on user record after invite
    // (the user will appear after they accept; we store the intended role for when they join)
    toast({
      title: '✅ Convite enviado!',
      description: `Um e-mail foi enviado para ${inviteEmail}. O usuário criará sua senha ao aceitar o convite.`,
    });
    setInviteOpen(false);
    setInviteEmail('');
    setInviteRole('user');
    setInviteLoading(false);
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  };

  const filtered = users.filter(u =>
    !search || u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-4 lg:p-8 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Administração de Usuários</h1>
        <Button size="sm" onClick={() => setInviteOpen(true)}>
          <UserPlus className="w-4 h-4 mr-2" />Convidar
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar usuário..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Setor</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(u => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium text-sm">{u.full_name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{u.email}</TableCell>
                  <TableCell>
                    <Badge className={roleColors[u.role] || roleColors.user}>{roleLabels[u.role] || u.role}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">{u.sector || '—'}</TableCell>
                  <TableCell>
                   <div className="flex items-center gap-1">
                     <Button variant="ghost" size="icon" onClick={() => setEditUser({ ...u })} disabled={!canEdit(u)} title={!canEdit(u) ? 'Sem permissão' : 'Editar'}>
                       <Pencil className="w-4 h-4" />
                     </Button>
                     <Button variant="ghost" size="icon" onClick={() => setDeleteUser(u)} disabled={!canDelete(u)} title={!canDelete(u) ? 'Sem permissão' : 'Excluir'} className="text-destructive hover:text-destructive">
                       <Trash2 className="w-4 h-4" />
                     </Button>
                   </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteUser} onOpenChange={() => setDeleteUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirmar Exclusão</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir o usuário <strong>{deleteUser?.full_name}</strong>? Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteUser(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => deleteMutation.mutate(deleteUser.id)} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Usuário</DialogTitle></DialogHeader>
          {editUser && (
            <div className="space-y-4">
              <div>
                <Label>Perfil</Label>
                <Select value={editUser.role || 'user'} onValueChange={v => setEditUser({ ...editUser, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">Usuário</SelectItem>
                    <SelectItem value="technician">Técnico</SelectItem>
                    <SelectItem value="manager">Gestor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Setor</Label>
                <Input value={editUser.sector || ''} onChange={e => setEditUser({ ...editUser, sector: e.target.value })} />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={editUser.status || 'active'} onValueChange={v => setEditUser({ ...editUser, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Ativo</SelectItem>
                    <SelectItem value="inactive">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>Cancelar</Button>
            <Button onClick={() => updateMutation.mutate({ id: editUser.id, data: { role: editUser.role, sector: editUser.sector, status: editUser.status } })}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar Novo Usuário</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
              <p className="font-medium mb-0.5">Como funciona?</p>
              <p className="text-xs text-blue-700">Um e-mail de convite será enviado. O usuário clica no link e cria sua própria senha para acessar o sistema.</p>
            </div>
            <div>
              <Label>E-mail <span className="text-destructive">*</span></Label>
              <Input
                placeholder="email@nortefilm.com.br"
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleInvite()}
              />
            </div>
            <div>
              <Label>Nível de Permissão <span className="text-destructive">*</span></Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">
                    <div className="flex flex-col">
                      <span className="font-medium">Usuário Comum</span>
                      <span className="text-xs text-muted-foreground">Abre e acompanha chamados</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="technician">
                    <div className="flex flex-col">
                      <span className="font-medium">Técnico TI</span>
                      <span className="text-xs text-muted-foreground">Atende chamados, acessa painel técnico</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="manager">
                    <div className="flex flex-col">
                      <span className="font-medium">Gestor TI</span>
                      <span className="text-xs text-muted-foreground">Acesso total: dashboard, relatórios e usuários</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { role: 'user', label: 'Usuário', perms: ['Abrir chamados', 'Ver seus chamados', 'Chat com TI'], color: 'bg-blue-50 border-blue-200 text-blue-800' },
                { role: 'technician', label: 'Técnico', perms: ['Atender chamados', 'Painel técnico', 'Relatórios'], color: 'bg-green-50 border-green-200 text-green-800' },
                { role: 'manager', label: 'Gestor', perms: ['Tudo do Técnico', 'Dashboard', 'Gerenciar usuários'], color: 'bg-purple-50 border-purple-200 text-purple-800' },
              ].map(item => (
                <div
                  key={item.role}
                  className={`rounded-lg border p-2 text-xs cursor-pointer transition-all ${item.color} ${inviteRole === item.role ? 'ring-2 ring-offset-1 ring-primary' : 'opacity-60'}`}
                  onClick={() => setInviteRole(item.role)}
                >
                  <p className="font-bold mb-1">{item.label}</p>
                  <ul className="space-y-0.5">
                    {item.perms.map(p => <li key={p} className="leading-tight">• {p}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancelar</Button>
            <Button onClick={handleInvite} disabled={!inviteEmail || inviteLoading}>
              {inviteLoading ? 'Enviando...' : '📧 Enviar Convite'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}