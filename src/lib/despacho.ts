import { API_BASE } from './api'

// Configuración del despacho en Aptus (ReportesSandbox) vía aptus_settings_services: cómo sale la
// factura, captura sin usuario de Books, de dónde salen los responsables, CFDI, membrete, conceptos
// de factura y catálogos. No escribe en Books: los conceptos solo se ligan a artículos que ya existen.
export interface Option { ID: string; display: string; secondary?: string; fotoUrl?: string }

// Monedas: las del despacho (src/lib/monedas.ts); sin datos, MXN, USD y EUR como antes.
export const MONEDAS: readonly string[] = ['MXN', 'USD', 'EUR']
export type Moneda = string

export type TipoFuente = 'campo_cliente' | 'rol_proyecto' | 'local'
export interface Fuente { tipo: TipoFuente; campo?: string; rol?: string }
export interface CuentaBancaria {
  moneda?: string; banco?: string; beneficiario?: string; cuenta?: string; clabe?: string; swift?: string
  sucursal?: string; banco_corresponsal?: string; notas?: string
}
export interface DatosDespacho {
  nombre: string; razon_social?: string; rfc?: string; direccion?: string[]; telefono?: string; sitio_web?: string
  correo?: string; logo_url?: string; color?: string
}
export interface Config {
  factura: { modo: string; lineas_detalladas: string }
  respaldo: { exigir_usuario_books: boolean; usuario_books_omision: string }
  responsables: { facturacion: { fuentes: Fuente[] }; cobranza: { fuentes: Fuente[] }; rol_wip: string }
  cfdi: {
    proveedor: string; solo_pagadas: boolean
    creator: { token_key: string; account_owner: string; app: string; reporte_timbrados: string; reporte_cancelados: string; campos: Record<string, string> }
  }
  formatos: {
    despacho: DatosDespacho; ciudad_emision?: string; datos_bancarios: CuentaBancaria[]; nota_pie?: string
    prebill_formato: string; firma?: string; campo_razon_social?: string; campo_rfc?: string
  }
}
export type Seccion = keyof Config
export interface Opciones {
  tipos_fuente_responsable?: Record<string, string>; roles?: Record<string, string>; modos_factura?: Record<string, string>
  lineas_detalladas?: Record<string, string>; proveedores_cfdi?: Record<string, string>
}
export interface ConfigResponse { config: Config; opciones?: Opciones }

export interface ArticuloLigado { item_id: string | null; nombre_books?: string | null; origen?: string | null }
export interface Concepto {
  clave: string; nombre_es: string; nombre_en: string; item_id_es?: string | null; item_id_en?: string | null
  es?: ArticuloLigado | null; en?: ArticuloLigado | null
}
export interface Articulo { zoho_id: string; nombre: string; status?: string; rate?: number; unidad?: string; descripcion?: string }
export interface Faltantes { confirmado?: boolean; faltan?: unknown[]; creados?: unknown[]; errores?: unknown[] }
export interface UsuarioBooks { zoho_id: string; nombre: string; email?: string; status?: string; foto_url?: string }

export interface Nivel { id: number; nombre: string; tarifas?: Partial<Record<Moneda, number | null>>; avisos_tarifa?: string[] }
export interface Tarea { id: number; nombre: string; codigo_utbms?: string | null; facturable: number; activo: number; orden?: number }
export interface Categoria { id: number; nombre: string; codigo_utbms?: string | null; tipo: 'gasto' | 'reembolso'; activo: number; orden?: number }

type Uncertain = Error & { uncertain?: boolean }
const fail = (message: string, uncertain: boolean) => Object.assign(new Error(message), { uncertain }) as Uncertain
const url = (org: string, path: string) => `${API_BASE}/${encodeURIComponent(org)}/${path}`

async function read<T>(org: string, path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url(org, path), { signal })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw new Error(data?.error || `No se pudo cargar ${path.split('?')[0]}.`)
  return data as T
}

// Red caída o respuesta sin la forma esperada = resultado incierto (como en las capturas).
async function write<T>(org: string, method: 'POST' | 'PATCH' | 'DELETE', path: string, body: unknown, ok: (data: unknown) => boolean): Promise<T> {
  let response: Response
  try {
    response = await fetch(url(org, path), { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) })
  } catch {
    throw fail('Se perdió la respuesta. Recarga para comprobar si el cambio se guardó.', true)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok && !data && response.status >= 400 && response.status < 500) {
    throw fail(response.status === 404 ? 'La función de Catalyst no tiene esta ruta (HTTP 404). Despliega la versión actual de aptus_settings_services.' : `El servidor rechazó la petición (HTTP ${response.status}).`, false)
  }
  if (!response.ok) {
    const uncertain = data?.outcome_unknown === true || !data?.stage
    throw fail(`${data?.error || 'No se pudo confirmar el cambio.'}${uncertain ? ' Recarga para comprobar si se guardó.' : ''}`, uncertain)
  }
  if (!ok(data)) throw fail('No se pudo confirmar el cambio. Recarga para comprobar si se guardó.', true)
  return data as T
}
const hasConfig = (d: unknown) => !!d && typeof (d as ConfigResponse).config === 'object'
const hasId = (d: unknown) => Number.isInteger((d as { id?: unknown })?.id)
const isObj = (d: unknown) => !!d && typeof d === 'object'

