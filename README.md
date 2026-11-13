# Configuración del despacho

Cómo trabaja el despacho en Aptus (ReportesSandbox): formato de la factura, captura sin usuario de
Books, de dónde salen los responsables, CFDI, membrete y datos de pago, conceptos de factura y
catálogos (niveles de abogado, tareas estándar y categorías de gasto). Mismo stack y diseño que las
capturas (React + Vite + TypeScript, Tailwind CSS v4, shadcn/ui `new-york`), tema **Esmeralda**
(proyecto Configuración). **No escribe en Books:** los conceptos solo se ligan a artículos que ya
existen, y "Artículos faltantes" solo consulta.

## Pestañas

- **Factura y captura:** líneas de honorarios (resumida, por tarea o por cada tiempo), líneas con o sin
  artículo; exigir usuario de Books para capturar o usar uno por omisión.
- **Responsables:** fuentes en orden para facturación y cobranza (campo del cliente, rol en el
  proyecto de Books, abogados asignados) y por cuál agrupa el WIP.
- **Conceptos de factura:** artículo de Books en español e inglés de cada concepto; revisar faltantes.
- **Catálogos:** niveles con su tarifa por moneda (alta, edición, borrar), tareas estándar y
  categorías de gasto (alta, edición, desactivar).
- **Membrete y pago:** datos del despacho, logo, color, dirección, nota al pie, formato de Prebill y
  hasta 6 cuentas bancarias.
- **CFDI:** sin CFDI, registro interno o Zoho Creator (con sus reportes y campos).

Cada sección manda solo lo que cambió y tiene "Valores por omisión". Cambiar el formato de factura,
permitir capturar sin usuario de Books, restablecer, desactivar y borrar piden confirmación.

## Backend (función `aptus_settings_services`)

`GET/PATCH config-despacho`, `POST config-despacho/restablecer`, `GET conceptos-factura`,
`PATCH conceptos-factura/:clave`, `GET conceptos-factura/faltantes`, `GET articulos-books`,
`GET usuarios-books`, catálogos `tipos-abogado`, `tareas-estandar`, `categorias-gasto`. Base:
`VITE_API_BASE_URL` o la URL de respaldo en `src/lib/api.ts`. En desarrollo, `/api` por el proxy de Vite.

## Comandos

```bash
npm install
npm run dev
npm test
npm run build   # salida: dist
```
