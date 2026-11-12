import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';
import { FLEET_ROLE_DESCRIPTIONS, FLEET_ROLE_OPTIONS } from '@/lib/fleetUtils';

export default function AccessGrantDialog({ open, onOpenChange, users, access, onSaved }) {
  const [userId, setUserId] = useState('');
  const [fleetRole, setFleetRole] = useState('driver');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setUserId(access?.user_id || '');
    setFleetRole(access?.fleet_role || 'driver');
    setNotes(access?.notes || '');
  }, [open, access]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await fleetApi.access.save({ user_id: userId, fleet_role: fleetRole, notes });
      onSaved(access ? 'Acesso atualizado.' : 'Acesso concedido.');
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{access ? 'Alterar acesso' : 'Conceder acesso'}</DialogTitle>
          <DialogDescription>
            O perfil de frota é independente do papel do ITSM e não altera permissões de TI.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Conta</Label>
            {access ? (
              <p className="text-sm rounded-md border border-border bg-muted/40 px-3 py-2">
                {access.user_name} · {access.user_email}
              </p>
            ) : (
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger><SelectValue placeholder="Selecione a conta" /></SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.full_name} · {user.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Perfil de frota</Label>
            <Select value={fleetRole} onValueChange={setFleetRole}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {FLEET_ROLE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">{FLEET_ROLE_DESCRIPTIONS[fleetRole]}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="access-notes">Observações</Label>
            <Textarea id="access-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || (!access && !userId)}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}