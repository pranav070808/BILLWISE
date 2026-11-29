import type { ComponentType, ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Check, ChevronDown, Info, MoreHorizontal, Search, X } from 'lucide-react'
import { formatCompactCurrency, formatCurrency } from './data'

export const cn = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ')

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn('brand-lockup', compact && 'brand-lockup--compact')} aria-label="BillWise">
      <img className="brand-logo" src="/billwise-logo.jpg" alt="BillWise" />
    </div>
  )
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  onClick,
  type = 'button',
  className,
  disabled,
}: {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'soft'
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  className?: string
  disabled?: boolean
}) {
  return <button type={type} className={cn('btn', `btn--${variant}`, `btn--${size}`, className)} onClick={onClick} disabled={disabled}>{icon}{children}</button>
}

export function IconButton({ label, children, onClick, active = false }: { label: string; children: ReactNode; onClick?: () => void; active?: boolean }) {
  return <button className={cn('icon-btn', active && 'icon-btn--active')} aria-label={label} title={label} onClick={onClick}>{children}</button>
}

export function StatusBadge({ children, tone = 'neutral', dot = true }: { children: ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'critical' | 'info'; dot?: boolean }) {
  return <span className={cn('status-badge', `status-badge--${tone}`)}>{dot && <span className="status-dot" />}{children}</span>
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="eyebrow">{children}</div>
}

export function SectionHeading({ eyebrow, title, detail, action }: { eyebrow?: string; title: string; detail?: string; action?: ReactNode }) {
  return <div className="section-heading"><div>{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}<h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>
}

export function StatCard({ label, value, meta, trend, tone = 'navy', icon }: { label: string; value: string; meta: string; trend?: string; tone?: 'navy' | 'blue' | 'green' | 'amber' | 'espresso'; icon: ReactNode }) {
  const isPositive = trend?.startsWith('+')
  return <article className={cn('stat-card', `stat-card--${tone}`)}>
    <div className="stat-card__top"><span className="stat-label">{label}</span><span className="stat-icon">{icon}</span></div>
    <div className="stat-value">{value}</div>
    <div className="stat-card__footer"><span>{meta}</span>{trend && <span className={cn('trend', isPositive ? 'trend--up' : 'trend--down')}>{isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{trend}</span>}</div>
  </article>
}

export function MiniSparkline({ values, color = '#8298AC' }: { values: number[]; color?: string }) {
  const max = Math.max(...values)
  const min = Math.min(...values)
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${34 - ((v - min) / Math.max(max - min, 1)) * 27}`).join(' ')
  return <svg className="mini-sparkline" viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke={color} strokeWidth="2.4" points={points} strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export function ExpenditureChart({ data, activeLabel, onPointSelect }: { data: Array<{ label: string; value: number }>; activeLabel: string; onPointSelect: (label: string) => void }) {
  const width = 760
  const height = 250
  const padX = 30
  const padY = 30
  const max = Math.max(...data.map((item) => item.value)) * 1.1
  const points = data.map((item, index) => {
    const x = padX + index * ((width - padX * 2) / Math.max(data.length - 1, 1))
    const y = height - padY - (item.value / max) * (height - padY * 2)
    return { ...item, x, y }
  })
  const line = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `${padX},${height - padY} ${line} ${width - padX},${height - padY}`
  return <div className="chart-wrap">
    <div className="chart-y-labels"><span>₹3.5L</span><span>₹2.5L</span><span>₹1.5L</span><span>₹0.5L</span></div>
    <svg className="expenditure-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Monthly procurement expenditure trend">
      {[0, 1, 2, 3].map((row) => <line key={row} x1={padX} x2={width - padX} y1={35 + row * 58} y2={35 + row * 58} stroke="#e4e4df" strokeWidth="1" strokeDasharray="3 5" />)}
      <polygon points={area} fill="url(#spendFade)" />
      <polyline points={line} fill="none" stroke="#101D32" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point) => <g key={point.label} className={cn('chart-point', activeLabel === point.label && 'chart-point--active')} onClick={() => onPointSelect(point.label)} tabIndex={0} role="button" aria-label={`${point.label}: ${formatCurrency(point.value)}`}><circle cx={point.x} cy={point.y} r={activeLabel === point.label ? 6 : 4} fill="#F2EFE7" stroke="#101D32" strokeWidth="3" /><text x={point.x} y={height - 5} textAnchor="middle">{point.label}</text></g>)}
      <defs><linearGradient id="spendFade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8298AC" stopOpacity=".35" /><stop offset="1" stopColor="#8298AC" stopOpacity="0" /></linearGradient></defs>
    </svg>
    <div className="chart-tooltip"><span className="tooltip-dot" />{activeLabel} · <strong>{formatCurrency(data.find((item) => item.label === activeLabel)?.value ?? 0)}</strong><span className="tooltip-note">monthly outlay</span></div>
  </div>
}

export function SupplierBars({ data, onSelect }: { data: Array<{ name: string; amount: number; share: number; tone: string }>; onSelect: (name: string) => void }) {
  return <div className="supplier-bars">{data.map((supplier) => <button type="button" className="supplier-row" key={supplier.name} onClick={() => onSelect(supplier.name)}><div className="supplier-row__heading"><span>{supplier.name}</span><strong>{formatCompactCurrency(supplier.amount)}</strong></div><div className="supplier-row__track"><span className={cn('supplier-row__fill', `fill--${supplier.tone}`)} style={{ width: `${supplier.share}%` }} /></div><span className="supplier-row__share">{supplier.share}% of spend</span></button>)}</div>
}

export function SearchField({ value, onChange, placeholder = 'Search dashboard activity' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="search-field"><Search size={17} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /><kbd>⌘ K</kbd></label>
}

export function SelectField({ value, onChange, options, label }: { value: string; onChange: (value: string) => void; options: string[]; label: string }) {
  return <label className="select-field"><span className="sr-only">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={15} /></label>
}

export function Modal({ title, eyebrow, children, onClose }: { title: string; eyebrow?: string; children: ReactNode; onClose: () => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose() }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal__header"><div>{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}<h2 id="modal-title">{title}</h2></div><IconButton label="Close dialog" onClick={onClose}><X size={18} /></IconButton></div>{children}</div></div>
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'success' | 'warning' }) {
  return <div className={cn('notice', `notice--${tone}`)}><Info size={16} />{children}</div>
}

export function EmptyModule({ item, onBack }: { item: { label: string; description: string; icon: ComponentType<{ size?: number }> }; onBack: () => void }) {
  const Icon = item.icon
  return <div className="module-preview"><div className="module-preview__icon"><Icon size={28} /></div><Eyebrow>Stage 2 route prepared</Eyebrow><h1>{item.label}</h1><p>{item.description}. This route is intentionally staged for the next BillWise implementation phase, while the shared shell and design system are already in place.</p><div className="module-preview__meta"><span><Check size={15} /> Navigation connected</span><span><Check size={15} /> Design system ready</span><span><Check size={15} /> Shared demo data planned</span></div><Button onClick={onBack}>Return to dashboard</Button></div>
}

export function TinyLegend({ color, children }: { color: string; children: ReactNode }) {
  return <span className="tiny-legend"><span style={{ backgroundColor: color }} />{children}</span>
}

export function OverflowButton({ onClick }: { onClick?: () => void }) { return <IconButton label="More options" onClick={onClick}><MoreHorizontal size={18} /></IconButton> }
