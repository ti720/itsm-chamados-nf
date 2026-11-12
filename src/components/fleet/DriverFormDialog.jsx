import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';
import { DRIVER_STATUS } from '@/lib/fleetUtils';
import PhotoInput from '@/components/fleet/PhotoInput';

const EMPTY = {
  full_name: '',
  photo: '',
  user_id: '',
  phone: '',
  email: '',
  cnh_number: '',
  cnh_category: '',
  cnh_expiry: '',
  status: 'ativo',
  notes: '',
};

export default function DriverFormDialog({ open, onOpenChange, driver, users, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(driver ? { ...EMPTY, ...driver, user_id: driver.user_id || '' } : EMPTY);
  }, [open, driver]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await fleetApi.drivers.save({ id: driver?.id, ...form });
      onSaved(driver ? 'Motorista atualizado.' : 'Motorista cadastrado.');
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{driver ? 'Editar motorista' : 'Novo motorista'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Foto do motorista</Label>
            <PhotoInput
              photos={form.photo ? [form.photo] : []}
              onChange={(list) => set('photo', list[0] || '')}
              max={1}
              label="Foto do motorista"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="full_name">Nome completo *</Label>
            <Input id="full_name" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Conta vinculada</Label>
            <Select value={form.user_id || 'none'} onValueChange={(v) => set('user_id', v === 'none' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Sem vínculo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem conta vinculada</SelectItem>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.full_name} · {user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              Vincular reaproveita a conta existente; nenhum usuário novo é criado.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Telefone</Label>
              <Input id="phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail de contato</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnh_number">CNH</Label>
              <Input id="cnh_number" value={form.cnh_number} onChange={(e) => set('cnh_number', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnh_category">Categoria</Label>
              <Input id="cnh_category" value={form.cnh_category} onChange={(e) => set('cnh_category', e.target.value.toUpperCase())} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnh_expiry">Validade da CNH</Label>
              <Input id="cnh_expiry" type="date" value={form.cnh_expiry} onChange={(e) => set('cnh_expiry', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Situação</Label>
              <Select value={form.status} onValueChange={(v) => set('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(DRIVER_STATUS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Observações</Label>
            <Textarea id="notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}