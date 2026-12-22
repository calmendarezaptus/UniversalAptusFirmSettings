import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ListChecks, Package, RefreshCw, SearchCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { SearchSelect } from '@/components/SearchSelect'
import { cn } from '@/lib/utils'
import { gradientBtnCls } from '@/lib/ui'
import { conceptoFalta, formatMoney, getArticulos, getConceptos, getFaltantes, ORIGEN_LABEL, patchConcepto, type Articulo, type Concepto, type Faltantes, type Option } from '@/lib/despacho'
import { hintCls, Section } from './common'
import { conImpuesto, impuestoDespacho } from '@/lib/perfil'

const QUE_JUNTA: Record<string, string> = {
  honorarios: 'Todos los tiempos de la Prebill',
  honorarios_fijos: 'Cuotas fijas e igualas',
  gastos: 'Gastos tipo gasto (con IVA)',
  reembolsos: 'Gastos tipo reembolso (sin IVA)',
}
const describe = (x: unknown) => typeof x === 'string' ? x
  : x && typeof x === 'object' ? String((x as Record<string, unknown>).nombre ?? (x as Record<string, unknown>).articulo ?? (x as Record<string, unknown>).error ?? JSON.stringify(x)) : String(x)

export function ConceptosTab({ org, run, saving }: { org: string; run: (action: () => Promise<void>, errorTitle: string) => Promise<void>; saving: boolean }) {
  const [conceptos, setConceptos] = useState<Concepto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true); setError('')
    try { setConceptos(await getConceptos(org)) } catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar los conceptos.') } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [org]) // eslint-disable-line react-hooks/exhaustive-deps

  const [articulos, setArticulos] = useState<{ rows: Articulo[]; loading: boolean; error: string }>({ rows: [], loading: false, error: '' })
  const loadArticulos = async () => {
    setArticulos(s => ({ ...s, loading: true, error: '' }))
    try { setArticulos({ rows: await getArticulos(org), loading: false, error: '' }) }
    catch (e) { setArticulos({ rows: [], loading: false, error: e instanceof Error ? e.message : 'No se pudieron cargar los artículos de Books.' }) }
  }
  const options: Option[] = useMemo(() => articulos.rows
    .filter(a => a.status !== 'inactive')
    .map(a => ({ ID: String(a.zoho_id), display: a.nombre, secondary: [a.rate != null ? formatMoney(a.rate) : null, a.unidad].filter(Boolean).join(' · ') || undefined })), [articulos.rows])

  // Cambios por concepto: { clave: { es?: id, en?: id } }
  const [edits, setEdits] = useState<Record<string, { es?: string; en?: string }>>({})
  const startEdit = (c: Concepto) => { setEdits(e => ({ ...e, [c.clave]: { es: c.es?.item_id || '', en: c.en?.item_id || '' } })); if (!articulos.rows.length && !articulos.loading) void loadArticulos() }
  const guardar = (c: Concepto) => run(async () => {
    const e = edits[c.clave]; if (!e) return
    const body: { item_id_es?: string; item_id_en?: string } = {}
    if (e.es && e.es !== (c.es?.item_id || '')) body.item_id_es = e.es
    if (e.en && e.en !== (c.en?.item_id || '')) body.item_id_en = e.en
    if (!Object.keys(body).length) { setEdits(x => { const { [c.clave]: _, ...rest } = x; return rest }); return }
    await patchConcepto(org, c.clave, body)
    setEdits(x => { const { [c.clave]: _, ...rest } = x; return rest })
    toast.success(`${c.nombre_es}: artículo actualizado.`)
    await load()
  }, 'No se guardó el concepto')

  const [faltantes, setFaltantes] = useState<Faltantes | null>(null)
  const revisar = () => run(async () => { setFaltantes(await getFaltantes(org)) }, 'No se pudo revisar')
  const sinArticulo = conceptos.filter(conceptoFalta)

  const lado = (c: Concepto, idioma: 'es' | 'en') => {
    const a = c[idioma]
    const nombre = idioma === 'es' ? c.nombre_es : c.nombre_en
    const editing = edits[c.clave]
    if (editing) {
      return (
        <SearchSelect label={`${idioma === 'es' ? 'Español' : 'Inglés'} (${nombre})`} icon={<Package className="w-3.5 h-3.5 text-slate-400" />} options={options} value={editing[idioma] || ''}
          onChange={id => setEdits(x => ({ ...x, [c.clave]: { ...x[c.clave], [idioma]: id } }))} loading={articulos.loading} placeholder="Elegir artículo" searchPlaceholder="Buscar artículo de Books..."
          emptyText="No se encontraron artículos." onRefresh={() => void loadArticulos()} allowClear={false} />
      )
    }
    return (
      <div className="min-w-0">
        <p className="text-[11px] text-slate-500">{idioma === 'es' ? 'Español' : 'Inglés'} · {nombre}</p>
        {a?.item_id
          ? <p className="text-sm text-slate-800 truncate">{a.nombre_books || a.item_id} <span className="ml-1 text-[10px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">{ORIGEN_LABEL[a.origen || ''] || a.origen}</span></p>
          : <p className="text-sm text-amber-700 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" />Sin artículo en Books</p>}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Section icon={ListChecks} title="Conceptos de factura"
        subtitle="Cada concepto es una línea de la factura y se liga a un artículo de Books en español y otro en inglés. Sin vínculo, se usa el artículo con exactamente ese nombre."
        actions={<button type="button" onClick={() => void load()} disabled={loading} aria-label="Actualizar conceptos" className="w-8 h-8 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={cn('w-3.5 h-3.5 text-slate-500', loading && 'animate-spin')} /></button>}>
        {error && <p role="alert" className="text-xs text-red-700 mb-3 rounded-lg border border-red-200 bg-red-50 p-2">{error}</p>}
        {!!sinArticulo.length && (
          <p role="alert" className="text-xs text-amber-800 mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />No se puede facturar una Prebill que use {sinArticulo.map(c => c.nombre_es).join(', ')} hasta que tenga artículo en los dos idiomas.
          </p>
        )}
        {loading && !conceptos.length ? <p className="text-xs text-slate-500">Cargando conceptos…</p> : (
          <ul className="divide-y divide-slate-100">
            {conceptos.map(c => (
              <li key={c.clave} className="py-3 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr_auto] gap-3 lg:items-center">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{c.nombre_es} <span className="text-slate-400 font-normal">/ {c.nombre_en}</span></p>
                  <p className="text-[11px] text-slate-500">{conImpuesto(QUE_JUNTA[c.clave] || c.clave, impuestoDespacho())}</p>
                </div>
                {lado(c, 'es')}
                {lado(c, 'en')}
                <div className="flex gap-2 lg:justify-end">
                  {edits[c.clave] ? (
                    <>
                      <Button variant="outline" size="sm" className="h-9" disabled={saving} onClick={() => setEdits(x => { const { [c.clave]: _, ...rest } = x; return rest })}>Cancelar</Button>
                      <Button size="sm" className={cn('h-9 border-0', gradientBtnCls)} disabled={saving} onClick={() => void guardar(c)}>Guardar</Button>
                    </>
                  ) : <Button variant="outline" size="sm" className="h-9 border-slate-200" disabled={saving} onClick={() => startEdit(c)}>Cambiar artículo</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {articulos.error && <p role="alert" className="mt-2 text-[11px] text-red-700">{articulos.error}</p>}
        <p className={cn(hintCls, 'mt-3')}>Solo se liga a artículos que ya existen en Books; desde aquí no se crean artículos.</p>
      </Section>

      <Section icon={SearchCheck} title="Artículos faltantes en Books" subtitle="Revisa qué artículos de los conceptos no existen en Books. Solo consulta: no crea nada."
        actions={<Button variant="outline" size="sm" className="h-8 gap-1.5" disabled={saving} onClick={() => void revisar()}><SearchCheck className="w-3.5 h-3.5" />Revisar</Button>}>
        {!faltantes ? <p className="text-xs text-slate-500">Pulsa "Revisar" para consultar.</p>
          : !faltantes.faltan?.length
            ? <p className="text-sm text-emerald-700 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />Todos los artículos existen en Books.</p>
            : (
              <div>
                <p className="text-sm text-amber-800 mb-2">Faltan {faltantes.faltan.length} artículo(s):</p>
                <ul className="list-disc pl-5 text-sm text-slate-700">{faltantes.faltan.map((f, i) => <li key={i}>{describe(f)}</li>)}</ul>
                <p className={cn(hintCls, 'mt-2')}>Créalos en Books (Artículos) con ese nombre, o liga el concepto a otro artículo arriba.</p>
              </div>
            )}
      </Section>
    </div>
  )
}
