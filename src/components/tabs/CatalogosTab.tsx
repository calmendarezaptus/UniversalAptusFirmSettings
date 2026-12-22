import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Layers, Plus, RefreshCw, Tags, Trash2, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { gradientBtnCls, inputCls, labelCls } from '@/lib/ui'
import {
  buildCategoria, buildNivel, buildTarea, createItem, deleteNivel, emptyForm, formatMoney, formFromCategoria, formFromNivel, formFromTarea,
  getCategorias, getNiveles, getTareas, updateItem,
  type Catalogo, type Categoria, type ItemForm, type Nivel, type Tarea,
} from '@/lib/despacho'
import { hintCls, Section } from './common'
import { opcionesMoneda, useMonedas } from '@/lib/monedas'
import { conImpuesto, impuestoDespacho } from '@/lib/perfil'

type Row = Nivel | Tarea | Categoria
const CATS: { id: Catalogo; label: string; singular: string; icon: typeof Layers; subtitle: string }[] = [
  { id: 'tipos-abogado', label: 'Niveles de abogado', singular: 'nivel', icon: Layers, subtitle: 'Socio, Asociado, Pasante… Cada nivel tiene su tarifa por hora en cada moneda (todos deberían tener tarifa en las monedas del despacho). Cambiarla no afecta los tiempos ya capturados.' },
  { id: 'tareas-estandar', label: 'Tareas estándar', singular: 'tarea', icon: Wrench, subtitle: 'Las tareas de la captura de tiempos, para todos los proyectos. Una tarea no facturable hace que sus tiempos nazcan como no cobrables.' },
  { id: 'categorias-gasto', label: 'Categorías de gasto', singular: 'categoría', icon: Tags, subtitle: 'Clasifican los gastos. El tipo es el que toman sus gastos por omisión: gasto (con IVA) o reembolso (sin IVA).' },
]
const activo = (r: Row) => !('activo' in r) || Number(r.activo) === 1