export const getConfig = (org: string) => read<ConfigResponse>(org, 'config-despacho')
export const patchConfig = (org: string, patch: Partial<Record<Seccion, unknown>>) => write<ConfigResponse>(org, 'PATCH', 'config-despacho', patch, hasConfig)
export const restablecer = (org: string, seccion: Seccion) => write<unknown>(org, 'POST', 'config-despacho/restablecer', { seccion }, isObj)
export const getUsuariosBooks = (org: string) => read<UsuarioBooks[]>(org, 'usuarios-books')

export const getConceptos = (org: string) => read<Concepto[]>(org, 'conceptos-factura')
export const getArticulos = (org: string) => read<Articulo[]>(org, 'articulos-books')
export const getFaltantes = (org: string) => read<Faltantes>(org, 'conceptos-factura/faltantes')
export const patchConcepto = (org: string, clave: string, body: { item_id_es?: string; item_id_en?: string }) => write<unknown>(org, 'PATCH', `conceptos-factura/${clave}`, body, isObj)

export type Catalogo = 'tipos-abogado' | 'tareas-estandar' | 'categorias-gasto'
export const getNiveles = (org: string) => read<Nivel[]>(org, 'tipos-abogado')
export const getTareas = (org: string) => read<Tarea[]>(org, 'tareas-estandar?todos=')
export const getCategorias = (org: string) => read<Categoria[]>(org, 'categorias-gasto?todos=')
export const createItem = <T,>(org: string, cat: Catalogo, body: Record<string, unknown>) => write<T>(org, 'POST', cat, body, hasId)
export const updateItem = <T,>(org: string, cat: Catalogo, id: number, body: Record<string, unknown>) => write<T>(org, 'PATCH', `${cat}/${id}`, body, hasId)
export const deleteNivel = (org: string, id: number) => write<unknown>(org, 'DELETE', `tipos-abogado/${id}`, undefined, () => true)

// ── Lógica pura (probada en tests/despacho.test.mjs) ─────────────────────────
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// Solo los campos que cambiaron dentro de una sección (listas y objetos se mandan completos).
export function diffSection<T extends object>(before: T, after: T): Partial<T> {
  const out: Partial<T> = {}
  for (const key of Object.keys(after) as (keyof T)[]) if (!same(before[key], after[key])) out[key] = after[key]
  return out
}

export function parseMonto(value: string, campo: string): number | null {
  const clean = value.trim().replace(/,/g, '')
  if (!clean) return null
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) throw new Error(`${campo}: escribe un monto válido con hasta 2 decimales.`)
  return Number(clean)
}

export function validateFuentes(rol: string, fuentes: Fuente[]): Fuente[] {
  if (fuentes.length < 1 || fuentes.length > 5) throw new Error(`${rol}: debe haber entre 1 y 5 fuentes.`)
  return fuentes.map((f, i) => {
    if (f.tipo === 'campo_cliente') {
      const campo = (f.campo || '').trim()
      if (!/^cf_\w+$/.test(campo)) throw new Error(`${rol}, fuente ${i + 1}: escribe el api_name del campo del cliente (empieza con cf_).`)
      return { tipo: f.tipo, campo }
    }
    if (f.tipo === 'rol_proyecto') {
      const rolBooks = (f.rol || '').trim()
      if (!rolBooks) throw new Error(`${rol}, fuente ${i + 1}: escribe el rol del proyecto en Books (ej. Admin Firm).`)
      return { tipo: f.tipo, rol: rolBooks }
    }
    return { tipo: 'local' }
  })
}

