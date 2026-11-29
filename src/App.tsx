import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Download,
  FileUp,
  Filter,
  Menu,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import {
  activityItems,
  formatCompactCurrency,
  formatCurrency,
  getAllNavItems,
  iconForActivity,
  leakageFindings,
  monthlySpend,
  navGroups,
  savingsTrend,
  supplierSpend,
} from './data'
import {
  BrandMark,
  Button,
  ExpenditureChart,
  Eyebrow,
  IconButton,
  MiniSparkline,
  Modal,
  Notice,
  OverflowButton,
  SectionHeading,
  SelectField,
  StatCard,
  StatusBadge,
  SupplierBars,
  TinyLegend,
  cn,
  SearchField,
} from './components'
import { billwiseApi, type ApiFinding, type BusinessAnalytics, type DashboardSummary } from './api'
import { ModuleView } from './ModuleViews'

const dateRanges = ['Last 6 months', 'Year to date']
type QuickAction = 'quote' | 'invoice' | 'verify' | 'compare' | 'simulator'

function App() {
  const [activePath, setActivePath] = useState(() => window.location.pathname || '/')
  const [search, setSearch] = useState('')
  const [dateRange, setDateRange] = useState('Last 6 months')
  const [selectedMonth, setSelectedMonth] = useState('Nov')
  const [selectedSupplier, setSelectedSupplier] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => Object.fromEntries(navGroups.map((group) => [group.label, true])))
  const [modal, setModal] = useState<QuickAction | null>(null)
  const [toast, setToast] = useState('')
  const [fileName, setFileName] = useState('')
  const [scenarioQuantity, setScenarioQuantity] = useState(5)
  const [scenarioPrice, setScenarioPrice] = useState(8200)
  const [scenarioShipping, setScenarioShipping] = useState(500)
  const [scenarioDiscount, setScenarioDiscount] = useState(300)
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummary | null>(null)
  const [dashboardAnalytics, setDashboardAnalytics] = useState<BusinessAnalytics | null>(null)
  const [dashboardFindings, setDashboardFindings] = useState<ApiFinding[]>([])
  const [dashboardActivity, setDashboardActivity] = useState<Array<{ event_type: string; description: string; event_date: string; record_id: number }> | null>(null)
  const [dashboardApiError, setDashboardApiError] = useState('')
  const [accessReady, setAccessReady] = useState(false)
  const [accessRequired, setAccessRequired] = useState(false)
  const [accessGranted, setAccessGranted] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [accessError, setAccessError] = useState('')

  const allItems = getAllNavItems()

  useEffect(() => {
    let active = true
    const loadAccessStatus = async () => {
      try {
        const status = await billwiseApi.accessStatus()
        if (!active) return
        setAccessRequired(status.required)
        if (!status.required) {
          setAccessGranted(true)
          return
        }
        const savedToken = window.localStorage.getItem('billwise.accessToken')
        if (!savedToken) return
        try {
          await billwiseApi.checkAccess()
          if (active) setAccessGranted(true)
        } catch {
          window.localStorage.removeItem('billwise.accessToken')
        }
      } catch {
        // Preserve the local/offline screen; the dashboard reports API availability.
        if (active) setAccessGranted(true)
      } finally {
        if (active) setAccessReady(true)
      }
    }
    void loadAccessStatus()
    return () => { active = false }
  }, [])

  const unlockWorkspace = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const candidate = accessCode.trim()
    if (!candidate) { setAccessError('Enter the workspace access code.'); return }
    window.localStorage.setItem('billwise.accessToken', candidate)
    try {
      await billwiseApi.checkAccess()
      setAccessRequired(true)
      setAccessGranted(true)
      setAccessError('')
      setAccessCode('')
    } catch {
      window.localStorage.removeItem('billwise.accessToken')
      setAccessError('That access code was not accepted. Try again.')
    }
  }

  useEffect(() => {
    const handlePopState = () => {
      setActivePath(window.location.pathname || '/')
      setMobileNavOpen(false)
      setNotificationsOpen(false)
      setProfileOpen(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!accessGranted) return
    void Promise.all([billwiseApi.dashboard(), billwiseApi.activity(), billwiseApi.analytics(), billwiseApi.findings()])
      .then(([summary, recent, analytics, findings]) => {
        setDashboardSummary(summary)
        setDashboardActivity(recent)
        setDashboardAnalytics(analytics)
        setDashboardFindings(findings.filter((finding) => finding.status === 'Open'))
        setDashboardApiError('')
      })
      .catch((reason) => setDashboardApiError(reason instanceof Error ? reason.message : 'Dashboard API is unavailable.'))
  }, [accessGranted])

  const navigationAliases: Record<string, string> = {
    '/procurement/quote-management': '/procurement/quotations',
    '/invoices/upload': '/invoices/management',
    '/invoices/manual-entry': '/invoices/management',
  }
  const activeNavPath = navigationAliases[activePath] ?? activePath
  const activeItem = allItems.find((item) => item.href === activeNavPath) ?? allItems[0]
  const recordedMonths = dashboardAnalytics?.monthly_spend ?? []
  const year = String(new Date().getFullYear())
  const visibleMonths = dateRange === 'Year to date'
    ? recordedMonths.filter((row) => row.month.startsWith(year))
    : recordedMonths.slice(-6)
  const monthLabel = (month: string) => new Date(month + '-01T00:00:00').toLocaleString('en', { month: 'short' })
  const chartData = visibleMonths.map((row) => ({ label: monthLabel(row.month), value: row.selected_spend }))
  const procurementTotal = chartData.reduce((total, month) => total + month.value, 0)
  const activeChartMonth = chartData.some((month) => month.label === selectedMonth) ? selectedMonth : chartData[chartData.length - 1]?.label ?? ''
  const activity = useMemo(() => {
    const source = dashboardActivity?.map((row) => ({
      title: row.event_type,
      detail: row.description,
      status: 'Saved',
      type: row.event_type.toLowerCase().includes('invoice') ? 'invoice' : row.event_type.toLowerCase().includes('decision') ? 'purchase' : 'quote',
      tone: 'info',
    })) ?? []
    const query = search.trim().toLowerCase()
    if (!query) return source
    return source.filter((item) => `${item.title} ${item.detail} ${item.status}`.toLowerCase().includes(query))
  }, [search, dashboardActivity])

  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3200)
  }

  const navigate = (href: string) => {
    if (href === activePath) return
    window.history.pushState({}, '', href)
    setActivePath(href)
    setMobileNavOpen(false)
    setNotificationsOpen(false)
    setProfileOpen(false)
  }

  const openQuickAction = (action: QuickAction) => {
    setModal(action)
    setFileName('')
  }

  const submitDemoAction = (message: string) => {
    setModal(null)
    showToast(message)
  }

  const originalScenario = 41200
  const alternativeScenario = scenarioQuantity * scenarioPrice + scenarioShipping - scenarioDiscount
  const scenarioDifference = originalScenario - alternativeScenario

  if (!accessReady) return <main className="access-gate"><div className="access-gate__card"><BrandMark /><p>Connecting to your BillWise workspace…</p></div></main>
  if (accessRequired && !accessGranted) return <main className="access-gate"><form className="access-gate__card" onSubmit={(event) => { void unlockWorkspace(event) }}><BrandMark /><span className="access-gate__eyebrow">Private team workspace</span><h1>Enter your workspace code</h1><p>Use the shared access code configured by your team. Your browser will remember it until you lock the workspace.</p><label>Access code<input type="password" autoComplete="current-password" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} required /></label>{accessError && <p className="access-gate__error" role="alert">{accessError}</p>}<button type="submit" className="btn btn--primary btn--md">Open BillWise</button></form></main>

  return (
    <div className="app-shell">
      <aside className={cn('sidebar', mobileNavOpen && 'sidebar--open')}>
        <div className="sidebar__top">
          <div className="sidebar__brand"><BrandMark /><IconButton label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={17} /></IconButton></div>
          <div className="workspace-switcher"><div className="workspace-avatar">A</div><div className="workspace-copy"><strong>Arbor & Co.</strong></div></div>
        </div>
        <nav className="sidebar__nav" aria-label="Primary navigation">
          {navGroups.map((group) => <div className="nav-group" key={group.label}>
            <button type="button" className="nav-group__label" onClick={() => setOpenGroups((current) => ({ ...current, [group.label]: !current[group.label] }))}><span>{group.label}</span><ChevronDown size={13} className={cn(!openGroups[group.label] && 'is-collapsed')} /></button>
            {openGroups[group.label] && <div className="nav-group__items">{group.items.map((item) => { const Icon = item.icon; return <button type="button" className={cn('nav-item', activeNavPath === item.href && 'nav-item--active')} key={item.href} onClick={() => navigate(item.href)}><Icon size={17} strokeWidth={activeNavPath === item.href ? 2.3 : 1.8} /><span>{item.label}</span>{activeNavPath === item.href && <span className="nav-item__active-mark" />}</button> })}</div>}
          </div>)}
        </nav>
      </aside>
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}

      <main className="main-workspace">
        <header className="topbar">
          <div className="topbar__left"><IconButton label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></IconButton><div className="breadcrumb"><span>Arbor & Co.</span><ChevronRight size={13} /><strong>{activeItem.label}</strong></div></div>
          <div className="topbar__right">{activePath === '/' && <SearchField value={search} onChange={setSearch} placeholder="Search dashboard activity" />}<div className="topbar__action-wrap"><IconButton label="Notifications" active={notificationsOpen} onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false) }}><Bell size={18} />{dashboardFindings.length > 0 && <span className="notification-dot" />}</IconButton>{notificationsOpen && <div className="popover notification-popover"><div className="popover__heading"><div><Eyebrow>Saved invoice checks</Eyebrow><strong>Open findings</strong></div><StatusBadge tone={dashboardFindings.length ? 'warning' : 'success'}>{dashboardFindings.length} open</StatusBadge></div>{dashboardFindings.slice(0, 4).map((finding) => <button type="button" className="notification-item" key={finding.id} onClick={() => navigate('/financial/leaks')}><span className="notification-icon notification-icon--amber"><Bell size={14} /></span><div><strong>{finding.finding_type}</strong><p>{finding.supplier_name} · {finding.invoice_number} · {formatCompactCurrency(finding.financial_impact)}</p></div></button>)}{!dashboardFindings.length && <div className="notification-empty">No open findings from saved invoice checks.</div>}<button className="popover__link" onClick={() => navigate('/financial/leaks')}>Open leak detector <ArrowRight size={14} /></button></div>}</div><div className="topbar__action-wrap"><button className="profile-button" onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false) }}><span className="profile-avatar">OW</span><span className="profile-name">Workspace owner</span><ChevronDown size={14} /></button>{profileOpen && <div className="popover profile-popover"><strong>Workspace owner</strong><span>Owner · Arbor & Co.</span><hr /><button onClick={() => showToast('Account settings are available in the Settings group.')}>Account settings</button><button onClick={() => showToast('Arbor & Co. workspace remains active.')}>Switch workspace</button></div>}</div></div>
        </header>

        <div className="page-content">
          {activePath === '/' ? <>
            <section className="welcome-row"><div><div className="welcome-kicker"><span className="live-dot" /> {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h1>Your business at a glance<span className="title-period">.</span></h1><p>Here's your latest procurement and financial overview.</p></div><div className="welcome-controls"><SelectField label="Reporting period" value={dateRange} onChange={setDateRange} options={dateRanges} /><Button variant="secondary" icon={<Download size={16} />} onClick={() => window.print()}>Print dashboard</Button></div></section>

            <div className="demo-banner"><div className="demo-banner__icon"><Sparkles size={17} /></div><div><strong>{dashboardApiError ? 'Backend is offline' : dashboardSummary ? 'Connected to BillWise backend' : 'Connecting to BillWise backend…'}</strong><span>{dashboardApiError || 'Summary metrics and recent activity are live. Purchase trends and open findings are loaded from saved API records.'}</span></div><button onClick={() => navigate('/procurement/quotations')}>Open saved quotations <ArrowRight size={14} /></button></div>

            <section className="stats-grid stats-grid--clean" aria-label="Live backend overview"><StatCard label="Saved quotations" value={String(dashboardSummary?.total_quotes ?? 0)} meta="Live API records" tone="navy" icon={<WalletIcon />} /><StatCard label="Quote comparison savings" value={formatCompactCurrency(dashboardSummary?.quote_savings ?? 0)} meta="Highest vs selected quote · comparison only" tone="blue" icon={<TargetIcon />} /><StatCard label="Purchase decisions" value={String(dashboardSummary?.purchase_decisions ?? 0)} meta={`${dashboardSummary?.suppliers_tracked ?? 0} suppliers tracked`} tone="green" icon={<VerifiedIcon />} /><StatCard label="Pending invoices" value={String(dashboardSummary?.pending_invoices ?? 0)} meta={`${dashboardSummary?.total_invoices ?? 0} saved invoices`} tone="amber" icon={<PendingIcon />} /></section>

            <section className="dashboard-grid dashboard-grid--top dashboard-grid--overview"><article className="panel expenditure-panel"><div className="panel__header"><SectionHeading eyebrow="Procurement pulse" title="Selected purchase spend" detail={dateRange + ' · ' + formatCompactCurrency(procurementTotal) + ' · saved decisions'} /></div>{chartData.length ? <><ExpenditureChart data={chartData} activeLabel={activeChartMonth} onPointSelect={setSelectedMonth} /><div className="panel__footer panel__footer--chart"><span><TinyLegend color="#101D32">Recorded selected purchases</TinyLegend><TinyLegend color="#8298AC">Selected: {activeChartMonth}</TinyLegend></span><button className="text-button" onClick={() => navigate('/insights/analytics')}>Explore analytics <ArrowRight size={14} /></button></div></> : <div className="empty-state"><BarChart3 size={18} /><strong>No recorded purchases for this period</strong><span>Save a purchase decision to populate this chart.</span></div>}</article><article className="panel activity-panel"><div className="panel__header"><SectionHeading eyebrow="Saved records" title="Recent activity" detail={search ? 'Showing matches for “' + search + '”' : 'Latest saved BillWise actions'} /><button className="filter-button" onClick={() => setSearch('')}>Clear search</button></div><div className="activity-list">{activity.slice(0, 4).map((item) => { const Icon = iconForActivity(item.type); return <div className="activity-item" key={item.title + item.detail}><span className={cn('activity-icon', `activity-icon--${item.tone}`)}><Icon size={15} /></span><div className="activity-copy"><strong>{item.title}</strong><span>{item.detail}</span></div><StatusBadge tone={item.tone as 'success' | 'warning' | 'info' | 'neutral'}>{item.status}</StatusBadge></div> })}{!activity.length && <div className="empty-state"><Search size={18} /><strong>No matching saved activity</strong><span>Activity appears when quotes, decisions or invoices are recorded.</span></div>}</div><button className="panel-link" onClick={() => navigate('/invoices/management')}>Open invoice management <ArrowRight size={14} /></button></article></section>

            <section className="insight-strip"><div className="insight-strip__heading"><div className="insight-strip__icon"><Sparkles size={18} /></div><div><Eyebrow>Open invoice findings</Eyebrow><h2>{dashboardFindings.length ? dashboardFindings.length + ' findings need review' : 'No open findings'}</h2><p>Amounts and descriptions are from saved invoice checks.</p></div></div><div className="leakage-list">{dashboardFindings.slice(0, 3).map((finding) => <button className="leakage-item" key={finding.id} onClick={() => navigate('/financial/leaks')}><div className={cn('leakage-item__count', `leakage-item__count--${finding.severity.toLowerCase() === 'high' || finding.severity.toLowerCase() === 'critical' ? 'high' : finding.severity.toLowerCase() === 'medium' ? 'medium' : 'low'}`)}>{finding.severity.slice(0, 1)}</div><div><strong>{finding.finding_type}</strong><span>{finding.supplier_name} · {formatCompactCurrency(finding.financial_impact)} impact</span></div><ChevronRight size={16} /></button>)}{!dashboardFindings.length && <div className="empty-state"><Check size={18} /><strong>No open invoice findings</strong><span>Any future discrepancies will appear here.</span></div>}</div><button className="strip-link" onClick={() => navigate('/financial/leaks')}>Open leak detector <ArrowRight size={15} /></button></section>

            <section className="quick-actions quick-actions--compact"><div><Eyebrow>Shortcuts</Eyebrow><h2>Common actions</h2><p>Use the connected workspaces to save quotes, verify invoices and run scenarios.</p></div><div className="quick-action-grid quick-action-grid--compact"><QuickActionButton icon={<Plus size={17} />} label="Add supplier quote" onClick={() => navigate('/procurement/quotations')} /><QuickActionButton icon={<Upload size={17} />} label="Record invoice" onClick={() => navigate('/invoices/management')} /><QuickActionButton icon={<CalculatorIcon />} label="Open simulator" onClick={() => navigate('/financial/simulator')} /></div></section>
          </> : <ModuleView path={activePath} onToast={showToast} />}
        </div>
        <footer className="workspace-footer"><span>BillWise · Procurement intelligence workspace</span><span><span className="footer-dot" /> {dashboardSummary ? 'Backend connected · local SQLite' : dashboardApiError ? 'Backend unavailable' : 'Connecting to backend…'}</span></footer>
      </main>

      {modal === 'quote' && <Modal eyebrow="Procurement hub" title="Add a supplier quote" onClose={() => setModal(null)}><form className="demo-form" onSubmit={(event) => { event.preventDefault(); submitDemoAction('Quote captured in the Stage 1 demo.') }}><Notice>Manual quotation entry is available as a frontend demonstration. No supplier record is created.</Notice><div className="form-grid"><label>Supplier<input required placeholder="e.g. Vertex Office" /></label><label>Quotation reference<input required placeholder="e.g. QT-2048" /></label><label className="form-grid__wide">Item description<input required placeholder="e.g. Ergonomic chairs" /></label><label>Quantity<input type="number" min="1" defaultValue="5" /></label><label>Unit price<input type="number" min="0" defaultValue="8200" /></label><label>Shipping<input type="number" min="0" defaultValue="500" /></label><label>Discount<input type="number" min="0" defaultValue="300" /></label></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" icon={<Check size={16} />}>Save demo quote</Button></div></form></Modal>}
      {modal === 'invoice' && <Modal eyebrow="Invoice intelligence" title="Upload an invoice" onClose={() => setModal(null)}><form className="demo-form" onSubmit={(event) => { event.preventDefault(); submitDemoAction(fileName ? `${fileName} is staged for review — no processing was performed.` : 'Choose a file first to preview the upload.') }}><Notice tone="warning">File selection only. BillWise does not process or send this document in Stage 1.</Notice><label className="upload-zone"><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} /><span className="upload-zone__icon"><FileUp size={22} /></span><strong>{fileName || 'Choose a file to preview'}</strong><span>{fileName ? 'Filename captured locally' : 'PDF, PNG or JPG · up to 10 MB'}</span></label><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" icon={<ArrowRight size={16} />}>Continue in demo</Button></div></form></Modal>}
      {modal === 'verify' && <Modal eyebrow="Invoice intelligence" title="Verify invoice against PO" onClose={() => setModal(null)}><div className="demo-form"><Notice>Simulated verification view. Evidence and discrepancy logic will connect to backend records in Stage 2.</Notice><div className="verification-summary"><div><span>Invoice</span><strong>INV-2048</strong><small>Vertex Office</small></div><div className="verification-score"><strong>100%</strong><span>match signal</span></div></div><div className="verification-list"><VerificationLine label="Supplier identity" value="Vertex Office" tone="success" /><VerificationLine label="Purchase order" value="PO-1092 · matched" tone="success" /><VerificationLine label="Quantity" value="5 of 5 units" tone="success" /><VerificationLine label="Unit price" value="₹8,200 · matched" tone="success" /><VerificationLine label="Shipping" value="₹500 · matched" tone="success" /><VerificationLine label="Tax" value="18% · matched" tone="success" /></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Close</Button><Button onClick={() => submitDemoAction('Demo verification complete — 6 of 6 checks matched.')}>Run demo verification</Button></div></div></Modal>}
      {modal === 'compare' && <Modal eyebrow="Procurement hub" title="Compare supplier quotations" onClose={() => setModal(null)}><div className="demo-form"><Notice tone="success">Demonstration data · total purchasing cost before tax.</Notice><div className="comparison-grid"><div className="comparison-card comparison-card--recommended"><div className="comparison-card__top"><strong>Supplier A</strong><StatusBadge tone="success">Recommended</StatusBadge></div><span>Ergonomic chairs · qty 5</span><strong className="comparison-card__price">₹41,200</strong><small>₹8,200 unit · ₹500 shipping · ₹300 discount</small></div><div className="comparison-card"><div className="comparison-card__top"><strong>Supplier B</strong><StatusBadge tone="neutral">Alternative</StatusBadge></div><span>Ergonomic chairs · qty 5</span><strong className="comparison-card__price">₹43,700</strong><small>₹8,600 unit · ₹700 shipping · no discount</small></div></div><div className="comparison-delta"><Check size={16} /> Supplier A is lower by <strong>₹2,500 before tax</strong></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Close</Button><Button onClick={() => submitDemoAction('Comparison opened — Supplier A is the lower normalized cost.')}>Use this insight</Button></div></div></Modal>}
      {modal === 'simulator' && <Modal eyebrow="Financial intelligence" title="Ergonomic chairs quick scenario" onClose={() => setModal(null)}><div className="demo-form"><Notice>Quick scenario for the Vertex Office ergonomic-chair purchase. Discounts are subtracted once before tax.</Notice><div className="simulator-grid"><div className="simulator-inputs"><label>Quantity<input type="number" min="1" value={scenarioQuantity} onChange={(event) => setScenarioQuantity(Number(event.target.value))} /></label><label>Unit price<input type="number" min="0" value={scenarioPrice} onChange={(event) => setScenarioPrice(Number(event.target.value))} /></label><label>Shipping<input type="number" min="0" value={scenarioShipping} onChange={(event) => setScenarioShipping(Number(event.target.value))} /></label><label>Discount<input type="number" min="0" value={scenarioDiscount} onChange={(event) => setScenarioDiscount(Number(event.target.value))} /></label></div><div className="simulator-result"><span>Alternative total</span><strong>{formatCurrency(alternativeScenario)}</strong><div className={cn('simulator-delta', scenarioDifference >= 0 ? 'simulator-delta--positive' : 'simulator-delta--negative')}>{scenarioDifference >= 0 ? 'Potential savings' : 'Additional cost'} <b>{formatCurrency(Math.abs(scenarioDifference))}</b></div><div className="simulator-compare"><span>Vertex Office · Ergonomic chairs baseline</span><strong>{formatCurrency(originalScenario)}</strong></div></div></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Close</Button><Button onClick={() => submitDemoAction('Scenario saved locally for this demo session.')}>Save demo scenario</Button></div></div></Modal>}
      {toast && <div className="toast" role="status"><span className="toast__check"><Check size={14} /></span>{toast}<button onClick={() => setToast('')} aria-label="Dismiss notification"><X size={14} /></button></div>}
    </div>
  )
}

function QuickActionButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) { return <button className="quick-action" onClick={onClick}><span>{icon}</span><strong>{label}</strong><ArrowRight size={15} /></button> }
function VerificationLine({ label, value, tone }: { label: string; value: string; tone: 'success' | 'warning' }) { return <div className="verification-line"><span>{label}</span><span className={cn('verification-value', `verification-value--${tone}`)}>{tone === 'success' ? <Check size={14} /> : <Clock3 size={14} />}{value}</span></div> }
function WalletIcon() { return <span className="stat-glyph">₹</span> }
function TargetIcon() { return <span className="stat-glyph stat-glyph--target">◎</span> }
function VerifiedIcon() { return <span className="stat-glyph stat-glyph--verified">✓</span> }
function PendingIcon() { return <span className="stat-glyph stat-glyph--pending">◷</span> }
function LeakIcon() { return <span className="stat-glyph stat-glyph--leak">!</span> }
function ClipboardCheckIcon() { return <span className="quick-glyph">✓</span> }
function UsersIcon() { return <span className="quick-glyph">◎</span> }
function CalculatorIcon() { return <span className="quick-glyph">⌁</span> }

export default App