export function CatalogosTab({ org, run, saving }: { org: string; run: (action: () => Promise<void>, errorTitle: string) => Promise<void>; saving: boolean }) {
  const monedas = useMonedas(org)
  const [cat, setCat] = useState<Catalogo>('tipos-abogado')
  const meta = CATS.find(c => c.id === cat)!
  const [rows, setRows] = useState<Record<Catalogo, Row[]>>({ 'tipos-abogado': [], 'tareas-estandar': [], 'categorias-gasto': [] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const load = async (which: Catalogo = cat) => {
    setLoading(true); setError('')
    try {
      const data: Row[] = which === 'tipos-abogado' ? await getNiveles(org) : which === 'tareas-estandar' ? await getTareas(org) : await getCategorias(org)
      setRows(r => ({ ...r, [which]: data }))
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo.') } finally { setLoading(false) }
  }
  useEffect(() => { void load(cat) }, [cat, org]) // eslint-disable-line react-hooks/exhaustive-deps
  const [verInactivos, setVerInactivos] = useState(false)
  const lista = useMemo(() => rows[cat].filter(r => verInactivos || activo(r)), [rows, cat, verInactivos])
  const inactivos = rows[cat].filter(r => !activo(r)).length

  // ── Alta / edición ──
  const [editing, setEditing] = useState<{ row: Row | null } | null>(null)
  const [form, setForm] = useState<ItemForm>(() => emptyForm())
  const open = (row: Row | null) => {
    setEditing({ row })
    setForm(!row ? emptyForm(monedas.monedas) : cat === 'tipos-abogado' ? formFromNivel(row as Nivel, monedas.monedas) : cat === 'tareas-estandar' ? formFromTarea(row as Tarea) : formFromCategoria(row as Categoria))
  }
  const preview = useMemo(() => {
    if (!editing) return { body: {}, error: '' }
    try {
      const body = cat === 'tipos-abogado' ? buildNivel(editing.row as Nivel | null, form) : cat === 'tareas-estandar' ? buildTarea(editing.row as Tarea | null, form) : buildCategoria(editing.row as Categoria | null, form)
      return { body, error: '' }
    } catch (e) { return { body: {}, error: e instanceof Error ? e.message : 'Datos inválidos.' } }
  }, [editing, form, cat])
  const dirty = !!editing && (!editing.row || Object.keys(preview.body).length > 0)
  const guardar = () => run(async () => {
    if (!editing || preview.error) return
    if (editing.row) {
      if (!Object.keys(preview.body).length) return
      if (preview.body.activo === false && !window.confirm(`¿Desactivar "${editing.row.nombre}"?\n\nYa no aparecerá en las capturas. Lo ya capturado no cambia.`)) return
      await updateItem(org, cat, editing.row.id, preview.body)
      toast.success(`${meta.singular[0].toUpperCase() + meta.singular.slice(1)} actualizado${meta.singular === 'nivel' ? '' : 'a'}.`)
    } else {
      await createItem(org, cat, preview.body)
      toast.success(`${meta.singular[0].toUpperCase() + meta.singular.slice(1)} cread${meta.singular === 'nivel' ? 'o' : 'a'}.`)
    }
    setEditing(null)
    await load(cat)
  }, 'No se guardó')
  const borrarNivel = (n: Nivel) => run(async () => {
    if (!window.confirm(`¿Borrar el nivel "${n.nombre}"?\n\nTambién se borran sus tarifas. Si algún abogado lo usa, Aptus no lo dejará borrar.`)) return
    await deleteNivel(org, n.id)
    toast.success('Nivel borrado.')
    await load('tipos-abogado')
  }, 'No se borró el nivel')

  const detalle = (r: Row) => {
    if (cat === 'tipos-abogado') {
      const n = r as Nivel
      return (
        <>
          <p className="text-[11px] text-slate-500 flex flex-wrap gap-x-3">{opcionesMoneda(monedas, ...Object.keys(n.tarifas ?? {})).map(m => <span key={m}>{m}: {n.tarifas?.[m] == null ? '—' : formatMoney(n.tarifas[m]!)}</span>)}</p>
          {!!n.avisos_tarifa?.length && <p className="text-[11px] text-amber-700 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{n.avisos_tarifa.join(' · ')}</p>}
        </>
      )
    }
    const t = r as Tarea | Categoria
    return (
      <p className="text-[11px] text-slate-500 flex flex-wrap gap-x-2">
        <span>{t.codigo_utbms ? `UTBMS ${t.codigo_utbms}` : 'Sin código UTBMS'}</span>
        <span className="text-slate-300">·</span>
        {'facturable' in t ? <span>{Number(t.facturable) === 1 ? 'Facturable' : 'No facturable'}</span> : <span>{(t as Categoria).tipo === 'reembolso' ? `Reembolso (sin ${impuestoDespacho()})` : `Gasto (con ${impuestoDespacho()})`}</span>}
      </p>
    )
  }

  return (
    <>
      <div className="flex flex-wrap bg-slate-50 p-1 rounded-lg border border-slate-200 mb-4 w-fit max-w-full relative z-10" role="tablist" aria-label="Catálogo">
        {CATS.map(c => (
          <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
            className={cn('px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5', cat === c.id ? 'bg-gradient-to-r from-theme-from to-theme-to text-white shadow-sm' : 'text-slate-500 hover:bg-theme-light')}>
            <c.icon className="w-3.5 h-3.5" />{c.label}
          </button>
        ))}
      </div>
      <Section icon={meta.icon} title={meta.label} subtitle={conImpuesto(meta.subtitle, impuestoDespacho())}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {cat !== 'tipos-abogado' && (
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <Switch checked={verInactivos} onCheckedChange={(v: boolean) => setVerInactivos(v)} className="data-[state=checked]:bg-theme-from" />
                Mostrar inactivas{inactivos ? ` (${inactivos})` : ''}
              </label>
            )}
            <button type="button" onClick={() => void load(cat)} disabled={loading} aria-label="Actualizar" className="w-8 h-8 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={cn('w-3.5 h-3.5 text-slate-500', loading && 'animate-spin')} /></button>
            <Button size="sm" className={cn('h-8 gap-1.5 border-0', gradientBtnCls)} disabled={saving} onClick={() => open(null)}><Plus className="w-3.5 h-3.5" />Nuev{meta.singular === 'nivel' ? 'o' : 'a'} {meta.singular}</Button>
          </div>
        }>
        {error && <p role="alert" className="text-xs text-red-700 mb-3 rounded-lg border border-red-200 bg-red-50 p-2">{error}</p>}
        {loading && !rows[cat].length ? <p className="text-xs text-slate-500">Cargando…</p> : (
          <ul className="divide-y divide-slate-100">
            {lista.map(r => (
              <li key={r.id} className={cn('py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2', !activo(r) && 'opacity-60')}>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{r.nombre}{!activo(r) && <span className="ml-2 text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">Inactiva</span>}</p>
                  {detalle(r)}
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button variant="outline" size="sm" className="h-8 border-slate-200" disabled={saving} onClick={() => open(r)}>Editar</Button>
                  {cat === 'tipos-abogado' && <Button variant="outline" size="icon" className="h-8 w-8 text-red-600" aria-label={`Borrar ${r.nombre}`} disabled={saving} onClick={() => void borrarNivel(r as Nivel)}><Trash2 className="w-3.5 h-3.5" /></Button>}
                </div>
              </li>
            ))}
            {!lista.length && <li className="py-3 text-xs text-slate-500">Sin registros.</li>}
          </ul>
        )}
      </Section>

      <Dialog open={!!editing} onOpenChange={o => { if (!o && !saving) setEditing(null) }}>
        <DialogContent className="sm:max-w-lg">
          {editing && (
            <div inert={saving}>
              <DialogHeader>
                <DialogTitle>{editing.row ? `Editar ${meta.singular}` : `Nuev${meta.singular === 'nivel' ? 'o' : 'a'} ${meta.singular}`}</DialogTitle>
                <DialogDescription>{editing.row ? editing.row.nombre : meta.label}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="space-y-1">
                  <Label htmlFor="item-nombre" className={labelCls}>Nombre *</Label>
                  <Input id="item-nombre" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} className={inputCls} />
                </div>
                {cat === 'tipos-abogado' ? (
                  <div>
                    <p className={labelCls}>Tarifa por hora</p>
                    <div className="grid grid-cols-3 gap-3 mt-1">
                      {Object.keys(form.tarifas).map(m => (
                        <div key={m} className="space-y-1">
                          <Label htmlFor={`t-${m}`} className="text-[11px] text-slate-500">{m}</Label>
                          <Input id={`t-${m}`} inputMode="decimal" value={form.tarifas[m]} placeholder="—" onChange={e => setForm(f => ({ ...f, tarifas: { ...f.tarifas, [m]: e.target.value } }))} className={inputCls} />
                        </div>
                      ))}
                    </div>
                    <p className={cn(hintCls, 'mt-1')}>Vacía = sin tarifa en esa moneda. Es la tarifa de nivel 8 de la jerarquía: la ganan las de proyecto, cliente y la tarifa propia del abogado.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1 max-w-[200px]">
                      <Label htmlFor="item-utbms" className={labelCls}>Código UTBMS</Label>
                      <Input id="item-utbms" value={form.codigo_utbms} placeholder={cat === 'tareas-estandar' ? 'L210' : 'E107'} onChange={e => setForm(f => ({ ...f, codigo_utbms: e.target.value }))} className={cn(inputCls, 'font-mono')} />
                    </div>
                    {cat === 'tareas-estandar' ? (
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <Switch checked={form.facturable} onCheckedChange={(v: boolean) => setForm(f => ({ ...f, facturable: v }))} className="data-[state=checked]:bg-theme-from" />
                        {form.facturable ? 'Facturable' : 'No facturable: sus tiempos nacen como no cobrables'}
                      </label>
                    ) : (
                      <div className="flex bg-slate-50 p-1 rounded-lg border border-slate-200 w-fit" role="radiogroup" aria-label="Tipo">
                        {(['gasto', 'reembolso'] as const).map(t => (
                          <button key={t} type="button" role="radio" aria-checked={form.tipo === t} onClick={() => setForm(f => ({ ...f, tipo: t }))}
                            className={cn('px-3 py-1.5 text-xs font-semibold rounded-md', form.tipo === t ? 'bg-gradient-to-r from-theme-from to-theme-to text-white shadow-sm' : 'text-slate-500 hover:bg-theme-light')}>
                            {t === 'gasto' ? `Gasto (con ${impuestoDespacho()})` : `Reembolso (sin ${impuestoDespacho()})`}
                          </button>
                        ))}
                      </div>
                    )}
                    {editing.row && (
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <Switch checked={form.activo} onCheckedChange={(v: boolean) => setForm(f => ({ ...f, activo: v }))} className="data-[state=checked]:bg-theme-from" />
                        {form.activo ? 'Activa' : 'Inactiva: no aparece en las capturas'}
                      </label>
                    )}
                  </>
                )}
                {preview.error && <p role="alert" className="text-xs text-red-700">{preview.error}</p>}
              </div>
              <DialogFooter className="mt-6 gap-2">
                <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancelar</Button>
                <Button onClick={() => void guardar()} disabled={!dirty || !!preview.error || saving} className={cn('border-0 disabled:opacity-50', gradientBtnCls)}>{saving ? 'Guardando…' : 'Guardar'}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
