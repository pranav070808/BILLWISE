import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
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
import { ModuleView } from './ModuleViews'

const dateRanges = ['Last 30 days', 'Last 90 days', 'Year to date']
type QuickAction = 'quote' | 'invoice' | 'verify' | 'compare' | 'simulator'

function App() {
  const [activePath, setActivePath] = useState(() => window.location.pathname || '/')
  const [search, setSearch] = useState('')
  const [dateRange, setDateRange] = useState('Last 30 days')
  const [chartPeriod, setChartPeriod] = useState<'sixMonths' | 'ytd'>('sixMonths')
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

  const allItems = getAllNavItems()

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

  const activeItem = allItems.find((item) => item.href === activePath) ?? allItems[0]
  const chartData = monthlySpend[chartPeriod]
  const activity = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return activityItems
    return activityItems.filter((item) => `${item.title} ${item.detail} ${item.status}`.toLowerCase().includes(query))
  }, [search])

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

  return (
    <div className="app-shell">
      <aside className={cn('sidebar', mobileNavOpen && 'sidebar--open')}>
        <div className="sidebar__top">
          <div className="sidebar__brand"><BrandMark /><IconButton label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={17} /></IconButton></div>
          <div className="workspace-switcher"><div className="workspace-avatar">A</div><div className="workspace-copy"><strong>Arbor & Co.</strong><span>Demo workspace</span></div><ChevronDown size={15} /></div>
        </div>
        <nav className="sidebar__nav" aria-label="Primary navigation">
          {navGroups.map((group) => <div className="nav-group" key={group.label}>
            <button type="button" className="nav-group__label" onClick={() => setOpenGroups((current) => ({ ...current, [group.label]: !current[group.label] }))}><span>{group.label}</span><ChevronDown size={13} className={cn(!openGroups[group.label] && 'is-collapsed')} /></button>
            {openGroups[group.label] && <div className="nav-group__items">{group.items.map((item) => { const Icon = item.icon; return <button type="button" className={cn('nav-item', activePath === item.href && 'nav-item--active')} key={item.href} onClick={() => navigate(item.href)}><Icon size={17} strokeWidth={activePath === item.href ? 2.3 : 1.8} /><span>{item.label}</span>{activePath === item.href && <span className="nav-item__active-mark" />}</button> })}</div>}
          </div>)}
        </nav>
        <div className="sidebar__bottom"><div className="sidebar-tip"><Sparkles size={16} /><div><strong>Decision clarity</strong><span>AI tools are demo-generated for now.</span></div></div><button className="sidebar-help" onClick={() => navigate('/settings/help')}><CircleHelp size={16} /> Help & orientation <ChevronRight size={14} /></button></div>
      </aside>
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}

      <main className="main-workspace">
        <header className="topbar">
          <div className="topbar__left"><IconButton label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></IconButton><div className="breadcrumb"><span>Arbor & Co.</span><ChevronRight size={13} /><strong>{activeItem.label}</strong></div></div>
          <div className="topbar__right"><SearchField value={search} onChange={setSearch} /><div className="topbar__action-wrap"><IconButton label="Notifications" active={notificationsOpen} onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false) }}><Bell size={18} /><span className="notification-dot" /></IconButton>{notificationsOpen && <div className="popover notification-popover"><div className="popover__heading"><div><Eyebrow>Updates</Eyebrow><strong>Notifications</strong></div><StatusBadge tone="warning">3 unread</StatusBadge></div><div className="notification-item"><span className="notification-icon notification-icon--amber"><Bell size={14} /></span><div><strong>Potential price increase</strong><p>Northstar Tech · ₹18,400 impact</p></div></div><div className="notification-item"><span className="notification-icon notification-icon--blue"><FileUp size={14} /></span><div><strong>Invoice needs review</strong><p>Morrow Logistics · INV-2046</p></div></div><button className="popover__link" onClick={() => showToast('All notifications are already represented in this demo.')}>View all alerts <ArrowRight size={14} /></button></div>}</div><div className="topbar__action-wrap"><button className="profile-button" onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false) }}><span className="profile-avatar">OW</span><span className="profile-name">Workspace owner</span><ChevronDown size={14} /></button>{profileOpen && <div className="popover profile-popover"><strong>Workspace owner</strong><span>Owner · Arbor & Co.</span><hr /><button onClick={() => showToast('Account settings are available in the Settings group.')}>Account settings</button><button onClick={() => showToast('Demo workspace remains active.')}>Switch workspace</button></div>}</div></div>
        </header>

        <div className="page-content">
          {activePath === '/' ? <>
            <section className="welcome-row"><div><div className="welcome-kicker"><span className="live-dot" /> Saturday, 28 November 2026 <span className="sample-pill">Sample data</span></div><h1>Your business at a glance<span className="title-period">.</span></h1><p>Here's your latest procurement and financial overview.</p></div><div className="welcome-controls"><SelectField label="Choose date range" value={dateRange} onChange={setDateRange} options={dateRanges} /><Button variant="secondary" icon={<Download size={16} />} onClick={() => showToast('A demo report would be prepared here.')}>Export view</Button></div></section>

            <div className="demo-banner"><div className="demo-banner__icon"><Sparkles size={17} /></div><div><strong>Demo workspace · a calm starting point for better buying.</strong><span>Figures below are illustrative and are not connected to live accounting or banking data.</span></div><button onClick={() => showToast('Demo data is intentionally read-only in Stage 1.')}>Learn about demo mode <ArrowRight size={14} /></button></div>

            <section className="stats-grid" aria-label="Financial overview"><StatCard label="Total procurement" value={dateRange === 'Year to date' ? '₹24.8L' : '₹3.14L'} meta={dateRange === 'Year to date' ? 'Year to date' : 'This period'} trend="+12.8%" tone="navy" icon={<WalletIcon />} /><StatCard label="Potential savings" value="₹78,000" meta="13 findings · broader opportunity scope" trend="+8.4%" tone="blue" icon={<TargetIcon />} /><StatCard label="Verified savings" value="₹56,000" meta="Captured value" trend="+16.2%" tone="green" icon={<VerifiedIcon />} /><StatCard label="Pending invoices" value="08" meta="₹1.86L to review" tone="amber" icon={<PendingIcon />} /><StatCard label="Financial leakages" value="13" meta="Needs attention" tone="espresso" icon={<LeakIcon />} /></section>

            <section className="dashboard-grid dashboard-grid--top"><article className="panel expenditure-panel"><div className="panel__header"><SectionHeading eyebrow="Procurement pulse" title="Monthly expenditure" detail={`${dateRange} · before tax · sample scope`} /><div className="segmented-control"><button className={chartPeriod === 'sixMonths' ? 'is-active' : ''} onClick={() => setChartPeriod('sixMonths')}>6 months</button><button className={chartPeriod === 'ytd' ? 'is-active' : ''} onClick={() => setChartPeriod('ytd')}>YTD</button></div></div><ExpenditureChart data={chartData} activeLabel={selectedMonth} onPointSelect={setSelectedMonth} /><div className="panel__footer panel__footer--chart"><span><TinyLegend color="#101D32">Procurement expenditure</TinyLegend><TinyLegend color="#8298AC">Selected: {selectedMonth}</TinyLegend></span><button className="text-button" onClick={() => navigate('/insights/analytics')}>Explore analytics <ArrowRight size={14} /></button></div></article><article className="panel savings-panel"><div className="panel__header"><SectionHeading eyebrow="Value captured" title="Savings movement" detail="Potential versus verified" /><OverflowButton onClick={() => showToast('Savings chart options are staged in this demo.')} /></div><div className="savings-hero"><div><span>Verified this period</span><strong>₹56,000</strong><StatusBadge tone="success">72% captured</StatusBadge></div><MiniSparkline values={savingsTrend.map((item) => item.verified)} color="#3f765f" /></div><div className="savings-bars">{savingsTrend.map((item) => <div className="savings-bar-group" key={item.label}><div className="bar-pair"><span className="bar bar--potential" style={{ height: `${(item.potential / 80000) * 100}%` }} /><span className="bar bar--verified" style={{ height: `${(item.verified / 80000) * 100}%` }} /></div><span>{item.label}</span></div>)}</div><div className="panel__footer savings-legend"><TinyLegend color="#c7d4dc">Potential savings</TinyLegend><TinyLegend color="#3f765f">Verified savings</TinyLegend></div></article></section>

            <section className="dashboard-grid dashboard-grid--bottom"><article className="panel supplier-panel"><div className="panel__header"><SectionHeading eyebrow="Supplier mix" title="Where spend is concentrated" detail="Share of procurement spend" /><OverflowButton onClick={() => showToast('Supplier mix options are staged in this demo.')} /></div><SupplierBars data={supplierSpend} onSelect={(name) => { setSelectedSupplier(name); showToast(`${name} selected — supplier detail is prepared for Stage 2.`) }} />{selectedSupplier && <div className="selection-note"><span className="selection-note__dot" />Viewing <strong>{selectedSupplier}</strong><button onClick={() => setSelectedSupplier('')} aria-label="Clear supplier selection"><X size={14} /></button></div>}<button className="panel-link" onClick={() => navigate('/insights/suppliers')}>Open supplier insights <ArrowRight size={14} /></button></article><article className="panel activity-panel"><div className="panel__header"><SectionHeading eyebrow="The paper trail" title="Recent activity" detail={search ? `Showing matches for “${search}”` : 'A sample of your latest movements'} /><button className="filter-button" onClick={() => showToast('Activity filters are ready for the next phase.')}><Filter size={15} /> Filter</button></div><div className="activity-list">{activity.length ? activity.map((item) => { const Icon = iconForActivity(item.type); return <div className="activity-item" key={item.title}><span className={cn('activity-icon', `activity-icon--${item.tone}`)}><Icon size={15} /></span><div className="activity-copy"><strong>{item.title}</strong><span>{item.detail}</span></div><StatusBadge tone={item.tone as 'success' | 'warning' | 'info' | 'neutral'}>{item.status}</StatusBadge></div> }) : <div className="empty-state"><Search size={20} /><strong>No sample activity matches</strong><span>Try a different search term.</span></div>}</div><button className="panel-link" onClick={() => navigate('/procurement/history')}>View purchase history <ArrowRight size={14} /></button></article></section>

            <section className="insight-strip"><div className="insight-strip__heading"><div className="insight-strip__icon"><Sparkles size={18} /></div><div><Eyebrow>Signal, not noise</Eyebrow><h2>Three places to look closer</h2><p>Small signals can become better decisions when they are put in context.</p></div></div><div className="leakage-list">{leakageFindings.map((finding) => <button className="leakage-item" key={finding.label} onClick={() => navigate('/financial/leaks')}><div className={cn('leakage-item__count', `leakage-item__count--${finding.tone}`)}>{finding.count}</div><div><strong>{finding.label}</strong><span>{formatCompactCurrency(finding.amount)} itemized impact · before tax</span></div><ChevronRight size={16} /></button>)}</div><button className="strip-link" onClick={() => navigate('/financial/leaks')}>Open leak detector <ArrowRight size={15} /></button></section>

            <section className="quick-actions"><div><Eyebrow>Shortcuts</Eyebrow><h2>Move the work forward</h2><p>Every action below stays in demo mode until the backend is connected.</p></div><div className="quick-action-grid"><QuickActionButton icon={<Plus size={17} />} label="Add supplier quote" onClick={() => openQuickAction('quote')} /><QuickActionButton icon={<Upload size={17} />} label="Upload invoice" onClick={() => openQuickAction('invoice')} /><QuickActionButton icon={<ClipboardCheckIcon />} label="Verify invoice" onClick={() => openQuickAction('verify')} /><QuickActionButton icon={<UsersIcon />} label="Compare suppliers" onClick={() => openQuickAction('compare')} /><QuickActionButton icon={<CalculatorIcon />} label="Open simulator" onClick={() => openQuickAction('simulator')} /></div></section>
          </> : <ModuleView path={activePath} onToast={showToast} />}
        </div>
        <footer className="workspace-footer"><span>BillWise · Stage 2 frontend</span><span><span className="footer-dot" /> Frontend demo · No live integrations</span></footer>
      </main>

      {modal === 'quote' && <Modal eyebrow="Procurement hub" title="Add a supplier quote" onClose={() => setModal(null)}><form className="demo-form" onSubmit={(event) => { event.preventDefault(); submitDemoAction('Quote captured in the Stage 1 demo.') }}><Notice>Manual quotation entry is available as a frontend demonstration. No supplier record is created.</Notice><div className="form-grid"><label>Supplier<input required placeholder="e.g. Vertex Office" /></label><label>Quotation reference<input required placeholder="e.g. QT-2048" /></label><label className="form-grid__wide">Item description<input required placeholder="e.g. Ergonomic chairs" /></label><label>Quantity<input type="number" min="1" defaultValue="5" /></label><label>Unit price<input type="number" min="0" defaultValue="8200" /></label><label>Shipping<input type="number" min="0" defaultValue="500" /></label><label>Discount<input type="number" min="0" defaultValue="300" /></label></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" icon={<Check size={16} />}>Save demo quote</Button></div></form></Modal>}
      {modal === 'invoice' && <Modal eyebrow="Invoice intelligence" title="Upload an invoice" onClose={() => setModal(null)}><form className="demo-form" onSubmit={(event) => { event.preventDefault(); submitDemoAction(fileName ? `${fileName} is staged for review — no processing was performed.` : 'Choose a file first to preview the upload.') }}><Notice tone="warning">File selection only. BillWise does not process or send this document in Stage 1.</Notice><label className="upload-zone"><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} /><span className="upload-zone__icon"><FileUp size={22} /></span><strong>{fileName || 'Choose a file to preview'}</strong><span>{fileName ? 'Filename captured locally' : 'PDF, PNG or JPG · up to 10 MB'}</span></label><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" icon={<ArrowRight size={16} />}>Continue in demo</Button></div></form></Modal>}
      {modal === 'verify' && <Modal eyebrow="Invoice intelligence" title="Verify invoice against PO" onClose={() => setModal(null)}><div className="demo-form"><Notice>Simulated verification view. Evidence and discrepancy logic will connect to backend records in Stage 2.</Notice><div className="verification-summary"><div><span>Invoice</span><strong>INV-2048</strong><small>Vertex Office</small></div><div className="verification-score"><strong>100%</strong><span>match signal</span></div></div><div className="verification-list"><VerificationLine label="Supplier identity" value="Vertex Office" tone="success" /><VerificationLine label="Purchase order" value="PO-1092 · matched" tone="success" /><VerificationLine label="Quantity" value="5 of 5 units" tone="success" /><VerificationLine label="Unit price" value="₹8,200 · matched" tone="success" /><VerificationLine label="Shipping" value="₹500 · matched" tone="success" /><VerificationLine label="Tax" value="18% · matched" tone="success" /></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Close</Button><Button onClick={() => submitDemoAction('Demo verification complete — 6 of 6 checks matched.')}>Run demo verification</Button></div></div></Modal>}
      {modal === 'compare' && <Modal eyebrow="Procurement hub" title="Compare supplier quotations" onClose={() => setModal(null)}><div className="demo-form"><Notice tone="success">Demonstration data · total purchasing cost before tax.</Notice><div className="comparison-grid"><div className="comparison-card comparison-card--recommended"><div className="comparison-card__top"><strong>Supplier A</strong><StatusBadge tone="success">Recommended</StatusBadge></div><span>Ergonomic chairs · qty 5</span><strong className="comparison-card__price">₹41,200</strong><small>₹8,200 unit · ₹500 shipping · ₹300 discount</small></div><div className="comparison-card"><div className="comparison-card__top"><strong>Supplier B</strong><StatusBadge tone="neutral">Alternative</StatusBadge></div><span>Ergonomic chairs · qty 5</span><strong className="comparison-card__price">₹43,700</strong><small>₹8,600 unit · ₹700 shipping · no discount</small></div></div><div className="comparison-delta"><Check size={16} /> Supplier A is lower by <strong>₹2,500 before tax</strong></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Close</Button><Button onClick={() => submitDemoAction('Comparison opened — Supplier A is the lower normalized cost.')}>Use this insight</Button></div></div></Modal>}
      {modal === 'simulator' && <Modal eyebrow="Financial intelligence" title="What-if purchasing simulator" onClose={() => setModal(null)}><div className="demo-form"><Notice>Calculated instantly in your browser. Discounts are subtracted once before tax.</Notice><div className="simulator-grid"><div className="simulator-inputs"><label>Quantity<input type="number" min="1" value={scenarioQuantity} onChange={(event) => setScenarioQuantity(Number(event.target.value))} /></label><label>Unit price<input type="number" min="0" value={scenarioPrice} onChange={(event) => setScenarioPrice(Number(event.target.value))} /></label><label>Shipping<input type="number" min="0" value={scenarioShipping} onChange={(event) => setScenarioShipping(Number(event.target.value))} /></label><label>Discount<input type="number" min="0" value={scenarioDiscount} onChange={(event) => setScenarioDiscount(Number(event.target.value))} /></label></div><div className="simulator-result"><span>Alternative total</span><strong>{formatCurrency(alternativeScenario)}</strong><div className={cn('simulator-delta', scenarioDifference >= 0 ? 'simulator-delta--positive' : 'simulator-delta--negative')}>{scenarioDifference >= 0 ? 'Potential savings' : 'Additional cost'} <b>{formatCurrency(Math.abs(scenarioDifference))}</b></div><div className="simulator-compare"><span>Original purchase</span><strong>{formatCurrency(originalScenario)}</strong></div></div></div><div className="modal__actions"><Button variant="ghost" onClick={() => setModal(null)}>Close</Button><Button onClick={() => submitDemoAction('Scenario saved locally for this demo session.')}>Save demo scenario</Button></div></div></Modal>}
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