const CUENTA_KEYS: (keyof CuentaBancaria)[] = ['moneda', 'banco', 'beneficiario', 'cuenta', 'clabe', 'swift', 'sucursal', 'banco_corresponsal', 'notas']
export function cleanFormatos(f: Config['formatos']): Config['formatos'] {
  const d = f.despacho
  if (!d.nombre?.trim()) throw new Error('Membrete: el nombre del despacho es requerido.')
  if (d.color && !/^#[0-9a-fA-F]{6}$/.test(d.color)) throw new Error('Membrete: el color debe ser como #2f3b52.')
  if (d.logo_url && !/^https:\/\/\S+$/.test(d.logo_url.trim())) throw new Error('Membrete: el logo debe ser una imagen pública con https://.')
  const direccion = (d.direccion || []).map(l => l.trim()).filter(Boolean)
  if (direccion.length > 4) throw new Error('Membrete: la dirección tiene máximo 4 líneas.')
  if (f.datos_bancarios.length > 6) throw new Error('Datos de pago: máximo 6 cuentas.')
  const datos_bancarios = f.datos_bancarios.map((c, i) => {
    const out: CuentaBancaria = {}
    for (const k of CUENTA_KEYS) { const v = (c[k] || '').trim(); if (v) out[k] = v }
    if (!out.banco && !out.cuenta && !out.clabe) throw new Error(`Cuenta ${i + 1}: indica banco, cuenta o CLABE.`)
    return out
  })
  return { ...f, despacho: { ...d, nombre: d.nombre.trim(), logo_url: (d.logo_url || '').trim(), direccion }, datos_bancarios }
}

// ── Catálogos: formulario → cuerpo (solo lo que cambió al editar) ──
export interface ItemForm { nombre: string; tarifas: Record<string, string>; codigo_utbms: string; facturable: boolean; tipo: 'gasto' | 'reembolso'; activo: boolean }
const money2 = (n: number | null | undefined) => n == null ? '' : Number(n).toFixed(2)
export const emptyForm = (monedas: readonly string[] = MONEDAS): ItemForm => ({ nombre: '', tarifas: Object.fromEntries(monedas.map(m => [m, ''])), codigo_utbms: '', facturable: true, tipo: 'gasto', activo: true })
// Las monedas del despacho más las que ya tenga el nivel (una tarifa en EUR no se pierde al editar).
export const formFromNivel = (n: Nivel, monedas: readonly string[] = MONEDAS): ItemForm => ({ ...emptyForm(), nombre: n.nombre,
  tarifas: Object.fromEntries([...new Set([...monedas, ...Object.keys(n.tarifas ?? {})])].map(m => [m, money2(n.tarifas?.[m])])) })
export const formFromTarea = (t: Tarea): ItemForm => ({ ...emptyForm(), nombre: t.nombre, codigo_utbms: t.codigo_utbms || '', facturable: Number(t.facturable) === 1, activo: Number(t.activo) === 1 })
export const formFromCategoria = (c: Categoria): ItemForm => ({ ...emptyForm(), nombre: c.nombre, codigo_utbms: c.codigo_utbms || '', tipo: c.tipo, activo: Number(c.activo) === 1 })

function nombreUtbms(f: ItemForm, body: Record<string, unknown>, before: { nombre?: string; codigo_utbms?: string | null } | null) {
  const nombre = f.nombre.trim()
  if (!nombre) throw new Error('Escribe el nombre.')
  if (!before || nombre !== before.nombre) body.nombre = nombre
  const code = f.codigo_utbms.trim().toUpperCase()
  if (!/^[A-Z0-9]{0,10}$/.test(code)) throw new Error('El código UTBMS es como L210 o E107 (o vacío).')
  if (!before ? code : code !== (before.codigo_utbms || '')) body.codigo_utbms = code
}

export function buildNivel(before: Nivel | null, f: ItemForm): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  const nombre = f.nombre.trim()
  if (!nombre) throw new Error('Escribe el nombre del nivel.')
  if (!before || nombre !== before.nombre) body.nombre = nombre
  for (const m of Object.keys(f.tarifas)) {
    const value = parseMonto(f.tarifas[m], `Tarifa en ${m}`)
    const prev = before?.tarifas?.[m] ?? null
    if (!before) { if (value !== null) body['tarifa_' + m.toLowerCase()] = value; continue }
    if (value !== (prev == null ? null : Number(prev))) body['tarifa_' + m.toLowerCase()] = value
  }
  if (!before && !Object.keys(f.tarifas).some(m => ('tarifa_' + m.toLowerCase()) in body)) throw new Error('Indica al menos una tarifa por hora.')
  return body
}

export function buildTarea(before: Tarea | null, f: ItemForm): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  nombreUtbms(f, body, before)
  const fact = f.facturable ? 1 : 0
  if (!before ? fact === 0 : fact !== Number(before.facturable)) body.facturable = fact
  if (before && f.activo !== (Number(before.activo) === 1)) body.activo = f.activo
  return body
}

export function buildCategoria(before: Categoria | null, f: ItemForm): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  nombreUtbms(f, body, before)
  if (!before ? f.tipo !== 'gasto' : f.tipo !== before.tipo) body.tipo = f.tipo
  if (before && f.activo !== (Number(before.activo) === 1)) body.activo = f.activo
  return body
}

export const ORIGEN_LABEL: Record<string, string> = { vinculado: 'Vinculado', 'mismo nombre': 'Por nombre' }
export const conceptoFalta = (c: Concepto) => !c.es?.item_id || !c.en?.item_id

export const formatMoney = (value: number, moneda = '') => new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + (moneda ? ' ' + moneda : '')
