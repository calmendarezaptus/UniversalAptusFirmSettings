import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const toModule = source => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext } }).outputText).toString('base64')
const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8')
const api = read('../src/lib/api.ts').replace('import.meta.env.DEV', 'true').replace('import.meta.env.VITE_API_BASE_URL', 'undefined').replace('import.meta.env.VITE_CALENDAR_URL', 'undefined').replace('import.meta.env.VITE_LAWYERS_URL', 'undefined')
const lib = await import(toModule(read('../src/lib/despacho.ts').replace("from './api'", `from '${toModule(api)}'`)))

test('diffSection solo devuelve lo que cambió (listas y objetos completos)', () => {
  const before = { modo: 'concepto', lineas_detalladas: 'con_articulo', lista: [1, 2] }
  assert.deepEqual(lib.diffSection(before, { ...before }), {})
  assert.deepEqual(lib.diffSection(before, { ...before, modo: 'tarea', lista: [1, 2, 3] }), { modo: 'tarea', lista: [1, 2, 3] })
})

test('fuentes de responsables: api_name cf_, rol requerido, de 1 a 5', () => {
  assert.deepEqual(lib.validateFuentes('F', [{ tipo: 'campo_cliente', campo: ' cf_x ', rol: 'y' }, { tipo: 'rol_proyecto', rol: ' Admin ' }, { tipo: 'local', campo: 'z' }]),
    [{ tipo: 'campo_cliente', campo: 'cf_x' }, { tipo: 'rol_proyecto', rol: 'Admin' }, { tipo: 'local' }])
  assert.throws(() => lib.validateFuentes('F', []), /entre 1 y 5/)
  assert.throws(() => lib.validateFuentes('F', Array(6).fill({ tipo: 'local' })), /entre 1 y 5/)
  assert.throws(() => lib.validateFuentes('F', [{ tipo: 'campo_cliente', campo: 'analista' }]), /cf_/)
  assert.throws(() => lib.validateFuentes('F', [{ tipo: 'rol_proyecto', rol: ' ' }]), /rol/)
})

test('membrete: nombre, color, logo https, 4 líneas, cuentas con banco/cuenta/CLABE', () => {
  const base = { despacho: { nombre: ' Despacho ', color: '#2f3b52', logo_url: '', direccion: ['Av. 1', '', 'CDMX', ''] }, datos_bancarios: [{ moneda: '', banco: ' Banco ', clabe: '' }], prebill_formato: 'carta' }
  const out = lib.cleanFormatos(base)
  assert.equal(out.despacho.nombre, 'Despacho')
  assert.deepEqual(out.despacho.direccion, ['Av. 1', 'CDMX'])
  assert.deepEqual(out.datos_bancarios, [{ banco: 'Banco' }])
  assert.throws(() => lib.cleanFormatos({ ...base, despacho: { ...base.despacho, nombre: ' ' } }), /nombre/)
  assert.throws(() => lib.cleanFormatos({ ...base, despacho: { ...base.despacho, color: 'rojo' } }), /color/)
  assert.throws(() => lib.cleanFormatos({ ...base, despacho: { ...base.despacho, logo_url: 'http://x/logo.png' } }), /https/)
  assert.throws(() => lib.cleanFormatos({ ...base, datos_bancarios: [{ moneda: 'MXN', beneficiario: 'X' }] }), /Cuenta 1/)
  assert.throws(() => lib.cleanFormatos({ ...base, datos_bancarios: Array(7).fill({ banco: 'B' }) }), /6/)
})

test('catálogos: alta pide lo necesario; edición solo manda cambios', () => {
  const nivel = { id: 3, nombre: 'Junior', tarifas: { MXN: 800, USD: 45, EUR: null } }
  const f = lib.formFromNivel(nivel)
  assert.deepEqual(lib.buildNivel(nivel, f), {})
  assert.deepEqual(lib.buildNivel(nivel, { ...f, tarifas: { MXN: '1,000', USD: '', EUR: '40' } }), { tarifa_mxn: 1000, tarifa_usd: null, tarifa_eur: 40 })
  assert.deepEqual(lib.buildNivel(null, { ...lib.emptyForm(), nombre: ' Socio ', tarifas: { MXN: '3500', USD: '', EUR: '' } }), { nombre: 'Socio', tarifa_mxn: 3500 })
  // Ríos Legal: niveles en DOP y USD; una tarifa vieja en EUR se conserva al editar
  const dop = { id: 1, nombre: 'Abogado Asociado', tarifas: { USD: 100, DOP: 3600 } }
  assert.deepEqual(Object.keys(lib.formFromNivel(dop, ['DOP', 'USD']).tarifas), ['DOP', 'USD'])
  assert.deepEqual(Object.keys(lib.formFromNivel({ ...dop, tarifas: { EUR: 5 } }, ['DOP', 'USD']).tarifas), ['DOP', 'USD', 'EUR'])
  assert.deepEqual(lib.buildNivel(dop, { ...lib.formFromNivel(dop, ['DOP', 'USD']), tarifas: { DOP: '4,000', USD: '100' } }), { tarifa_dop: 4000 })
  assert.deepEqual(lib.buildNivel(null, { ...lib.emptyForm(['DOP', 'USD']), nombre: 'Socio', tarifas: { DOP: '5000', USD: '' } }), { nombre: 'Socio', tarifa_dop: 5000 })
  assert.throws(() => lib.buildNivel(null, { ...lib.emptyForm(), nombre: 'Socio' }), /al menos una tarifa/)
  assert.throws(() => lib.buildNivel(nivel, { ...f, tarifas: { ...f.tarifas, MXN: '9.999' } }), /MXN/)

  const tarea = { id: 9, nombre: 'Juntas', codigo_utbms: 'L120', facturable: 1, activo: 1 }
  assert.deepEqual(lib.buildTarea(tarea, lib.formFromTarea(tarea)), {})
  assert.deepEqual(lib.buildTarea(tarea, { ...lib.formFromTarea(tarea), facturable: false, activo: false, codigo_utbms: 'l130' }), { codigo_utbms: 'L130', facturable: 0, activo: false })
  assert.deepEqual(lib.buildTarea(null, { ...lib.emptyForm(), nombre: 'Nueva' }), { nombre: 'Nueva' })
  assert.throws(() => lib.buildTarea(null, { ...lib.emptyForm(), nombre: 'X', codigo_utbms: 'E-1' }), /UTBMS/)

  const cat = { id: 2, nombre: 'Notario', codigo_utbms: '', tipo: 'reembolso', activo: 1 }
  assert.deepEqual(lib.buildCategoria(cat, lib.formFromCategoria(cat)), {})
  assert.deepEqual(lib.buildCategoria(cat, { ...lib.formFromCategoria(cat), tipo: 'gasto' }), { tipo: 'gasto' })
  assert.deepEqual(lib.buildCategoria(null, { ...lib.emptyForm(), nombre: 'Peritos', tipo: 'reembolso', codigo_utbms: 'e107' }), { nombre: 'Peritos', codigo_utbms: 'E107', tipo: 'reembolso' })
})
