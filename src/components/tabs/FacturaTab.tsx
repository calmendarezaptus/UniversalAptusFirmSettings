import { useEffect, useMemo, useState } from 'react'
import { FileText, Link2, Timer } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { SearchSelect } from '@/components/SearchSelect'
import { labelCls } from '@/lib/ui'
import { diffSection, getUsuariosBooks, type Config, type Option, type UsuarioBooks } from '@/lib/despacho'
import { ChoiceCards, hintCls, SaveBar, Section, type ConfigTabProps } from './common'

const MODOS: Record<string, string> = {
  concepto: 'Resumida: una línea por concepto (HONORARIOS, GASTOS…)',
  tarea: 'Por tarea: una línea de honorarios por tarea (horas sumadas)',
  detallado: 'Por cada tiempo: una línea por cada tiempo, gasto y cargo',
}
const LINEAS: Record<string, string> = {
  con_articulo: 'Con artículo: cada línea usa el artículo de Books de su concepto',
  sin_articulo: 'Sin artículo: líneas sueltas, sin artículo de Books',
}

export function FacturaTab({ org, config, opciones, saving, save, reset }: ConfigTabProps) {
  // ── Factura ──
  const [factura, setFactura] = useState<Config['factura']>(config.factura)
  useEffect(() => setFactura(config.factura), [config.factura])
  const facturaDiff = diffSection(config.factura, factura)
  const guardarFactura = () => void save({ factura: facturaDiff }, 'Formato de factura guardado.',
    facturaDiff.modo ? `¿Cambiar el formato de factura a "${(opciones.modos_factura?.[factura.modo] || MODOS[factura.modo] || factura.modo).split(':')[0]}"?\n\nAplica a las facturas que se creen desde ahora; las que ya existen en Books no cambian.` : undefined)

  // ── Captura (respaldo en Books) ──
  const [respaldo, setRespaldo] = useState<Config['respaldo']>(config.respaldo)
  useEffect(() => setRespaldo(config.respaldo), [config.respaldo])
  const respaldoDiff = diffSection(config.respaldo, respaldo)
  const respaldoError = !respaldo.exigir_usuario_books && !respaldo.usuario_books_omision ? 'Elige el usuario de Books por omisión.' : ''
  const [usuarios, setUsuarios] = useState<{ rows: UsuarioBooks[]; loading: boolean; error: string }>({ rows: [], loading: false, error: '' })
  const loadUsuarios = async () => {
    setUsuarios(s => ({ ...s, loading: true, error: '' }))
    try { setUsuarios({ rows: await getUsuariosBooks(org), loading: false, error: '' }) }
    catch (e) { setUsuarios({ rows: [], loading: false, error: e instanceof Error ? e.message : 'No se pudieron cargar los usuarios de Books.' }) }
  }
  useEffect(() => { if (!respaldo.exigir_usuario_books && !usuarios.rows.length && !usuarios.loading) void loadUsuarios() }, [respaldo.exigir_usuario_books]) // eslint-disable-line react-hooks/exhaustive-deps
  const usuarioOptions: Option[] = useMemo(() => {
    const options: Option[] = usuarios.rows.map(u => ({ ID: String(u.zoho_id), display: u.nombre, secondary: [u.email, u.status === 'active' ? null : u.status].filter(Boolean).join(' · '), fotoUrl: u.foto_url }))
    if (respaldo.usuario_books_omision && !options.some(o => o.ID === respaldo.usuario_books_omision)) options.unshift({ ID: respaldo.usuario_books_omision, display: 'Usuario configurado', secondary: respaldo.usuario_books_omision })
    return options
  }, [usuarios.rows, respaldo.usuario_books_omision])
  const guardarRespaldo = () => void save({ respaldo: respaldoDiff }, 'Captura de tiempos guardada.',
    respaldoDiff.exigir_usuario_books === false ? '¿Permitir capturar tiempo a abogados sin usuario de Books?\n\nSus tiempos se mandarán a Books a nombre del usuario por omisión, con el nombre del abogado al inicio de la nota.' : undefined)

  return (
    <div className="space-y-4">
      <Section icon={FileText} title="Formato de la factura" subtitle="Cómo se arman las líneas de la factura en Books al facturar una Prebill.">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className={labelCls}>Líneas de honorarios</Label>
            <ChoiceCards name="Formato de factura" options={opciones.modos_factura || MODOS} value={factura.modo} onChange={modo => setFactura(f => ({ ...f, modo }))} disabled={saving} />
          </div>
          <div className="space-y-2">
            <Label className={labelCls}>Líneas detalladas</Label>
            <ChoiceCards name="Líneas detalladas" options={Object.fromEntries(Object.keys(opciones.lineas_detalladas || LINEAS).map(k => [k, LINEAS[k] || opciones.lineas_detalladas?.[k] || k]))}
              value={factura.lineas_detalladas} onChange={lineas_detalladas => setFactura(f => ({ ...f, lineas_detalladas }))} disabled={saving} />
            <p className={hintCls}>Aplica a los formatos "Por tarea" y "Por cada tiempo". Si una Prebill usa un concepto sin artículo de Books y aquí dice "Con artículo", no se podrá facturar.</p>
          </div>
        </div>
        <SaveBar dirty={Object.keys(facturaDiff).length > 0} saving={saving} onSave={guardarFactura} onReset={() => void reset('factura', 'el formato de factura')} />
      </Section>

      <Section icon={Timer} title="Captura de tiempos" subtitle="Cada tiempo se manda a Books a nombre del usuario de Books del abogado.">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Switch checked={respaldo.exigir_usuario_books} disabled={saving} onCheckedChange={(v: boolean) => setRespaldo(r => ({ ...r, exigir_usuario_books: v }))} className="mt-0.5 data-[state=checked]:bg-theme-from" />
            <div>
              <p className="text-sm font-medium text-slate-700">Exigir usuario de Books para capturar</p>
              <p className={hintCls}>{respaldo.exigir_usuario_books
                ? 'Un abogado sin usuario activo de Books no puede capturar tiempo.'
                : 'Un abogado sin usuario de Books sí captura: su tiempo va a Books a nombre del usuario por omisión, con su nombre al inicio de la nota.'}</p>
            </div>
          </div>
          {!respaldo.exigir_usuario_books && (
            <div className="max-w-md">
              <SearchSelect label="Usuario de Books por omisión *" icon={<Link2 className="w-3.5 h-3.5 text-slate-400" />} options={usuarioOptions} value={respaldo.usuario_books_omision}
                onChange={id => setRespaldo(r => ({ ...r, usuario_books_omision: id }))} loading={usuarios.loading} placeholder="Elegir usuario" searchPlaceholder="Buscar usuario de Books..."
                emptyText="No se encontraron usuarios." onRefresh={() => void loadUsuarios()} withAvatar />
              {usuarios.error && <p role="alert" className="mt-1 text-[11px] text-red-700">{usuarios.error}</p>}
            </div>
          )}
        </div>
        <SaveBar dirty={Object.keys(respaldoDiff).length > 0} saving={saving} error={respaldoError} onSave={guardarRespaldo} onReset={() => void reset('respaldo', 'la captura de tiempos')} />
      </Section>
    </div>
  )
}
