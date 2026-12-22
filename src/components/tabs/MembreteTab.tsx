import { useEffect, useMemo, useState } from 'react'
import { Landmark, Plus, Stamp, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { inputCls, labelCls } from '@/lib/ui'
import { opcionesMoneda, useMonedas } from '@/lib/monedas'
import { cleanFormatos, diffSection, type Config, type CuentaBancaria, type DatosDespacho } from '@/lib/despacho'
import { ChoiceCards, hintCls, SaveBar, Section, type ConfigTabProps } from './common'

type Formatos = Config['formatos']
const pad = (f: Formatos): Formatos => ({ ...f, despacho: { ...f.despacho, direccion: [...(f.despacho.direccion || []), '', '', '', ''].slice(0, 4) } })
const cleanOr = (f: Formatos) => { try { return cleanFormatos(f) } catch { return f } }

const CUENTA_CAMPOS: [keyof CuentaBancaria, string][] = [
  ['banco', 'Banco'], ['beneficiario', 'Beneficiario'], ['cuenta', 'Cuenta'], ['clabe', 'CLABE'],
  ['swift', 'SWIFT'], ['sucursal', 'Sucursal'], ['banco_corresponsal', 'Banco corresponsal'], ['notas', 'Notas'],
]

export function MembreteTab({ org, config, saving, save, reset }: ConfigTabProps) {
  const monedas = useMonedas(org)
  const [draft, setDraft] = useState<Formatos>(() => pad(config.formatos))
  useEffect(() => setDraft(pad(config.formatos)), [config.formatos])
  const { patch, error } = useMemo(() => {
    try { return { patch: diffSection(cleanOr(config.formatos), cleanFormatos(draft)), error: '' } }
    catch (e) { return { patch: {}, error: e instanceof Error ? e.message : 'Datos inválidos.' } }
  }, [draft, config.formatos])

  const d = draft.despacho
  const setD = (p: Partial<DatosDespacho>) => setDraft(f => ({ ...f, despacho: { ...f.despacho, ...p } }))
  const setF = (p: Partial<Formatos>) => setDraft(f => ({ ...f, ...p }))
  const setCuenta = (i: number, p: Partial<CuentaBancaria>) => setDraft(f => ({ ...f, datos_bancarios: f.datos_bancarios.map((c, j) => j === i ? { ...c, ...p } : c) }))
  const field = (id: string, label: string, value: string, onChange: (v: string) => void, placeholder = '', className = '') => (
    <div className={cn('space-y-1', className)}>
      <Label htmlFor={id} className="text-[11px] text-slate-500">{label}</Label>
      <Input id={id} value={value} placeholder={placeholder} disabled={saving} onChange={e => onChange(e.target.value)} className={inputCls} />
    </div>
  )
  const [logoBroken, setLogoBroken] = useState(false)
  useEffect(() => setLogoBroken(false), [d.logo_url])

  return (
    <div className="space-y-4">
      <Section icon={Stamp} title="Membrete" subtitle="Datos del despacho que salen en la Prebill, la factura y el estado de cuenta imprimibles.">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {field('d-nombre', 'Nombre del despacho *', d.nombre, nombre => setD({ nombre }), '', 'sm:col-span-2')}
            {field('d-razon', 'Razón social', d.razon_social || '', razon_social => setD({ razon_social }))}
            {field('d-rfc', 'RFC', d.rfc || '', rfc => setD({ rfc: rfc.toUpperCase() }))}
            {field('d-tel', 'Teléfono', d.telefono || '', telefono => setD({ telefono }))}
            {field('d-correo', 'Correo', d.correo || '', correo => setD({ correo }))}
            {field('d-web', 'Sitio web', d.sitio_web || '', sitio_web => setD({ sitio_web }), '', 'sm:col-span-2')}
            <div className="sm:col-span-2 space-y-1">
              <p className="text-[11px] text-slate-500">Dirección (hasta 4 líneas)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(d.direccion || []).map((line, i) => (
                  <Input key={i} aria-label={`Dirección, línea ${i + 1}`} value={line} disabled={saving} placeholder={`Línea ${i + 1}`}
                    onChange={e => setD({ direccion: (d.direccion || []).map((l, j) => j === i ? e.target.value : l) })} className={inputCls} />
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            {field('d-logo', 'Logo (URL https:// pública)', d.logo_url || '', logo_url => setD({ logo_url }), 'https://…')}
            <div className="h-24 rounded-lg border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
              {d.logo_url && /^https:\/\//.test(d.logo_url) && !logoBroken
                ? <img src={d.logo_url} alt="Logo" className="max-h-20 max-w-full object-contain" onError={() => setLogoBroken(true)} />
                : <span className="text-[11px] text-slate-400">{logoBroken ? 'No se pudo cargar la imagen' : 'Sin logo'}</span>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="d-color" className="text-[11px] text-slate-500">Color</Label>
              <div className="flex gap-2">
                <input type="color" aria-label="Elegir color" value={/^#[0-9a-fA-F]{6}$/.test(d.color || '') ? d.color : '#2f3b52'} disabled={saving} onChange={e => setD({ color: e.target.value })} className="h-9 w-12 rounded-lg border border-slate-200 bg-white p-1" />
                <Input id="d-color" value={d.color || ''} disabled={saving} onChange={e => setD({ color: e.target.value })} className={cn(inputCls, 'font-mono text-xs')} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field('f-ciudad', 'Ciudad de emisión', draft.ciudad_emision || '', ciudad_emision => setF({ ciudad_emision }))}
          {field('f-firma', 'Firma', draft.firma || '', firma => setF({ firma }))}
          <div className="sm:col-span-2 space-y-1">
            <Label htmlFor="f-nota" className="text-[11px] text-slate-500">Nota al pie</Label>
            <Textarea id="f-nota" rows={2} value={draft.nota_pie || ''} disabled={saving} onChange={e => setF({ nota_pie: e.target.value })} className="text-sm" />
          </div>
        </div>

        <div className="mt-5 space-y-2 max-w-xl">
          <Label className={labelCls}>Formato de Prebill por omisión</Label>
          <ChoiceCards name="Formato de Prebill" options={{ carta: 'Carta: resumen con totales', detallado: 'Detallado: cada tiempo y gasto' }} value={draft.prebill_formato} onChange={prebill_formato => setF({ prebill_formato })} disabled={saving} />
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field('f-razon', 'Campo de razón social del cliente en Books', draft.campo_razon_social || '', campo_razon_social => setF({ campo_razon_social }), 'company_name')}
          {field('f-rfc', 'Campo de RFC del cliente en Books', draft.campo_rfc || '', campo_rfc => setF({ campo_rfc }), 'tax_reg_no')}
        </div>
        <p className={cn(hintCls, 'mt-1')}>api_name del campo personalizado del contacto; vacío = el campo estándar de Books.</p>
      </Section>

      <Section icon={Landmark} title="Datos de pago" subtitle="Cada formato imprime solo las cuentas de su moneda, o las que no tienen moneda. Hasta 6 cuentas."
        actions={draft.datos_bancarios.length < 6 && (
          <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" disabled={saving} onClick={() => setF({ datos_bancarios: [...draft.datos_bancarios, { moneda: monedas.base }] })}><Plus className="w-3.5 h-3.5" />Agregar cuenta</Button>
        )}>
        {!draft.datos_bancarios.length && <p className="text-xs text-slate-500">Sin cuentas. Los formatos no mostrarán datos de pago.</p>}
        <div className="space-y-3">
          {draft.datos_bancarios.map((c, i) => (
            <div key={i} className="rounded-lg border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Cuenta {i + 1}</span>
                  <Select value={c.moneda || 'todas'} onValueChange={v => setCuenta(i, { moneda: v === 'todas' ? '' : v })} disabled={saving}>
                    <SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Cualquier moneda</SelectItem>
                      {opcionesMoneda(monedas, c.moneda).map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="button" variant="outline" size="icon" className="h-8 w-8 text-red-600" aria-label={`Quitar cuenta ${i + 1}`} disabled={saving}
                  onClick={() => setF({ datos_bancarios: draft.datos_bancarios.filter((_, j) => j !== i) })}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {CUENTA_CAMPOS.map(([key, label]) => field(`c${i}-${key}`, label, c[key] || '', v => setCuenta(i, { [key]: v })))}
              </div>
            </div>
          ))}
        </div>
        <SaveBar dirty={Object.keys(patch).length > 0} saving={saving} error={error} onSave={() => void save({ formatos: patch }, 'Membrete y datos de pago guardados.')}
          onReset={() => void reset('formatos', 'el membrete y los datos de pago')} />
      </Section>
    </div>
  )
}
