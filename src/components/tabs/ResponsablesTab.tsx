import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { inputCls, labelCls } from '@/lib/ui'
import { lawyersUrl } from '@/lib/api'
import { validateFuentes, type Config, type Fuente, type TipoFuente } from '@/lib/despacho'
import { ChoiceCards, hintCls, SaveBar, Section, type ConfigTabProps } from './common'

const TIPOS: Record<TipoFuente, string> = {
  campo_cliente: 'Campo del cliente en Books',
  rol_proyecto: 'Rol en el proyecto de Books',
  local: 'Abogados asignados en Aptus',
}
const ROLES = { facturacion: 'Facturación', cobranza: 'Cobranza' } as const
type Rol = keyof typeof ROLES

function FuentesEditor({ rol, fuentes, onChange, disabled }: { rol: Rol; fuentes: Fuente[]; onChange: (f: Fuente[]) => void; disabled: boolean }) {
  const set = (i: number, f: Fuente) => onChange(fuentes.map((x, j) => j === i ? f : x))
  const move = (i: number, d: -1 | 1) => { const next = [...fuentes]; [next[i], next[i + d]] = [next[i + d], next[i]]; onChange(next) }
  return (
    <div className="space-y-2">
      <Label className={labelCls}>{ROLES[rol]}</Label>
      <ol className="space-y-2">
        {fuentes.map((f, i) => (
          <li key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2">
            <span className="text-[11px] font-semibold text-slate-400 w-5 shrink-0">{i + 1}.</span>
            <Select value={f.tipo} onValueChange={(tipo: TipoFuente) => set(i, { tipo })} disabled={disabled}>
              <SelectTrigger className="h-9 sm:w-64 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(TIPOS) as TipoFuente[]).map(t => <SelectItem key={t} value={t}>{TIPOS[t]}</SelectItem>)}</SelectContent>
            </Select>
            {f.tipo === 'campo_cliente' && <Input aria-label="api_name del campo" value={f.campo || ''} placeholder="cf_analista_de_facturaci_n" disabled={disabled} onChange={e => set(i, { ...f, campo: e.target.value })} className={cn(inputCls, 'flex-1 font-mono text-xs')} />}
            {f.tipo === 'rol_proyecto' && <Input aria-label="Rol en el proyecto" value={f.rol || ''} placeholder="Admin Firm" disabled={disabled} onChange={e => set(i, { ...f, rol: e.target.value })} className={cn(inputCls, 'flex-1')} />}
            {f.tipo === 'local' && <span className="flex-1 text-xs text-slate-500">Asignaciones por cliente o proyecto (Configuración del proyecto)</span>}
            <div className="flex gap-1 shrink-0">
              <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label="Subir" disabled={disabled || i === 0} onClick={() => move(i, -1)}><ArrowUp className="w-3.5 h-3.5" /></Button>
              <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label="Bajar" disabled={disabled || i === fuentes.length - 1} onClick={() => move(i, 1)}><ArrowDown className="w-3.5 h-3.5" /></Button>
              <Button type="button" variant="outline" size="icon" className="h-8 w-8 text-red-600" aria-label="Quitar" disabled={disabled || fuentes.length === 1} onClick={() => onChange(fuentes.filter((_, j) => j !== i))}><Trash2 className="w-3.5 h-3.5" /></Button>
            </div>
          </li>
        ))}
      </ol>
      {fuentes.length < 5 && (
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" disabled={disabled} onClick={() => onChange([...fuentes, { tipo: 'local' }])}><Plus className="w-3.5 h-3.5" />Agregar fuente</Button>
      )}
    </div>
  )
}

export function ResponsablesTab({ org, config, opciones, saving, save, reset }: ConfigTabProps) {
  const [draft, setDraft] = useState<Config['responsables']>(config.responsables)
  useEffect(() => setDraft(config.responsables), [config.responsables])
  const { patch, error } = useMemo(() => {
    try {
      const clean: Config['responsables'] = {
        facturacion: { fuentes: validateFuentes('Facturación', draft.facturacion.fuentes) },
        cobranza: { fuentes: validateFuentes('Cobranza', draft.cobranza.fuentes) },
        rol_wip: draft.rol_wip,
      }
      const out: Partial<Config['responsables']> = {}
      if (JSON.stringify(clean.facturacion) !== JSON.stringify(config.responsables.facturacion)) out.facturacion = clean.facturacion
      if (JSON.stringify(clean.cobranza) !== JSON.stringify(config.responsables.cobranza)) out.cobranza = clean.cobranza
      if (clean.rol_wip !== config.responsables.rol_wip) out.rol_wip = clean.rol_wip
      return { patch: out, error: '' }
    } catch (e) { return { patch: {}, error: e instanceof Error ? e.message : 'Datos inválidos.' } }
  }, [draft, config.responsables])

  return (
    <Section icon={UserCheck} title="Responsables de facturación y cobranza"
      subtitle="Para cada rol se prueban las fuentes en orden; gana la primera que dé al menos un nombre. Si hay varias personas, salen todas.">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {(Object.keys(ROLES) as Rol[]).map(rol => (
          <FuentesEditor key={rol} rol={rol} fuentes={draft[rol].fuentes} disabled={saving} onChange={fuentes => setDraft(d => ({ ...d, [rol]: { fuentes } }))} />
        ))}
      </div>
      <div className="mt-4 space-y-1 text-[11px] text-slate-500">
        <p><b>Campo del cliente:</b> api_name de un campo personalizado del contacto en Books. <b>Rol en el proyecto:</b> usuarios de Books con ese rol en el proyecto enlazado.</p>
        <p className="flex flex-wrap items-center gap-1"><b>Abogados asignados:</b> solo abogados marcados como responsables.
          <a href={lawyersUrl(org)} className="inline-flex items-center gap-1 text-theme-text font-semibold hover:underline">Marcarlos en Abogados<ExternalLink className="w-3 h-3" /></a></p>
      </div>
      <div className="mt-5 space-y-2 max-w-xl">
        <Label className={labelCls}>El reporte WIP agrupa por</Label>
        <ChoiceCards name="Agrupar WIP" options={opciones.roles ? { facturacion: 'Responsable de facturación', cobranza: 'Responsable de cobranza' } : { facturacion: 'Facturación', cobranza: 'Cobranza' }}
          value={draft.rol_wip} onChange={rol_wip => setDraft(d => ({ ...d, rol_wip }))} disabled={saving} />
        <p className={hintCls}>Qué responsable se usa para agrupar el reporte de trabajo en proceso.</p>
      </div>
      <SaveBar dirty={Object.keys(patch).length > 0} saving={saving} error={error} onSave={() => void save({ responsables: patch }, 'Responsables guardados.')} onReset={() => void reset('responsables', 'los responsables')} />
    </Section>
  )
}
