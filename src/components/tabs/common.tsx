import type { ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { cardCls, gradientBtnCls, sectionIconCls, sectionTitleCls } from '@/lib/ui'
import type { Config, ConfigResponse, Opciones, Seccion } from '@/lib/despacho'

// Lo que cada pestaña de configuración recibe de App.
export interface ConfigTabProps {
  org: string
  config: Config
  opciones: Opciones
  saving: boolean
  // Guarda un cambio parcial (solo lo que cambió) y actualiza la configuración en pantalla.
  save: (patch: Partial<Record<Seccion, unknown>>, mensaje: string, confirmar?: string) => Promise<ConfigResponse | null>
  reset: (seccion: Seccion, nombre: string) => Promise<void>
}

export function Section({ icon: Icon, title, subtitle, children, actions }: { icon: React.ComponentType<{ className?: string }>; title: string; subtitle?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className={cn(cardCls, 'relative z-10')}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><Icon className={sectionIconCls} /><span className={sectionTitleCls}>{title}</span></div>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  )
}

// Opciones de la API como tarjetas seleccionables (radio).
export function ChoiceCards({ name, options, value, onChange, disabled }: { name: string; options: Record<string, string>; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {Object.entries(options).map(([key, label]) => {
        const [title, ...rest] = label.split(':')
        const active = value === key
        return (
          <button key={key} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => onChange(key)}
            className={cn('text-left rounded-lg border p-3 transition-all disabled:opacity-60', active ? 'border-theme-from bg-theme-light ring-1 ring-theme-from/30' : 'border-slate-200 bg-white hover:bg-slate-50')}>
            <span className={cn('block text-sm font-semibold', active ? 'text-theme-text' : 'text-slate-700')}>{title.trim()}</span>
            {rest.length > 0 && <span className="block text-[11px] text-slate-500 mt-0.5">{rest.join(':').trim()}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function SaveBar({ dirty, saving, error, onSave, onReset, resetLabel = 'Valores por omisión' }: { dirty: boolean; saving: boolean; error?: string; onSave: () => void; onReset?: () => void; resetLabel?: string }) {
  return (
    <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        {error ? <p role="alert" className="text-xs text-red-700">{error}</p>
          : <p className="text-[11px] text-slate-500">{dirty ? 'Hay cambios sin guardar.' : 'Sin cambios.'} Aplica a todo el despacho.</p>}
      </div>
      <div className="flex gap-2 shrink-0">
        {onReset && (
          <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 border-slate-200 text-slate-600" disabled={saving} onClick={onReset}>
            <RotateCcw className="w-3.5 h-3.5" />{resetLabel}
          </Button>
        )}
        <Button type="button" size="sm" className={cn('h-9 border-0 disabled:opacity-50', gradientBtnCls)} disabled={!dirty || !!error || saving} onClick={onSave}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
    </div>
  )
}

export const hintCls = 'text-[11px] text-slate-500'
