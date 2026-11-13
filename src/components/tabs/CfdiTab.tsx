import { useEffect, useState } from 'react'
import { Receipt } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { inputCls, labelCls } from '@/lib/ui'
import { diffSection, type Config } from '@/lib/despacho'
import { ChoiceCards, hintCls, SaveBar, Section, type ConfigTabProps } from './common'

const PROVEEDORES: Record<string, string> = {
  ninguno: 'Sin CFDI: no se revisan',
  interno: 'Registro interno: se capturan en Aptus',
  creator: 'Zoho Creator: se leen de la app de CFDI del despacho',
}
const CAMPOS: Record<string, string> = {
  factura: 'Número de factura', serie: 'Serie', folio: 'Folio', uuid: 'UUID', total: 'Total', moneda: 'Moneda', tipo_cambio: 'Tipo de cambio', fecha: 'Fecha',
}

export function CfdiTab({ config, saving, save, reset }: ConfigTabProps) {
  const [draft, setDraft] = useState<Config['cfdi']>(config.cfdi)
  useEffect(() => setDraft(config.cfdi), [config.cfdi])
  const diff = diffSection(config.cfdi, draft)
  const c = draft.creator
  const setCreator = (patch: Partial<Config['cfdi']['creator']>) => setDraft(d => ({ ...d, creator: { ...d.creator, ...patch } }))
  const error = draft.proveedor === 'creator' && (!c.token_key.trim() || !c.account_owner.trim() || !c.app.trim() || !c.reporte_timbrados.trim())
    ? 'Con Zoho Creator se requieren la key de conexión, el dueño de la cuenta, la app y el reporte de timbrados.' : ''

  const text = (key: 'token_key' | 'account_owner' | 'app' | 'reporte_timbrados' | 'reporte_cancelados', label: string, placeholder = '') => (
    <div className="space-y-1">
      <Label htmlFor={`cfdi-${key}`} className="text-[11px] text-slate-500">{label}</Label>
      <Input id={`cfdi-${key}`} value={c[key]} placeholder={placeholder} disabled={saving} onChange={e => setCreator({ [key]: e.target.value })} className={inputCls} />
    </div>
  )

  return (
    <Section icon={Receipt} title="CFDI" subtitle="Aptus no timbra: revisa que cada factura de Books tenga su CFDI, ligado por el número de factura (INV-…).">
      <div className="space-y-5">
        <div className="space-y-2">
          <Label className={labelCls}>De dónde salen los CFDI</Label>
          <ChoiceCards name="Proveedor de CFDI" options={PROVEEDORES} value={draft.proveedor} onChange={proveedor => setDraft(d => ({ ...d, proveedor }))} disabled={saving} />
        </div>
        {draft.proveedor !== 'ninguno' && (
          <div className="flex items-start gap-3">
            <Switch checked={draft.solo_pagadas} disabled={saving} onCheckedChange={(v: boolean) => setDraft(d => ({ ...d, solo_pagadas: v }))} className="mt-0.5 data-[state=checked]:bg-theme-from" />
            <div>
              <p className="text-sm font-medium text-slate-700">Revisar solo facturas pagadas</p>
              <p className={hintCls}>{draft.solo_pagadas ? 'El CFDI solo cuenta cuando la factura está pagada en Books.' : 'Se revisa el CFDI de toda factura, pagada o no.'}</p>
            </div>
          </div>
        )}
        {draft.proveedor === 'creator' && (
          <div className="rounded-lg border border-slate-200 p-3 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {text('token_key', 'Key de conexión (Donatello) *')}
              {text('account_owner', 'Dueño de la cuenta de Creator *')}
              {text('app', 'App (link name) *')}
              {text('reporte_timbrados', 'Reporte de timbrados *', 'CFDI_v33_Timbrados')}
              {text('reporte_cancelados', 'Reporte de cancelados', 'CFDI_v33_Cancelados')}
            </div>
            <div>
              <p className={labelCls}>Campos del reporte</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
                {Object.entries(CAMPOS).map(([key, label]) => (
                  <div key={key} className="space-y-1">
                    <Label htmlFor={`campo-${key}`} className="text-[11px] text-slate-500">{label}</Label>
                    <Input id={`campo-${key}`} value={c.campos?.[key] ?? ''} disabled={saving} onChange={e => setCreator({ campos: { ...c.campos, [key]: e.target.value } })} className={inputCls + ' font-mono text-xs'} />
                  </div>
                ))}
              </div>
            </div>
            <p className={hintCls}>Solo lectura: Aptus lee los reportes de Creator y guarda los CFDI 60 minutos en caché.</p>
          </div>
        )}
      </div>
      <SaveBar dirty={Object.keys(diff).length > 0} saving={saving} error={error} onSave={() => void save({ cfdi: diff }, 'CFDI guardado.')} onReset={() => void reset('cfdi', 'el CFDI')} />
    </Section>
  )
}
