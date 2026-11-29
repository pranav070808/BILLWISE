import { Children, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  ClipboardCheck,
  Copy,
  FileClock,
  FileSearch,
  FileText,
  Filter,
  History,
  Layers3,
  ListFilter,
  LockKeyhole,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Target,
  Upload,
  UsersRound,
  WalletCards,
  X,
} from 'lucide-react'
import { Button, Eyebrow, Modal, Notice, SectionHeading, SelectField, StatusBadge, TinyLegend, cn } from './components'
import { formatCompactCurrency, formatCurrency, savingsTrend } from './data'
import { billwiseApi, type DocumentExtraction, type ApiDecision, type ApiFinding, type ApiInvoice, type ApiInvoiceTimeline, type ApiQuote, type BusinessAnalytics, type PurchaseRequest } from './api'
import { createQuoteId, displayAmount, historicalInvoices, invoiceRecords, leakRecords, lineTotal, priceMemory, quoteRecords, quoteTotal, uniqueValues, type InvoiceRecord, type QuoteRecord } from './moduleData'

type Toast = (message: string) => void

type ModuleProps = { onToast: Toast }

function apiQuoteToRecord(quote: ApiQuote, requestTitle: string): QuoteRecord {
  const item = quote.items[0]
  const taxableBase = quote.items_subtotal + quote.shipping_cost - quote.discount_amount
  return {
    id: `QT-${quote.id}`,
    supplier: quote.supplier_name,
    request: requestTitle,
    item: item?.item_name ?? 'Multiple items',
    quantity: quote.items.reduce((sum, current) => sum + current.quantity, 0),
    unitPrice: item?.unit_price ?? 0,
    shipping: quote.shipping_cost,
    taxRate: taxableBase > 0 ? quote.tax_amount / taxableBase * 100 : 0,
    discount: quote.discount_amount,
    currency: 'INR',
    date: 'Saved to BillWise',
    delivery: 'See supplier terms',
    payment: 'See supplier terms',
    validity: 'See supplier terms',
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The request failed. Please try again.'
}

export function ModuleView({ path, onToast }: { path: string; onToast: Toast }) {
  if (path === '/procurement/quotations' || path === '/procurement/quote-management') return <QuotationWorkspace onToast={onToast} />
  if (path === '/procurement/comparison') return <ComparisonWorkspace onToast={onToast} />
  if (path === '/procurement/decisions') return <DecisionWorkspace onToast={onToast} />
  if (path === '/procurement/history') return <PurchaseHistoryWorkspace onToast={onToast} />
  if (path === '/invoices/management' || path === '/invoices/upload' || path === '/invoices/manual-entry') return <InvoiceManagementWorkspace path={path} onToast={onToast} />
  if (path === '/invoices/verification') return <VerificationWorkspace onToast={onToast} />
  if (path === '/invoices/history') return <VerificationHistoryWorkspace onToast={onToast} />
  if (path === '/financial/leaks') return <LeakDetectorWorkspace onToast={onToast} />
  if (path === '/financial/price-memory') return <PriceMemoryWorkspace onToast={onToast} />
  if (path === '/financial/time-machine') return <TimeMachineWorkspace onToast={onToast} />
  if (path === '/financial/simulator') return <SimulatorWorkspace onToast={onToast} />
  if (path === '/financial/copilot') return <CopilotWorkspace onToast={onToast} />
  if (path.startsWith('/insights/')) return <InsightsWorkspace path={path} onToast={onToast} />
  return <SettingsWorkspace path={path} onToast={onToast} />
}

function WorkspaceHeader({ eyebrow, title, description, action, badge = 'API records' }: { eyebrow: string; title: string; description: string; action?: ReactNode; badge?: string }) {
  return <section className="module-header"><div><div className="module-header__eyebrow"><Eyebrow>{eyebrow}</Eyebrow><span className="sample-pill">{badge}</span></div><h1>{title}</h1><p>{description}</p></div>{action}</section>
}

function ModuleNotice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'success' | 'warning' }) { return <div className="module-notice"><Notice tone={tone}>{children}</Notice></div> }

function MetricTiles({ items }: { items: Array<{ label: string; value: string; meta?: string; tone?: string }> }) {
  return <div className="module-metrics">{items.map((item) => <div className={cn('module-metric', item.tone && `module-metric--${item.tone}`)} key={item.label}><span>{item.label}</span><strong>{item.value}</strong>{item.meta && <small>{item.meta}</small>}</div>)}</div>
}

function Toolbar({ search, onSearch, filters, onFilter, filterLabel = 'All records' }: { search: string; onSearch: (value: string) => void; filters?: string[]; onFilter?: (value: string) => void; filterLabel?: string }) {
  return <div className="module-toolbar"><label className="module-search"><Search size={16} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search records" /></label>{filters && onFilter && <SelectField label="Filter records" value={filterLabel} onChange={onFilter} options={filters} />}{onFilter && <button className="toolbar-filter" onClick={() => onFilter(filterLabel)}><ListFilter size={15} /> Filters</button>}</div>
}

function DataTable({ headers, children, empty = 'No records match these filters.' }: { headers: string[]; children: ReactNode; empty?: string }) {
  const hasRows = Children.count(children) > 0
  return <div className="data-table-wrap"><table className="data-table"><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>{hasRows && <tbody>{children}</tbody>}</table>{!hasRows && <div className="table-empty"><Search size={18} /><strong>{empty}</strong></div>}</div>
}

type QuotePrefill = Partial<{ supplier: string; item: string; quantity: number; unitPrice: number; shipping: number; taxRate: number; discount: number }>

function QuoteForm({ onClose, onSave, existingIds, initial }: { onClose: () => void; onSave: (quote: QuoteRecord) => void; existingIds: string[]; initial?: QuotePrefill }) {
  const [supplier, setSupplier] = useState(initial?.supplier ?? '')
  const [request, setRequest] = useState('')
  const [item, setItem] = useState(initial?.item ?? '')
  const [quantity, setQuantity] = useState(initial?.quantity ?? 1)
  const [unitPrice, setUnitPrice] = useState(initial?.unitPrice ?? 0)
  const [shipping, setShipping] = useState(initial?.shipping ?? 0)
  const [taxRate, setTaxRate] = useState(initial?.taxRate ?? 18)
  const [discount, setDiscount] = useState(initial?.discount ?? 0)
  const submit = (event: FormEvent) => { event.preventDefault(); if (!supplier.trim() || !request.trim() || !item.trim()) return; onSave({ id: createQuoteId(existingIds), supplier, request, item, quantity, unitPrice, shipping, taxRate, discount, currency: 'INR', date: 'Saved to BillWise', delivery: 'See supplier terms', payment: 'See supplier terms', validity: 'See supplier terms' }) }
  return <form className="module-form" onSubmit={submit}><ModuleNotice>This form sends supplier, request, item, quantity, price, shipping, tax and discount to the BillWise API.</ModuleNotice><div className="form-grid"><label>Supplier<input required value={supplier} onChange={(event) => setSupplier(event.target.value)} placeholder="e.g. Vertex Office" /></label><label>Purchase request<input required value={request} onChange={(event) => setRequest(event.target.value)} placeholder="e.g. Workspace refresh" /></label><label className="form-grid__wide">Item<input required value={item} onChange={(event) => setItem(event.target.value)} placeholder="e.g. Ergonomic chairs" /></label><label>Quantity<input type="number" min="1" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label><label>Unit price<input required type="number" min="0" value={unitPrice} onChange={(event) => setUnitPrice(Number(event.target.value))} /></label><label>Shipping<input type="number" min="0" value={shipping} onChange={(event) => setShipping(Number(event.target.value))} /></label><label>Discount<input type="number" min="0" value={discount} onChange={(event) => setDiscount(Number(event.target.value))} /></label><label>Tax rate (%)<input type="number" min="0" value={taxRate} onChange={(event) => setTaxRate(Number(event.target.value))} /></label></div><div className="modal__actions"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" icon={<Save size={15} />}>Save quotation</Button></div></form>
}

function QuotationWorkspace({ onToast }: ModuleProps) {
  const [quotes, setQuotes] = useState<QuoteRecord[]>([])
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [quoteFileName, setQuoteFileName] = useState('')
  const [quoteFileError, setQuoteFileError] = useState('')
  const [quoteExtraction, setQuoteExtraction] = useState<DocumentExtraction | null>(null)
  const [extractingQuote, setExtractingQuote] = useState(false)
  const [apiError, setApiError] = useState('')
  const [loading, setLoading] = useState(true)
  const quoteFileInput = useRef<HTMLInputElement>(null)

  const refresh = async () => {
    setLoading(true)
    try {
      const [apiQuotes, apiRequests] = await Promise.all([billwiseApi.quotes(), billwiseApi.purchaseRequests()])
      setRequests(apiRequests)
      setQuotes(apiQuotes.map((quote) => apiQuoteToRecord(quote, apiRequests.find((request) => request.id === quote.purchase_request_id)?.title ?? `Request #${quote.purchase_request_id}`)))
      setApiError('')
    } catch (error) {
      setApiError(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void refresh() }, [])

  const filtered = quotes.filter((quote) => `${quote.supplier} ${quote.item} ${quote.id}`.toLowerCase().includes(search.toLowerCase()))
  const handleQuoteFile = async (file?: File) => {
    setQuoteFileError('')
    setQuoteExtraction(null)
    if (!file) return
    const allowed = ['application/pdf', 'image/png', 'image/jpeg']
    const extensionOkay = /\.(pdf|png|jpe?g)$/i.test(file.name)
    if ((!allowed.includes(file.type) && !extensionOkay) || file.size > 10 * 1024 * 1024) {
      setQuoteFileName('')
      setQuoteFileError(file.size > 10 * 1024 * 1024 ? 'Choose a quotation file up to 10 MB.' : 'Unsupported file type. Choose a PDF, PNG or JPG.')
      return
    }
    setQuoteFileName(file.name)
    setExtractingQuote(true)
    try { setQuoteExtraction(await billwiseApi.extractDocument(file, 'quote')) }
    catch (reason) { setQuoteFileError(errorMessage(reason)) }
    finally { setExtractingQuote(false) }
  }
  const saveQuote = async (quote: QuoteRecord) => {
    const base = quote.quantity * quote.unitPrice + quote.shipping - quote.discount
    try {
      const saved = await billwiseApi.createQuote({
        purchase_title: quote.request,
        purchase_description: null,
        supplier_name: quote.supplier,
        items: [{ item_name: quote.item, quantity: quote.quantity, unit_price: quote.unitPrice }],
        shipping_cost: quote.shipping,
        tax_amount: Math.max(0, base * quote.taxRate / 100),
        discount_amount: quote.discount,
      })
      const requestTitle = requests.find((request) => request.id === saved.purchase_request_id)?.title ?? quote.request
      setQuotes((current) => [apiQuoteToRecord(saved, requestTitle), ...current])
      setShowForm(false)
      setApiError('')
      onToast(`${saved.supplier_name}'s quotation was saved to the backend.`)
      void refresh()
    } catch (error) {
      setApiError(errorMessage(error))
    }
  }
  return <><WorkspaceHeader eyebrow="Procurement hub / quote management" title="Supplier quotations" description="Capture commercial details and save supplier quotes to BillWise." action={<Button icon={<Plus size={16} />} onClick={() => setShowForm(true)}>Add quotation</Button>} /><ModuleNotice tone={apiError ? 'warning' : 'success'}>{apiError ? apiError : loading ? 'Loading saved quotations from the BillWise API…' : 'Connected to BillWise API. New quotes are stored in SQLite through the backend.'}</ModuleNotice><MetricTiles items={[{ label: 'Saved quotations', value: String(quotes.length).padStart(2, '0'), meta: `${requests.length} purchase requests` }, { label: 'Suppliers tracked', value: String(new Set(quotes.map((quote) => quote.supplier)).size).padStart(2, '0'), meta: 'From saved quotes', tone: 'blue' }, { label: 'Purchase requests', value: String(requests.length).padStart(2, '0'), meta: 'Stored in BillWise' }, { label: 'Data source', value: apiError ? 'Offline' : loading ? 'Loading' : 'Live API', meta: 'Local backend', tone: apiError ? 'amber' : 'green' }]} /><section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Quotation register" title="Manage commercial inputs" detail="Stored supplier, price and normalized-cost data" /><div><input ref={quoteFileInput} className="file-input-hidden" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => handleQuoteFile(event.target.files?.[0])} /><Button variant="secondary" icon={<Upload size={15} />} onClick={() => quoteFileInput.current?.click()}>Select quote file</Button></div></div>{quoteFileName && <div className="file-selection-status"><Upload size={14} /><strong>{quoteFileName}</strong><span>{extractingQuote ? 'Extracting selectable text…' : quoteExtraction ? 'Text extracted. Confirm the suggestions against the source.' : quoteFileError ? 'Extraction did not complete; manual entry is still available.' : ''}</span><button type="button" onClick={() => { setQuoteFileName(''); setQuoteExtraction(null); setQuoteFileError(''); if (quoteFileInput.current) quoteFileInput.current.value = '' }}>Clear</button></div>}{quoteExtraction && <div className="document-extraction"><strong>Suggested quotation details</strong><p>{quoteExtraction.suggested_fields.supplier_name ?? 'Supplier not detected'} · {quoteExtraction.suggested_fields.items.length} possible item row(s) · total hint {quoteExtraction.suggested_fields.total_amount == null ? 'not detected' : displayAmount(quoteExtraction.suggested_fields.total_amount)}</p><p className="form-help">Extraction hints may be wrong. Confirm every value against the source. The file is not stored.</p><details><summary>Review extracted text</summary><pre className="document-extraction__text">{quoteExtraction.source_text}</pre></details></div>}{quoteFileError && <div className="file-selection-error" role="alert">{quoteFileError}</div>}<Toolbar search={search} onSearch={setSearch} /><DataTable headers={['Reference', 'Supplier / item', 'Qty', 'Total', 'Purchase request', 'Status']} empty={loading ? 'Loading saved quotations…' : 'No saved quotations yet. Add a quote to begin.'}>
  {filtered.map((quote) => <tr key={quote.id}><td><strong>{quote.id}</strong><small>{quote.date}</small></td><td><strong>{quote.supplier}</strong><small>{quote.item}</small></td><td>{quote.quantity}</td><td><strong>{displayAmount(quoteTotal(quote, true))}</strong><small>Normalized incl. tax</small></td><td>{quote.request}</td><td><StatusBadge tone="success">Saved</StatusBadge></td></tr>)}
  </DataTable></section>{showForm && <Modal eyebrow="Procurement hub" title="Add supplier quotation" onClose={() => setShowForm(false)}><QuoteForm initial={{ supplier: quoteExtraction?.suggested_fields.supplier_name ?? '', item: quoteExtraction?.suggested_fields.items[0]?.item_name ?? '', quantity: quoteExtraction?.suggested_fields.items[0]?.quantity ?? 1, unitPrice: quoteExtraction?.suggested_fields.items[0]?.unit_price ?? 0, shipping: quoteExtraction?.suggested_fields.shipping_cost ?? 0, discount: quoteExtraction?.suggested_fields.discount_amount ?? 0, taxRate: quoteExtraction?.suggested_fields.subtotal ? ((quoteExtraction.suggested_fields.tax_amount ?? 0) / quoteExtraction.suggested_fields.subtotal) * 100 : 18 }} existingIds={quotes.map((quote) => quote.id)} onClose={() => setShowForm(false)} onSave={(quote) => { void saveQuote(quote) }} /></Modal>}</>
}

function ComparisonWorkspace({ onToast }: ModuleProps) {
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [requestId, setRequestId] = useState<number | null>(null)
  const [quotes, setQuotes] = useState<ApiQuote[]>([])
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    void billwiseApi.purchaseRequests().then((rows) => {
      setRequests(rows)
      setRequestId(rows[0]?.id ?? null)
      setError('')
    }).catch((reason) => setError(errorMessage(reason))).finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (requestId === null) { setQuotes([]); return }
    void billwiseApi.comparison(requestId).then((result) => {
      setQuotes(result.quotes)
      setSelectedQuoteId(result.quotes[0]?.id ?? null)
      setError('')
    }).catch((reason) => { setQuotes([]); setError(errorMessage(reason)) })
  }, [requestId])
  const selectedRequest = requests.find((request) => request.id === requestId)
  const best = quotes[0]
  const saveDecision = async () => {
    if (!requestId || !selectedQuoteId) { onToast('Add at least one saved quote before recording a decision.'); return }
    try {
      await billwiseApi.createDecision({ purchase_request_id: requestId, selected_quote_id: selectedQuoteId, rationale: 'Selected after comparing normalized supplier totals.' })
      onToast('Purchase decision saved through the BillWise API.')
    } catch (reason) { setError(errorMessage(reason)) }
  }
  return <><WorkspaceHeader eyebrow="Procurement hub / normalized comparison" title="Supplier comparison" description="Compare saved supplier quotes using their normalized totals." action={<Button icon={<ClipboardCheck size={16} />} onClick={() => { void saveDecision() }}>Record decision</Button>} /><ModuleNotice tone={error ? 'warning' : 'success'}>{error || (loading ? 'Loading purchase requests…' : 'Live comparison from saved backend quotations. Totals include shipping, tax and discount.')}</ModuleNotice>{requests.length > 0 && <div className="memory-controls"><label>Purchase request<SelectField label="Purchase request" value={String(requestId ?? '')} onChange={(value) => setRequestId(Number(value))} options={requests.map((request) => String(request.id))} /></label><span className="memory-filter-note">{selectedRequest?.title ?? ''}</span></div>}<MetricTiles items={[{ label: 'Purchase request', value: selectedRequest?.title ?? '—', meta: `Request #${requestId ?? '—'}` }, { label: 'Quotes compared', value: String(quotes.length).padStart(2, '0'), meta: 'Live API records' }, { label: 'Lowest total', value: best ? displayAmount(best.normalized_total) : '—', meta: 'Including tax', tone: 'green' }, { label: 'Best supplier', value: best?.supplier_name ?? '—', meta: best ? 'Lowest normalized total' : 'No quotes yet', tone: 'blue' }]} /><section className="panel module-panel"><div className="comparison-hero"><div><Eyebrow>Purchase request</Eyebrow><h2>{selectedRequest?.title ?? (loading ? 'Loading…' : 'Choose a purchase request')}</h2><p>Values come from supplier quotes saved in BillWise.</p></div><StatusBadge tone="success">Normalized total cost</StatusBadge></div>{quotes.length ? <div className="comparison-columns">{quotes.map((quote) => <button type="button" key={quote.id} className={cn('comparison-module-card', selectedQuoteId === quote.id && 'comparison-module-card--selected')} onClick={() => setSelectedQuoteId(quote.id)}><div className="comparison-module-card__top"><div><strong>{quote.supplier_name}</strong><span>Quote #{quote.id}</span></div>{quote.is_best_value && <StatusBadge tone="success">Best value</StatusBadge>}</div><strong className="comparison-module-card__total">{displayAmount(quote.normalized_total)}</strong><span className="comparison-module-card__caption">Normalized total · difference from best {displayAmount(quote.difference_from_best ?? 0)}</span><div className="comparison-card__details">{quote.items.map((item, index) => <span key={index}>{item.item_name} · {item.quantity} × {displayAmount(item.unit_price)}</span>)}</div></button>)}</div> : <div className="empty-state"><Search size={18} /><strong>{loading ? 'Loading saved quotes' : 'No supplier quotes for this request'}</strong><span>Create quotes in Supplier Quotations, then compare them here.</span></div>}<div className="recommendation-callout"><Target size={17} /><div><strong>{selectedQuoteId ? `Quote #${selectedQuoteId} selected for this request.` : 'Select a quote to continue.'}</strong><span>The decision and normalized savings are recorded by the backend.</span></div><Button size="sm" disabled={!selectedQuoteId} onClick={() => { void saveDecision() }}>Record decision</Button></div></section></>
}

function ComparisonCard({ label, quote, total, selected, onSelect, recommended = false }: { label: string; quote: QuoteRecord; total: number; selected: boolean; onSelect: () => void; recommended?: boolean }) {
  return <button className={cn('comparison-module-card', selected && 'comparison-module-card--selected')} onClick={onSelect}><div className="comparison-module-card__top"><div><strong>{label}</strong><span>{quote.supplier}</span></div>{recommended && <StatusBadge tone="success">Recommended</StatusBadge>}</div><strong className="comparison-module-card__total">{displayAmount(total)}</strong><span className="comparison-module-card__caption">before tax · {quote.delivery} delivery</span><div className="comparison-card__details"><span>₹{quote.unitPrice.toLocaleString('en-IN')} unit</span><span>₹{quote.shipping.toLocaleString('en-IN')} shipping</span><span>₹{quote.discount.toLocaleString('en-IN')} discount</span></div></button>
}

function DecisionWorkspace({ onToast }: ModuleProps) {
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [quotes, setQuotes] = useState<ApiQuote[]>([])
  const [decisions, setDecisions] = useState<Array<{ id: number; purchase_request_id: number; selected_quote_id: number; supplier_name: string; selected_total: number; evidenced_savings: number; rationale?: string | null; created_at: string }>>([])
  const [requestId, setRequestId] = useState<number | null>(null)
  const [quoteId, setQuoteId] = useState<number | null>(null)
  const [rationale, setRationale] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    void Promise.all([billwiseApi.purchaseRequests(), billwiseApi.quotes(), billwiseApi.decisions()])
      .then(([requestRows, quoteRows, decisionRows]) => {
        setRequests(requestRows); setQuotes(quoteRows); setDecisions(decisionRows)
        setRequestId(requestRows[0]?.id ?? null)
        setError('')
      }).catch((reason) => setError(errorMessage(reason)))
  }, [])
  const relevantQuotes = quotes.filter((quote) => quote.purchase_request_id === requestId)
  const selectedQuote = relevantQuotes.find((quote) => quote.id === quoteId) ?? relevantQuotes[0]
  useEffect(() => { setQuoteId(relevantQuotes[0]?.id ?? null) }, [requestId, quotes.length])
  const save = async () => {
    if (!requestId || !selectedQuote) { setError('Select a request with at least one saved quote.'); return }
    try {
      const decision = await billwiseApi.createDecision({ purchase_request_id: requestId, selected_quote_id: selectedQuote.id, rationale: rationale || null })
      setDecisions((current) => [decision, ...current.filter((row) => row.purchase_request_id !== requestId)])
      setSaved(true); setError(''); onToast('Purchase decision saved to the BillWise database.')
    } catch (reason) { setError(errorMessage(reason)) }
  }
  const request = requests.find((row) => row.id === requestId)
  return <><WorkspaceHeader eyebrow="Procurement hub / purchase decision" title="Purchase decisions" description="Save the selected quote and rationale to the backend audit record." action={<Button icon={<Save size={16} />} onClick={() => { void save() }}>Save decision</Button>} /><ModuleNotice tone={error ? 'warning' : saved ? 'success' : 'info'}>{error || (saved ? 'Decision saved. It is now available in backend history and invoice verification.' : 'Choose a saved purchase request and supplier quote, then record your decision.')}</ModuleNotice><div className="decision-layout"><section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Decision record" title={request?.title ?? 'No purchase request yet'} detail={request ? `Request #${request.id}` : 'Save a quotation first'} /><StatusBadge tone={saved ? 'success' : 'warning'}>{saved ? 'Saved' : 'Draft'}</StatusBadge></div><div className="decision-fields"><label>Purchase request<SelectField label="Purchase request" value={String(requestId ?? '')} onChange={(value) => { setRequestId(Number(value)); setSaved(false) }} options={requests.map((row) => String(row.id))} /></label><label>Selected supplier quote<SelectField label="Selected supplier quote" value={String(selectedQuote?.id ?? '')} onChange={(value) => { setQuoteId(Number(value)); setSaved(false) }} options={relevantQuotes.map((quote) => String(quote.id))} /></label><label className="field-wide">Selection rationale<textarea value={rationale} onChange={(event) => { setRationale(event.target.value); setSaved(false) }} rows={4} /></label></div><div className="decision-summary"><div><span>Selected quotation</span><strong>{selectedQuote ? `${selectedQuote.supplier_name} · ${displayAmount(selectedQuote.normalized_total)} normalized total` : 'No quote available'}</strong></div><Check size={18} /></div></section><section className="panel module-panel"><SectionHeading eyebrow="Workflow continuity" title="What happens next" detail="The backend decision is used for invoice checks." /><div className="workflow-steps"><WorkflowStep index="01" title="Quotation" status={relevantQuotes.length ? 'Complete' : 'Waiting'} /><WorkflowStep index="02" title="Supplier decision" status={saved ? 'Recorded' : 'Draft'} active={!saved} /><WorkflowStep index="03" title="Purchase order" status="Ready to reference" /><WorkflowStep index="04" title="Invoice verification" status="Ready" /></div><ModuleNotice>Decision history is loaded from and saved to the backend.</ModuleNotice></section></div><section className="panel module-panel"><SectionHeading eyebrow="Previous decisions" title="Decision history" detail="Persisted purchase choices and evidence-based quote savings" /><DataTable headers={['Request', 'Supplier', 'Rationale', 'Selected total', 'Quote savings']} empty="No decisions have been recorded yet.">{decisions.map((decision) => <tr key={decision.id}><td><strong>{requests.find((row) => row.id === decision.purchase_request_id)?.title ?? `Request #${decision.purchase_request_id}`}</strong><small>Decision #{decision.id}</small></td><td>{decision.supplier_name}</td><td>{decision.rationale || 'No rationale entered'}</td><td>{displayAmount(decision.selected_total)}</td><td>{displayAmount(decision.evidenced_savings)}</td></tr>)}</DataTable></section></>
}

function WorkflowStep({ index, title, status, active }: { index: string; title: string; status: string; active?: boolean }) { return <div className={cn('workflow-step', active && 'workflow-step--active')}><span>{index}</span><div><strong>{title}</strong><small>{status}</small></div><ChevronDown size={15} /></div> }

function PurchaseHistoryWorkspace({ onToast }: ModuleProps) {
  type HistoryRow = { key: string; reference: string; supplier: string; item: string; date: string; total: number; recordType: string; status: string; comparison: number }
  const [quotes, setQuotes] = useState<ApiQuote[]>([])
  const [decisions, setDecisions] = useState<ApiDecision[]>([])
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState('All records')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    void Promise.all([billwiseApi.quotes(), billwiseApi.decisions(), billwiseApi.invoices()])
      .then(([quoteRows, decisionRows, invoiceRows]) => { setQuotes(quoteRows); setDecisions(decisionRows); setInvoices(invoiceRows); setError('') })
      .catch((reason) => setError(errorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])
  const quoteRows: HistoryRow[] = quotes.map((quote) => ({
    key: 'quote-' + quote.id,
    reference: 'Quote #' + quote.id,
    supplier: quote.supplier_name,
    item: quote.items.map((item) => item.item_name).join(', '),
    date: quote.created_at,
    total: quote.normalized_total,
    recordType: 'Supplier quote',
    status: quote.status,
    comparison: 0,
  }))
  const decisionRows: HistoryRow[] = decisions.map((decision) => {
    const quote = quotes.find((row) => row.id === decision.selected_quote_id)
    return {
      key: 'decision-' + decision.id,
      reference: 'Decision #' + decision.id,
      supplier: decision.supplier_name,
      item: quote?.items.map((item) => item.item_name).join(', ') ?? 'Purchase decision',
      date: decision.created_at,
      total: decision.selected_total,
      recordType: 'Purchase decision',
      status: 'Recorded',
      comparison: decision.evidenced_savings,
    }
  })
  const invoiceRows: HistoryRow[] = invoices.map((invoice) => ({
    key: 'invoice-' + invoice.id,
    reference: invoice.invoice_number,
    supplier: invoice.supplier_name,
    item: 'Invoice verification',
    date: invoice.created_at,
    total: invoice.invoice_total,
    recordType: 'Invoice',
    status: invoice.status,
    comparison: 0,
  }))
  const allRows = [...quoteRows, ...decisionRows, ...invoiceRows].sort((a, b) => b.date.localeCompare(a.date))
  const rows = allRows.filter((row) => (kind === 'All records' || row.recordType === kind) && (row.reference + ' ' + row.supplier + ' ' + row.item).toLowerCase().includes(search.toLowerCase()))
  const spend = decisions.reduce((total, row) => total + row.selected_total, 0)
  const exportHistory = () => { window.print(); onToast('Print dialog opened. Choose Save as PDF to export purchase history.') }
  return <>
    <WorkspaceHeader eyebrow="Procurement hub / history" title="Purchase history" description="Browse the quotes, saved purchase choices and invoice checks recorded in BillWise." action={<Button variant="secondary" icon={<DownloadIcon />} onClick={exportHistory}>Print history</Button>} />
    <ModuleNotice tone={error ? 'warning' : 'info'}>{error || (loading ? 'Loading saved purchase records…' : 'This history is assembled from persisted backend records.')}</ModuleNotice>
    <MetricTiles items={[
      { label: 'Supplier quotes', value: String(quotes.length), meta: 'Saved records' },
      { label: 'Purchase decisions', value: String(decisions.length), meta: 'Recorded choices', tone: 'blue' },
      { label: 'Selected purchase spend', value: displayAmount(spend), meta: 'Recorded decisions' },
      { label: 'Invoices checked', value: String(invoices.length), meta: 'Saved verifications', tone: 'green' },
    ]} />
    <section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Chronology" title="Purchasing record" detail="Quotes, decisions and invoice verifications" /><SelectField label="Record type" value={kind} onChange={setKind} options={['All records', 'Supplier quote', 'Purchase decision', 'Invoice']} /></div><Toolbar search={search} onSearch={setSearch} /><DataTable headers={['Reference', 'Supplier / item', 'Date', 'Amount', 'Record type', 'Status']} empty={loading ? 'Loading purchase history…' : 'No records match. Save a quote to start the history.'}>
      {rows.map((row) => <tr key={row.key}><td><strong>{row.reference}</strong>{row.comparison > 0 && <small>Quote comparison difference {displayAmount(row.comparison)}</small>}</td><td><strong>{row.supplier}</strong><small>{row.item}</small></td><td>{row.date}</td><td><strong>{displayAmount(row.total)}</strong></td><td>{row.recordType}</td><td><StatusBadge tone={row.status === 'Matched' || row.status === 'Recorded' ? 'success' : row.status === 'Pending Review' ? 'warning' : 'neutral'}>{row.status}</StatusBadge></td></tr>)}
    </DataTable></section>
  </>
}

function InvoiceManagementWorkspace({ path, onToast }: { path: string } & ModuleProps) {
  const [fileName, setFileName] = useState('')
  const [mode, setMode] = useState(path === '/invoices/manual-entry' ? 'manual' : 'upload')
  const [documentExtraction, setDocumentExtraction] = useState<DocumentExtraction | null>(null)
  const [extractingInvoice, setExtractingInvoice] = useState(false)
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [decisions, setDecisions] = useState<ApiDecision[]>([])
  const [quotes, setQuotes] = useState<ApiQuote[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [lastResult, setLastResult] = useState<Record<string, unknown> | null>(null)
  const refresh = async () => {
    try {
      const [invoiceRows, decisionRows, quoteRows] = await Promise.all([billwiseApi.invoices(), billwiseApi.decisions(), billwiseApi.quotes()])
      setInvoices(invoiceRows); setDecisions(decisionRows); setQuotes(quoteRows); setError('')
    } catch (reason) { setError(errorMessage(reason)) }
  }
  useEffect(() => { void refresh() }, [])
  const handleInvoiceFile = async (file?: File) => {
    setError('')
    setDocumentExtraction(null)
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { setError('Choose a PDF or image up to 10 MB.'); return }
    setFileName(file.name)
    setExtractingInvoice(true)
    try { setDocumentExtraction(await billwiseApi.extractDocument(file, 'invoice')) }
    catch (reason) { setError(errorMessage(reason)) }
    finally { setExtractingInvoice(false) }
  }
  const saveInvoice = async (payload: { purchase_decision_id: number; invoice_number: string; items: Array<{ item_name: string; quantity: number; unit_price: number }>; shipping_cost: number; tax_amount: number; discount_amount: number }) => {
    setSaving(true)
    try {
      const result = await billwiseApi.verifyInvoice(payload)
      setLastResult(result)
      setError('')
      await refresh()
      onToast(`Invoice ${payload.invoice_number} saved and checked against its approved quote.`)
    } catch (reason) { setError(errorMessage(reason)) }
    finally { setSaving(false) }
  }
  return <><WorkspaceHeader eyebrow="Invoice intelligence / intake" title="Invoice management" description="Enter invoice details and verify them against a recorded purchase decision." action={<Button icon={<ClipboardCheck size={16} />} onClick={() => setMode('manual')}>Enter invoice</Button>} /><ModuleNotice tone={error ? 'warning' : 'success'}>{error || 'Text extraction suggests invoice details for your review. BillWise only verifies after you confirm and save the values.'}</ModuleNotice><div className="invoice-intake-tabs"><button className={mode === 'upload' ? 'is-active' : ''} onClick={() => setMode('upload')}><Upload size={15} /> Select document</button><button className={mode === 'manual' ? 'is-active' : ''} onClick={() => setMode('manual')}><FileText size={15} /> Manual invoice entry</button></div><section className="invoice-intake-layout"><div className="panel module-panel">{mode === 'upload' ? <><SectionHeading eyebrow="Document extraction" title="Choose an invoice file" detail="Extract PDF text or OCR an image, then review the suggestions before invoice verification." /><label className="upload-zone upload-zone--large"><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => { void handleInvoiceFile(event.target.files?.[0]) }} /><span className="upload-zone__icon"><Upload size={24} /></span><strong>{fileName || 'Choose an invoice file'}</strong><span>{extractingInvoice ? 'Extracting document…' : fileName ? 'Processed for review; file is not stored' : 'PDF, PNG or JPG · up to 10 MB'}</span></label>{documentExtraction && <div className="document-extraction"><strong>Review extracted suggestions</strong><p>Invoice {documentExtraction.suggested_fields.invoice_number ?? 'number not detected'} · {documentExtraction.suggested_fields.supplier_name ?? 'supplier not detected'} · total hint {documentExtraction.suggested_fields.total_amount == null ? 'not detected' : displayAmount(documentExtraction.suggested_fields.total_amount)}</p><p className="form-help">Confirm the supplier and approved purchase decision. OCR may misread values. The file is not stored.</p>{documentExtraction.warnings.map((warning) => <p className="form-help" key={warning}>{warning}</p>)}<details><summary>Review extracted text</summary><pre className="document-extraction__text">{documentExtraction.source_text}</pre></details></div>}<Button disabled={extractingInvoice} onClick={() => setMode('manual')}>{documentExtraction ? 'Review and enter invoice details' : 'Continue with manual entry'}</Button></> : <ManualInvoiceForm key={documentExtraction?.filename ?? 'manual-entry'} extraction={documentExtraction} decisions={decisions} quotes={quotes} saving={saving} onSave={saveInvoice} />}</div><div className="panel module-panel"><SectionHeading eyebrow="Saved records" title="Invoice review queue" detail="Invoices read from the backend database" /><div className="invoice-queue">{invoices.map((invoice) => <div className="invoice-queue-item" key={invoice.id}><span className="invoice-queue-icon"><FileText size={16} /></span><div><strong>{invoice.invoice_number}</strong><span>{invoice.supplier_name} · {displayAmount(invoice.invoice_total)}</span></div><StatusBadge tone={invoice.status === 'Matched' ? 'success' : 'warning'}>{invoice.status}</StatusBadge></div>)}</div>{!invoices.length && <div className="empty-state"><FileText size={18} /><strong>No invoices saved yet</strong><span>Record a purchase decision, then enter the supplier invoice.</span></div>}{lastResult && <div className="support-answer"><strong>Latest verification result: {String(lastResult.status ?? '')}</strong><p>Expected {displayAmount(Number(lastResult.expected_total ?? 0))}; billed {displayAmount(Number(lastResult.billed_total ?? 0))}; difference {displayAmount(Number(lastResult.total_difference ?? 0))}.</p></div>}</div></section></>
}

function ManualInvoiceForm({ decisions, quotes, saving, onSave, extraction }: { decisions: ApiDecision[]; quotes: ApiQuote[]; saving: boolean; extraction: DocumentExtraction | null; onSave: (payload: { purchase_decision_id: number; invoice_number: string; items: Array<{ item_name: string; quantity: number; unit_price: number }>; shipping_cost: number; tax_amount: number; discount_amount: number }) => Promise<void> }) {
  const [decisionId, setDecisionId] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [unitPrice, setUnitPrice] = useState(0)
  const [itemName, setItemName] = useState('')
  const [shipping, setShipping] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [taxAmount, setTaxAmount] = useState(0)
  const [validation, setValidation] = useState('')
  useEffect(() => { if (!decisionId && decisions.length) setDecisionId(String(decisions[0].id)) }, [decisionId, decisions])
  const decision = decisions.find((row) => row.id === Number(decisionId))
  const quote = quotes.find((row) => row.id === decision?.selected_quote_id)
  useEffect(() => {
    const item = quote?.items[0]
    if (item) { setItemName(item.item_name); setQuantity(item.quantity); setUnitPrice(item.unit_price); setShipping(quote.shipping_cost); setDiscount(quote.discount_amount); setTaxAmount(quote.tax_amount) }
  }, [quote?.id])
  useEffect(() => {
    if (!extraction) return
    const fields = extraction.suggested_fields
    const extractedItem = fields.items[0]
    if (fields.invoice_number) setInvoiceNumber(fields.invoice_number)
    if (extractedItem) { setItemName(extractedItem.item_name); setQuantity(extractedItem.quantity); setUnitPrice(extractedItem.unit_price) }
    if (fields.shipping_cost != null) setShipping(fields.shipping_cost)
    if (fields.discount_amount != null) setDiscount(fields.discount_amount)
    if (fields.tax_amount != null) setTaxAmount(fields.tax_amount)
  }, [extraction?.filename])
  const subtotal = quantity * unitPrice + shipping + taxAmount - discount
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!decision) { setValidation('Record a purchase decision before entering an invoice.'); return }
    if (!invoiceNumber.trim() || !itemName.trim() || quantity <= 0 || unitPrice < 0 || shipping < 0 || taxAmount < 0 || discount < 0) { setValidation('Enter an invoice number, item, positive quantity and non-negative amounts.'); return }
    setValidation('')
    await onSave({ purchase_decision_id: decision.id, invoice_number: invoiceNumber.trim(), items: [{ item_name: itemName.trim(), quantity, unit_price: unitPrice }], shipping_cost: shipping, tax_amount: taxAmount, discount_amount: discount })
    setInvoiceNumber('')
  }
  return <form className="module-form" onSubmit={(event) => { void submit(event) }}><SectionHeading eyebrow="Manual entry" title="Record invoice details" detail="BillWise will compare these amounts with the selected purchase decision." /><div className="form-grid"><label>Approved purchase decision<SelectField label="Purchase decision" value={decisionId} onChange={setDecisionId} options={decisions.map((row) => String(row.id))} /></label><label>Invoice reference<input required value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} placeholder="e.g. INV-1001" /></label><label className="form-grid__wide">Item description<input required value={itemName} onChange={(event) => setItemName(event.target.value)} /></label><label>Quantity<input type="number" min="0.01" required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label><label>Unit price<input type="number" min="0" required value={unitPrice} onChange={(event) => setUnitPrice(Number(event.target.value))} /></label><label>Shipping<input type="number" min="0" value={shipping} onChange={(event) => setShipping(Number(event.target.value))} /></label><label>Tax amount<input type="number" min="0" value={taxAmount} onChange={(event) => setTaxAmount(Number(event.target.value))} /></label><label>Discount<input type="number" min="0" value={discount} onChange={(event) => setDiscount(Number(event.target.value))} /></label><label>Calculated invoice total<input className="calculated-field" readOnly value={displayAmount(subtotal)} /></label></div>{validation && <p className="form-help form-help--error">{validation}</p>}<Button type="submit" disabled={saving || !decisions.length} icon={<Save size={15} />}>{saving ? 'Saving and verifying…' : 'Save and verify invoice'}</Button>{!decisions.length && <p className="form-help">No approved purchase decisions are available. Save a supplier quote and record a decision first.</p>}</form>
}

function buildVerificationRows(invoice: InvoiceRecord) {
  const expected = lineTotal(invoice.orderedQuantity, invoice.agreedUnitPrice, invoice.expectedShipping, invoice.expectedDiscount, invoice.expectedTaxRate)
  const actual = lineTotal(invoice.quantity, invoice.unitPrice, invoice.shipping, invoice.discount, invoice.taxRate)
  const quantityDifference = invoice.quantity - invoice.orderedQuantity
  const unitPriceDifference = invoice.unitPrice - invoice.agreedUnitPrice
  const shippingDifference = invoice.shipping - invoice.expectedShipping
  const discountDifference = invoice.discount - invoice.expectedDiscount
  const taxDifference = invoice.taxRate - invoice.expectedTaxRate
  const totalDifference = actual.total - expected.total
  return [
    { label: 'Supplier identity', expected: invoice.supplier, actual: invoice.supplier, difference: '—', status: 'Matched' },
    { label: 'Purchase order', expected: invoice.po, actual: invoice.po, difference: '—', status: 'Matched' },
    { label: 'Item description', expected: invoice.item, actual: invoice.item, difference: '—', status: 'Matched' },
    { label: 'Quantity', expected: `${invoice.orderedQuantity} units`, actual: `${invoice.quantity} units`, difference: quantityDifference ? `${quantityDifference > 0 ? '+' : ''}${quantityDifference} units` : '—', status: quantityDifference ? 'Mismatch' : 'Matched' },
    { label: 'Agreed unit price', expected: displayAmount(invoice.agreedUnitPrice), actual: displayAmount(invoice.unitPrice), difference: unitPriceDifference ? `${unitPriceDifference > 0 ? '+' : ''}${displayAmount(unitPriceDifference)}` : '—', status: unitPriceDifference ? 'Mismatch' : 'Matched' },
    { label: 'Shipping', expected: displayAmount(invoice.expectedShipping), actual: displayAmount(invoice.shipping), difference: shippingDifference ? `${shippingDifference > 0 ? '+' : ''}${displayAmount(shippingDifference)}` : '—', status: shippingDifference ? 'Mismatch' : 'Matched' },
    { label: 'Discount', expected: displayAmount(invoice.expectedDiscount), actual: displayAmount(invoice.discount), difference: discountDifference ? `${discountDifference > 0 ? '+' : ''}${displayAmount(discountDifference)}` : '—', status: discountDifference ? 'Mismatch' : 'Matched' },
    { label: 'Tax', expected: `${invoice.expectedTaxRate}%`, actual: `${invoice.taxRate}%`, difference: taxDifference ? `${taxDifference > 0 ? '+' : ''}${taxDifference}%` : '—', status: taxDifference ? 'Mismatch' : 'Matched' },
    { label: 'Invoice total', expected: displayAmount(expected.total), actual: displayAmount(actual.total), difference: totalDifference ? `${totalDifference > 0 ? '+' : ''}${displayAmount(totalDifference)}` : '—', status: totalDifference ? 'Mismatch' : 'Matched' },
  ]
}

function reviewReasonsFor(invoice: InvoiceRecord) {
  return leakRecords.filter((record) => record.invoice === invoice.id && record.category === 'Duplicate signal').map((record) => record.title)
}

function verificationStatusFor(invoice: InvoiceRecord): InvoiceRecord['status'] {
  const hasMismatch = buildVerificationRows(invoice).some((row) => row.status !== 'Matched')
  if (hasMismatch) return 'Mismatch'
  if (reviewReasonsFor(invoice).length) return 'Pending Review'
  return 'Matched'
}

function VerificationWorkspace({ onToast }: ModuleProps) {
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [details, setDetails] = useState<ApiInvoiceTimeline | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    void billwiseApi.invoices().then((rows) => { setInvoices(rows); setSelectedId(rows[0]?.id ?? null); setError('') }).catch((reason) => setError(errorMessage(reason)))
  }, [])
  useEffect(() => {
    if (selectedId === null) { setDetails(null); return }
    void billwiseApi.invoiceTimeline(selectedId).then(setDetails).catch((reason) => setError(errorMessage(reason)))
  }, [selectedId])
  const findings = details?.findings ?? []
  const current = invoices.find((invoice) => invoice.id === selectedId)
  return <><WorkspaceHeader eyebrow="Invoice intelligence / verification" title="Invoice / PO verification" description="Review verification results produced by the backend against the approved quote." action={<Button icon={<Upload size={16} />} onClick={() => onToast('Use Invoice Management → Manual invoice entry to submit and verify an invoice.')}>How to verify</Button>} /><ModuleNotice tone={error ? 'warning' : findings.length ? 'warning' : 'success'}>{error || (current ? `${current.status}: ${findings.length} discrepancy finding(s) returned by the backend.` : 'No saved invoices to verify yet.')}</ModuleNotice><div className="verification-layout"><aside className="panel verification-list-panel"><div className="panel__header"><SectionHeading eyebrow="Verification queue" title="Invoices" detail="Saved backend records" /></div><div className="verification-queue">{invoices.map((invoice) => <button type="button" className={cn('verification-queue-item', selectedId === invoice.id && 'is-active')} key={invoice.id} onClick={() => setSelectedId(invoice.id)}><div><strong>{invoice.invoice_number}</strong><span>{invoice.supplier_name}</span><small>{displayAmount(invoice.invoice_total)}</small></div><StatusBadge tone={invoice.status === 'Matched' ? 'success' : 'warning'}>{invoice.status}</StatusBadge></button>)}</div>{!invoices.length && <div className="empty-state"><FileText size={18} /><strong>No invoices in the queue</strong><span>Save and verify an invoice from Invoice Management.</span></div>}</aside><section className="panel module-panel verification-detail"><div className="verification-detail__top"><div><Eyebrow>{String(details?.invoice?.purchase_title ?? 'BillWise record')}</Eyebrow><h2>{current?.invoice_number ?? 'Select an invoice'}</h2><p>{current?.supplier_name ?? 'Verification details appear here'}</p></div>{current && <StatusBadge tone={current.status === 'Matched' ? 'success' : 'warning'}>{current.status}</StatusBadge>}</div><div className="module-tabs"><button className="is-active">Findings from backend</button></div>{findings.length ? <DataTable headers={['Finding', 'Severity', 'Evidence', 'Financial impact', 'Status']}>{findings.map((finding) => <tr key={finding.id}><td><strong>{finding.finding_type}</strong></td><td>{finding.severity}</td><td>{finding.description}</td><td>{displayAmount(finding.financial_impact)}</td><td><StatusBadge tone={finding.status === 'Resolved' ? 'success' : 'warning'}>{finding.status}</StatusBadge></td></tr>)}</DataTable> : current && <div className="empty-state"><Check size={20} /><strong>No discrepancies reported</strong><span>The backend returned no findings for this invoice.</span></div>}<Button variant="secondary" onClick={() => onToast('Findings remain evidence records; resolve them in Financial Leak Detector.')}>Review findings</Button></section></div></>
}

function EvidencePanel({ mismatches, reviewReasons, onToast }: { mismatches: Array<{ label: string; expected: string; actual: string; difference: string; status: string }>; reviewReasons: string[]; onToast: Toast }) { const hasReviewConditions = mismatches.length > 0 || reviewReasons.length > 0; return <div className="evidence-panel"><div className="evidence-summary"><ShieldAlert size={18} /><div><strong>{hasReviewConditions ? 'Review condition identified' : 'No corrective action required'}</strong><span>{hasReviewConditions ? 'Review the highlighted discrepancies and supporting signals before approving this invoice.' : 'The sample invoice can move forward in the workflow.'}</span></div></div>{hasReviewConditions ? <div className="evidence-findings">{mismatches.map((row) => <div className="evidence-finding" key={row.label}><div><strong>{row.label}</strong><span>Expected {row.expected} · actual {row.actual} · difference {row.difference}</span></div><StatusBadge tone="warning">Investigate</StatusBadge></div>)}{reviewReasons.map((reason) => <div className="evidence-finding" key={reason}><div><strong>Additional review signal</strong><span>{reason} linked to this invoice; compare the supporting delivery records before approval.</span></div><StatusBadge tone="warning">Investigate</StatusBadge></div>)}</div> : <div className="empty-state"><Check size={20} /><strong>Supporting values are aligned</strong><span>Evidence panel is intentionally quiet when no discrepancy is detected.</span></div>}<Button onClick={() => onToast(hasReviewConditions ? 'Review action recorded in the demo session.' : 'Invoice marked ready for approval in the demo session.')}>{hasReviewConditions ? 'Record corrective action' : 'Mark ready for approval'}</Button></div> }

function VerificationHistoryWorkspace({ onToast }: ModuleProps) {
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [findings, setFindings] = useState<ApiFinding[]>([])
  const [summary, setSummary] = useState<{ open_findings: number; money_at_risk: number; resolved_findings: number; resolved_impact: number } | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All statuses')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    void Promise.all([billwiseApi.invoices(), billwiseApi.findings(), billwiseApi.leakSummary()])
      .then(([invoiceRows, findingRows, totals]) => {
        setInvoices(invoiceRows); setFindings(findingRows); setSummary(totals)
        setSelectedId(invoiceRows[0]?.id ?? null); setError('')
      })
      .catch((reason) => setError(errorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])
  const filtered = invoices.filter((invoice) => (filter === 'All statuses' || invoice.status === filter) && (invoice.invoice_number + ' ' + invoice.supplier_name).toLowerCase().includes(search.toLowerCase()))
  const selected = invoices.find((invoice) => invoice.id === selectedId)
  const selectedFindings = findings.filter((finding) => finding.invoice_id === selectedId)
  const printHistory = () => { window.print(); onToast('Print dialog opened. Choose Save as PDF to export verification history.') }
  return <>
    <WorkspaceHeader eyebrow="Invoice intelligence / audit trail" title="Verification history" description="Review actual invoice checks and the backend findings recorded for each invoice." action={<Button variant="secondary" icon={<DownloadIcon />} onClick={printHistory}>Print history</Button>} />
    <ModuleNotice tone={error ? 'warning' : 'info'}>{error || (loading ? 'Loading saved invoice checks…' : 'Verification history comes from persisted invoice and finding records.')}</ModuleNotice>
    <MetricTiles items={[
      { label: 'Checks completed', value: String(invoices.length), meta: 'Saved invoices' },
      { label: 'Matched invoices', value: String(invoices.filter((invoice) => invoice.status === 'Matched').length), meta: 'No discrepancy findings', tone: 'green' },
      { label: 'Pending review', value: String(invoices.filter((invoice) => invoice.status === 'Pending Review').length), meta: 'Requires review', tone: 'amber' },
      { label: 'Open discrepancy exposure', value: displayAmount(summary?.money_at_risk ?? 0), meta: String(summary?.open_findings ?? 0) + ' open findings' },
    ]} />
    <section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Verification records" title="Invoice checks" detail="Select a record to inspect its finding evidence." /><SelectField label="Invoice result filter" value={filter} onChange={setFilter} options={['All statuses', 'Matched', 'Pending Review']} /></div><Toolbar search={search} onSearch={setSearch} /><DataTable headers={['Invoice', 'Supplier', 'Checked', 'Result', 'Findings', 'Review']} empty={loading ? 'Loading verification history…' : 'No saved invoice checks yet.'}>
      {filtered.map((invoice) => { const count = findings.filter((finding) => finding.invoice_id === invoice.id).length; return <tr key={invoice.id}><td><strong>{invoice.invoice_number}</strong></td><td>{invoice.supplier_name}</td><td>{invoice.created_at}</td><td><StatusBadge tone={invoice.status === 'Matched' ? 'success' : 'warning'}>{invoice.status}</StatusBadge></td><td>{count}</td><td><button className="table-action" onClick={() => setSelectedId(selectedId === invoice.id ? null : invoice.id)}>{selectedId === invoice.id ? 'Hide evidence' : 'View evidence'} <ArrowRight size={13} /></button></td></tr> })}
    </DataTable>{selected && <div className="investigation-block"><Eyebrow>{selected.invoice_number} · {selected.supplier_name}</Eyebrow><h3>Recorded findings</h3>{selectedFindings.length ? <DataTable headers={['Finding', 'Severity', 'Evidence', 'Impact', 'Status']}>{selectedFindings.map((finding) => <tr key={finding.id}><td>{finding.finding_type}</td><td>{finding.severity}</td><td>{finding.description}</td><td>{displayAmount(finding.financial_impact)}</td><td>{finding.status}</td></tr>)}</DataTable> : <p>No discrepancy findings were returned for this invoice.</p>}</div>}</section>
  </>
}

function LeakDetectorWorkspace({ onToast }: ModuleProps) {
  const [findings, setFindings] = useState<Array<ApiFinding & { invoice_id: number; invoice_number: string; supplier_name: string }>>([])
  const [summary, setSummary] = useState<{ open_findings: number; money_at_risk: number; resolved_findings: number; resolved_impact: number } | null>(null)
  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState('All severities')
  const [selected, setSelected] = useState<typeof findings[number] | null>(null)
  const [error, setError] = useState('')
  const refresh = async () => {
    try {
      const [rows, totals] = await Promise.all([billwiseApi.findings(), billwiseApi.leakSummary()])
      setFindings(rows); setSummary(totals); setSelected((current) => current ? rows.find((row) => row.id === current.id) ?? rows[0] ?? null : rows[0] ?? null); setError('')
    } catch (reason) { setError(errorMessage(reason)) }
  }
  useEffect(() => { void refresh() }, [])
  const filtered = findings.filter((record) => (severity === 'All severities' || record.severity === severity) && `${record.finding_type} ${record.supplier_name} ${record.invoice_number}`.toLowerCase().includes(search.toLowerCase()))
  const resolve = async () => {
    if (!selected) return
    try { await billwiseApi.resolveFinding(selected.id); await refresh(); onToast('Finding status updated to Resolved in the backend.') }
    catch (reason) { setError(errorMessage(reason)) }
  }
  return <><WorkspaceHeader eyebrow="Financial intelligence / discrepancy monitoring" title="Financial leak detector" description="Review discrepancies returned by invoice verification and resolve them with an audit trail." /><ModuleNotice tone={error ? 'warning' : 'info'}>{error || 'Finding amounts and status below are loaded directly from backend invoice checks.'}</ModuleNotice><MetricTiles items={[{ label: 'Open findings', value: String(summary?.open_findings ?? 0), meta: 'Needs review', tone: 'amber' }, { label: 'Money at risk', value: displayAmount(summary?.money_at_risk ?? 0), meta: 'Open invoice exposure' }, { label: 'Resolved findings', value: String(summary?.resolved_findings ?? 0), meta: 'Closed in backend', tone: 'green' }, { label: 'Resolved impact', value: displayAmount(summary?.resolved_impact ?? 0), meta: 'Positive impact only', tone: 'blue' }]} /><div className="leak-detector-layout"><section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Evidence queue" title="Invoice findings" detail="Select a backend finding" /><SelectField label="Severity" value={severity} onChange={setSeverity} options={['All severities', 'High', 'Medium', 'Low', 'Critical']} /></div><Toolbar search={search} onSearch={setSearch} /><div className="finding-list">{filtered.map((record) => <button className={cn('finding-row', selected?.id === record.id && 'is-active')} key={record.id} onClick={() => setSelected(record)}><span className={cn('finding-severity', `finding-severity--${record.severity.toLowerCase()}`)}>{record.severity.slice(0, 1)}</span><div><strong>{record.finding_type}</strong><span>{record.supplier_name} · {record.invoice_number}</span></div><div className="finding-impact"><strong>{formatCompactCurrency(record.financial_impact)}</strong><small>{record.status}</small></div><ArrowRight size={15} /></button>)}{!filtered.length && <div className="empty-state"><Search size={18} /><strong>No backend findings</strong><span>Findings appear after an invoice differs from its approved quote.</span></div>}</div></section><section className="panel module-panel investigation-panel">{selected ? <><div className="investigation-header"><div className={cn('finding-severity finding-severity--large', `finding-severity--${selected.severity.toLowerCase()}`)}>{selected.severity.slice(0, 1)}</div><div><Eyebrow>Invoice #{selected.invoice_id} · Finding #{selected.id}</Eyebrow><h2>{selected.finding_type}</h2><p>{selected.supplier_name} · {selected.invoice_number}</p></div></div><div className="investigation-impact"><span>Financial impact</span><strong>{displayAmount(selected.financial_impact)}</strong><StatusBadge tone={selected.status === 'Resolved' ? 'success' : 'warning'}>{selected.status}</StatusBadge></div><div className="investigation-block"><Eyebrow>Backend evidence</Eyebrow><p>{selected.description}</p></div><div className="investigation-block"><Eyebrow>Created</Eyebrow><p>{selected.created_at}</p></div><div className="investigation-actions"><Button disabled={selected.status !== 'Open'} onClick={() => { void resolve() }}>{selected.status === 'Open' ? 'Mark resolved' : 'Resolved'}</Button></div></> : <div className="empty-state"><ShieldAlert size={18} /><strong>Select a finding</strong><span>Backend evidence will appear here.</span></div>}</section></div></>
}

function PriceMemoryWorkspace({ onToast }: ModuleProps) {
  type PriceRow = { item: string; supplier: string; date: string; price: number; source: string }
  const [items, setItems] = useState<string[]>([])
  const [item, setItem] = useState('')
  const [supplier, setSupplier] = useState('All suppliers')
  const [rows, setRows] = useState<PriceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    void billwiseApi.priceItems().then((values) => { const names = values.map((row) => row.item_name); setItems(names); setItem(names[0] ?? ''); setError('') }).catch((reason) => setError(errorMessage(reason))).finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (!item) { setRows([]); return }
    setLoading(true)
    void billwiseApi.priceHistory(item).then((result) => {
      const history = result.history.map((row) => ({ item: String(row.item_name), supplier: String(row.supplier_name), date: String(row.quoted_at), price: Number(row.unit_price), source: `Quote #${row.quote_id}` })).reverse()
      setRows(history); setError('')
    }).catch((reason) => setError(errorMessage(reason))).finally(() => setLoading(false))
  }, [item])
  const suppliersForItem = uniqueValues(rows.map((record) => record.supplier))
  const filteredRows = rows.filter((record) => supplier === 'All suppliers' || record.supplier === supplier)
  const maxPrice = Math.max(...filteredRows.map((row) => row.price), 1)
  const firstPrice = filteredRows[0]?.price ?? 0
  const lastPrice = filteredRows[filteredRows.length - 1]?.price ?? 0
  const variation = firstPrice ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0
  return <><WorkspaceHeader eyebrow="Financial intelligence / historical pricing" title="Supplier price memory" description="Review item prices from saved quotations in the backend." action={<Button icon={<FileSearch size={16} />} onClick={() => onToast('Use the saved price evidence in Negotiation Copilot.')}>Use in copilot</Button>} /><ModuleNotice tone={error ? 'warning' : 'success'}>{error || 'Price history is loaded from saved BillWise quote records.'}</ModuleNotice><div className="memory-controls"><label>Item<SelectField label="Select item" value={item} onChange={(value) => { setItem(value); setSupplier('All suppliers') }} options={items} /></label><label>Supplier<SelectField label="Select supplier" value={supplier} onChange={setSupplier} options={['All suppliers', ...suppliersForItem]} /></label><span className="memory-filter-note"><History size={15} /> {rows.length} saved price records</span></div><MetricTiles items={[{ label: 'Latest price', value: filteredRows.length ? displayAmount(lastPrice) : '—', meta: item || 'No saved item', tone: 'blue' }, { label: 'Historical low', value: filteredRows.length ? displayAmount(Math.min(...filteredRows.map((row) => row.price))) : '—', meta: 'Lowest saved quote' }, { label: 'Price variation', value: filteredRows.length ? `${variation >= 0 ? '+' : ''}${variation.toFixed(1)}%` : '—', meta: 'Oldest to latest', tone: variation > 10 ? 'amber' : 'green' }, { label: 'Suppliers compared', value: String(suppliersForItem.length).padStart(2, '0'), meta: 'Saved quote history' }]} /><div className="memory-layout"><section className="panel module-panel"><SectionHeading eyebrow="Price movement" title={item ? `${item} over time` : 'No tracked items'} detail="Historical unit price · backend quote records" /><div className="price-chart">{filteredRows.map((row, index) => <div className="price-bar-row" key={`${row.supplier}-${row.date}-${index}`}><span>{row.date.slice(0, 10)}</span><div className="price-bar-track"><span style={{ width: `${(row.price / maxPrice) * 100}%` }} /></div><strong>{displayAmount(row.price)}</strong></div>)}</div>{loading && <p>Loading price history…</p>}{!loading && !filteredRows.length && <div className="empty-state"><History size={18} /><strong>No price records yet</strong><span>Save supplier quotes to build price memory.</span></div>}</section><section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Historical evidence" title="Price records" detail="Supplier context from saved quotes" /></div><DataTable headers={['Date', 'Supplier', 'Unit price', 'Source', 'Change']}>{filteredRows.map((row,index) => <tr key={`${row.supplier}-${row.date}-${index}`}><td>{row.date.slice(0,10)}</td><td><strong>{row.supplier}</strong></td><td><strong>{displayAmount(row.price)}</strong></td><td><StatusBadge tone="neutral">{row.source}</StatusBadge></td><td>{index === 0 ? 'Baseline' : `${row.price >= filteredRows[index - 1].price ? '+' : ''}${(((row.price - filteredRows[index - 1].price) / filteredRows[index - 1].price) * 100).toFixed(1)}%`}</td></tr>)}</DataTable></section></div></>
}

function TimeMachineWorkspace({ onToast }: ModuleProps) {
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [leftId, setLeftId] = useState<number | null>(null)
  const [rightId, setRightId] = useState<number | null>(null)
  const [events, setEvents] = useState<Array<{ event_type: string; description: string; event_date: string; record_id: number }>>([])
  const [error, setError] = useState('')
  useEffect(() => { void billwiseApi.invoices().then((rows) => { setInvoices(rows); setLeftId(rows[1]?.id ?? rows[0]?.id ?? null); setRightId(rows[0]?.id ?? null) }).catch((reason) => setError(errorMessage(reason))) }, [])
  useEffect(() => {
    if (rightId === null) { setEvents([]); return }
    void billwiseApi.invoiceTimeline(rightId).then((result) => {
      const invoice = result.invoice
      setEvents([{ event_type: 'Invoice verified', description: `${invoice.invoice_number} · ${invoice.supplier_name} · ${displayAmount(invoice.invoice_total)}`, event_date: invoice.created_at, record_id: rightId }, ...result.findings.map((finding) => ({ event_type: finding.finding_type, description: finding.description, event_date: finding.created_at, record_id: finding.id }))])
      setError('')
    }).catch((reason) => setError(errorMessage(reason)))
  }, [rightId])
  const left = invoices.find((row) => row.id === leftId)
  const right = invoices.find((row) => row.id === rightId)
  const delta = (right?.invoice_total ?? 0) - (left?.invoice_total ?? 0)
  const options = invoices.map((row) => String(row.id))
  return <><WorkspaceHeader eyebrow="Financial intelligence / historical exploration" title="Invoice time machine" description="Compare persisted invoices and inspect the selected invoice’s recorded findings." action={<Button variant="secondary" icon={<DownloadIcon />} onClick={() => onToast('Use the browser print command to save this review as a PDF.')}>Export comparison</Button>} /><ModuleNotice tone={error ? 'warning' : 'info'}>{error || 'Invoice history and findings are loaded from BillWise.'}</ModuleNotice><MetricTiles items={[{ label: 'Invoices explored', value: String(invoices.length), meta: 'Saved backend invoices' }, { label: 'Current invoice total', value: right ? displayAmount(right.invoice_total) : '—', meta: right?.invoice_number ?? 'No invoice selected' }, { label: 'Change between records', value: left && right ? `${delta >= 0 ? '+' : ''}${displayAmount(delta)}` : '—', meta: 'Current minus earlier', tone: delta > 0 ? 'amber' : 'green' }, { label: 'Recorded findings', value: String(events.filter((event) => event.event_type !== 'Invoice verified').length), meta: 'For selected invoice', tone: 'blue' }]} /><section className="panel module-panel"><div className="time-machine-controls"><div><Eyebrow>Compare two saved records</Eyebrow><h2>Earlier versus current invoice</h2><p>Choose invoices returned by the backend.</p></div><div className="time-selects"><label>Earlier invoice<SelectField label="Earlier invoice" value={String(leftId ?? '')} onChange={(value) => setLeftId(Number(value))} options={options} /></label><ArrowRight size={18} /><label>Current invoice<SelectField label="Current invoice" value={String(rightId ?? '')} onChange={(value) => setRightId(Number(value))} options={options} /></label></div></div>{left && right ? <div className="invoice-compare-cards"><div className="historical-card"><div><Eyebrow>Earlier record</Eyebrow><strong>{left.invoice_number}</strong></div><span>{left.supplier_name}</span><strong className="historical-card__total">{displayAmount(left.invoice_total)}</strong><small>{left.status}</small></div><div className="historical-card historical-card--current"><div><Eyebrow>Current record</Eyebrow><strong>{right.invoice_number}</strong></div><span>{right.supplier_name}</span><strong className="historical-card__total">{displayAmount(right.invoice_total)}</strong><small>{right.status}</small></div><div className={cn('invoice-delta-card', delta >= 0 ? 'invoice-delta-card--up' : 'invoice-delta-card--down')}><span>{delta >= 0 ? 'Change in total' : 'Reduction in total'}</span><strong>{delta >= 0 ? '+' : ''}{displayAmount(delta)}</strong><small>{right.invoice_number}</small></div></div> : <div className="empty-state"><History size={18} /><strong>No invoice history yet</strong><span>Saved invoice verifications will appear here.</span></div>}<div className="timeline">{events.map((event,index) => <div className="timeline-item" key={`${event.record_id}-${index}`}><span className="timeline-dot" /><div><strong>{event.event_type}</strong><span>{event.description}</span></div><small>{event.event_date}</small></div>)}</div><div className="time-machine-note"><AlertTriangle size={16} /><span>This history shows recorded values and findings; review the original purchase documents before acting.</span></div></section></>
}

function HistoricalCard({ invoice, label, current = false }: { invoice: typeof historicalInvoices[number]; label: string; current?: boolean }) { return <div className={cn('historical-card', current && 'historical-card--current')}><div><Eyebrow>{label}</Eyebrow><strong>{invoice.id}</strong></div><span>{invoice.date}</span><span>{invoice.supplier}</span><strong className="historical-card__total">{displayAmount(invoice.total)}</strong><small>{invoice.item} · {invoice.status}</small></div> }

type SimulatorReference = {
  quantity: number
  unitPrice: number
  shipping: number
  discount: number
  taxRate: number
  source: string
}

function findSimulatorReference(supplier: string, item: string): SimulatorReference | undefined {
  const invoice = invoiceRecords.find((record) => record.supplier === supplier && record.item === item)
  if (invoice) {
    return {
      quantity: invoice.quantity,
      unitPrice: invoice.unitPrice,
      shipping: invoice.shipping,
      discount: invoice.discount,
      taxRate: invoice.taxRate,
      source: 'Invoice ' + invoice.id,
    }
  }

  const quote = quoteRecords.find((record) => record.supplier === supplier && record.item === item)
  if (quote) {
    return {
      quantity: quote.quantity,
      unitPrice: quote.unitPrice,
      shipping: quote.shipping,
      discount: quote.discount,
      taxRate: quote.taxRate,
      source: 'Quotation ' + quote.id,
    }
  }

  return undefined
}

const simulatorItems = uniqueValues([
  ...invoiceRecords.map((record) => record.item),
  ...quoteRecords.map((record) => record.item),
])

function SimulatorWorkspace({ onToast }: ModuleProps) {
  type SavedScenario = { name: string; total: number; difference: number }
  const [quotes, setQuotes] = useState<ApiQuote[]>([])
  const [supplier, setSupplier] = useState('')
  const [item, setItem] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [unitPrice, setUnitPrice] = useState(0)
  const [shipping, setShipping] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [taxRate, setTaxRate] = useState(0)
  const [scenarios, setScenarios] = useState<SavedScenario[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    void Promise.all([billwiseApi.quotes(), billwiseApi.simulations()]).then(([quoteRows, saved]) => {
      setQuotes(quoteRows)
      const firstQuote = quoteRows[0]
      const firstItem = firstQuote?.items[0]
      if (firstQuote && firstItem) {
        setSupplier(firstQuote.supplier_name); setItem(firstItem.item_name)
        setQuantity(firstItem.quantity); setUnitPrice(firstItem.unit_price)
        setShipping(firstQuote.shipping_cost); setDiscount(firstQuote.discount_amount)
        const taxableBase = firstQuote.items_subtotal + firstQuote.shipping_cost - firstQuote.discount_amount
        setTaxRate(taxableBase > 0 ? firstQuote.tax_amount / taxableBase * 100 : 0)
      }
      setScenarios(saved.map((row) => {
        const approved = Number(row.approved_purchase_total ?? row.simulated_total)
        const total = Number(row.simulated_total)
        return { name: String(row.scenario_name), total, difference: approved - total }
      }))
      setError('')
    }).catch((reason) => setError(errorMessage(reason)))
  }, [])
  const allItems = uniqueValues(quotes.flatMap((quote) => quote.items.map((row) => row.item_name)))
  const suppliersForItem = uniqueValues(quotes.filter((quote) => quote.items.some((row) => row.item_name === item)).map((quote) => quote.supplier_name))
  const referenceQuote = quotes.find((quote) => quote.supplier_name === supplier && quote.items.some((row) => row.item_name === item))
  const referenceItem = referenceQuote?.items.find((row) => row.item_name === item)
  const original = lineTotal(referenceItem?.quantity ?? quantity, referenceItem?.unit_price ?? unitPrice, referenceQuote?.shipping_cost ?? shipping, referenceQuote?.discount_amount ?? discount, referenceQuote && (referenceQuote.items_subtotal + referenceQuote.shipping_cost - referenceQuote.discount_amount) > 0 ? referenceQuote.tax_amount / (referenceQuote.items_subtotal + referenceQuote.shipping_cost - referenceQuote.discount_amount) * 100 : taxRate)
  const modified = lineTotal(quantity, unitPrice, shipping, discount, taxRate)
  const difference = modified.total - original.total
  const percentChange = original.total ? difference / original.total * 100 : 0
  const applyReference = (nextSupplier: string, nextItem: string) => {
    const quote = quotes.find((row) => row.supplier_name === nextSupplier && row.items.some((entry) => entry.item_name === nextItem))
    const found = quote?.items.find((entry) => entry.item_name === nextItem)
    if (!quote || !found) return
    setQuantity(found.quantity); setUnitPrice(found.unit_price); setShipping(quote.shipping_cost); setDiscount(quote.discount_amount)
    const base = quote.items_subtotal + quote.shipping_cost - quote.discount_amount
    setTaxRate(base > 0 ? quote.tax_amount / base * 100 : 0)
  }
  const saveScenario = async () => {
    if (!referenceQuote) { setError('Save a supplier quote before running a scenario.'); return }
    setSaving(true)
    try {
      const result = await billwiseApi.runSimulation({
        purchase_request_id: referenceQuote.purchase_request_id,
        scenario_name: `${supplier} · ${item}`,
        quantity, unit_price: unitPrice, shipping_cost: shipping,
        tax_amount: modified.tax, discount_amount: discount,
      })
      const approved = Number(result.approved_purchase_total ?? original.total)
      const total = Number(result.simulated_total)
      setScenarios((current) => [{ name: String(result.scenario_name), total, difference: approved - total }, ...current])
      setError('')
      onToast('Scenario calculated and saved to the BillWise backend.')
    } catch (reason) { setError(errorMessage(reason)) }
    finally { setSaving(false) }
  }
  return <><WorkspaceHeader eyebrow="Financial intelligence / scenario planning" title="What-if financial simulator" description="Change a saved quote and persist the resulting scenario through the backend." /><ModuleNotice tone={error ? 'warning' : 'success'}>{error || 'Scenario calculations are deterministic. Saved scenarios are stored in the BillWise database.'}</ModuleNotice><div className="simulator-page-layout"><section className="panel module-panel"><SectionHeading eyebrow="Scenario inputs" title="Change the purchase" detail="Select a backend quote reference, then adjust its values." /><div className="simulator-page-form"><label>Item<SelectField label="Item" value={item} onChange={(next) => { setItem(next); const nextSupplier = quotes.find((quote) => quote.items.some((entry) => entry.item_name === next))?.supplier_name ?? ''; setSupplier(nextSupplier); applyReference(nextSupplier, next) }} options={allItems} /></label><label>Supplier<SelectField label="Supplier" value={supplier} onChange={(next) => { setSupplier(next); applyReference(next, item) }} options={suppliersForItem} /></label><label>Quantity<input type="number" min="0.01" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label><label>Unit price<input type="number" min="0" value={unitPrice} onChange={(event) => setUnitPrice(Number(event.target.value))} /></label><label>Shipping<input type="number" min="0" value={shipping} onChange={(event) => setShipping(Number(event.target.value))} /></label><label>Discount<input type="number" min="0" value={discount} onChange={(event) => setDiscount(Number(event.target.value))} /></label><label>Tax rate (%)<input type="number" min="0" value={taxRate} onChange={(event) => setTaxRate(Number(event.target.value))} /></label></div><div className="simulator-page-actions"><Button disabled={saving || !referenceQuote} onClick={() => { void saveScenario() }} icon={<Plus size={15} />}>{saving ? 'Saving scenario…' : 'Calculate and save scenario'}</Button><Button variant="ghost" onClick={() => applyReference(supplier,item)}>Reset to quote</Button></div></section><section className="panel module-panel simulator-output"><div className="simulator-output__hero"><div><Eyebrow>Modified procurement cost</Eyebrow><strong>{displayAmount(modified.total)}</strong><span>{supplier || 'Select supplier'} · {item || 'Select item'}</span></div><div className={cn('simulator-output__delta', difference <= 0 ? 'is-saving' : 'is-cost')}><span>{difference <= 0 ? 'Potential savings' : 'Additional expenditure'}</span><strong>{displayAmount(Math.abs(difference))}</strong><small>{difference <= 0 ? Math.abs(percentChange).toFixed(1) + '% below original' : percentChange.toFixed(1) + '% above original'}</small></div></div><div className="simulator-breakdown"><div><span>Saved quote reference</span><strong>{displayAmount(original.total)}</strong></div><div><span>Modified subtotal</span><strong>{displayAmount(modified.beforeTax)}</strong></div><div><span>Tax</span><strong>{displayAmount(modified.tax)}</strong></div><div><span>Cost difference</span><strong className={difference <= 0 ? 'positive-text' : 'negative-text'}>{difference >= 0 ? '+' : ''}{displayAmount(difference)}</strong></div></div><div className="scenario-tray"><div className="panel__header"><SectionHeading eyebrow="Saved scenarios" title="Backend comparison tray" detail="Previously saved server calculations" /><StatusBadge tone="info">{scenarios.length} saved</StatusBadge></div>{scenarios.length ? scenarios.map((scenario,index) => <div className="scenario-row" key={scenario.name + index}><span>{scenario.name}</span><strong>{displayAmount(scenario.total)}</strong><small className={scenario.difference >= 0 ? 'positive-text' : 'negative-text'}>{scenario.difference >= 0 ? 'Save ' : '+ '}{displayAmount(Math.abs(scenario.difference))}</small></div>) : <div className="empty-state"><Layers3 size={18} /><strong>No saved scenarios</strong><span>Calculate one to store it in BillWise.</span></div>}</div></section></div></>
}

type CopilotPriceContext = {
  currentPrice: number | null
  currentSource: string
  historicalPrice: number | null
  historicalSource: string
  competingQuote: QuoteRecord | null
  quantity: number
}

function getCopilotPriceContext(supplier: string, item: string): CopilotPriceContext {
  const itemRecords = priceMemory.filter((record) => record.item === item)
  const supplierRecords = itemRecords.filter((record) => record.supplier === supplier)
  const latestSupplierRecord = supplierRecords[supplierRecords.length - 1]
  const currentQuote = quoteRecords.find((record) => record.supplier === supplier && record.item === item)
  const currentInvoice = invoiceRecords.find((record) => record.supplier === supplier && record.item === item)
  const currentPrice = currentQuote?.unitPrice ?? latestSupplierRecord?.price ?? null
  const currentSource = currentQuote
    ? 'Quotation ' + currentQuote.id
    : currentInvoice
      ? 'Invoice ' + currentInvoice.id
      : latestSupplierRecord
        ? latestSupplierRecord.source + ' · ' + latestSupplierRecord.date
        : 'No selected-supplier record'

  const previousSupplierRecords = latestSupplierRecord ? supplierRecords.slice(0, -1) : []
  const otherSupplierRecords = itemRecords.filter((record) => record.supplier !== supplier)
  const historyPool = previousSupplierRecords.length ? previousSupplierRecords : otherSupplierRecords
  const historicalRecord = historyPool.reduce<typeof itemRecords[number] | undefined>(
    (lowest, record) => !lowest || record.price < lowest.price ? record : lowest,
    undefined,
  ) ?? latestSupplierRecord ?? itemRecords[0]
  const competingQuote = quoteRecords
    .filter((record) => record.item === item && record.supplier !== supplier)
    .sort((left, right) => left.unitPrice - right.unitPrice)[0] ?? null

  return {
    currentPrice,
    currentSource,
    historicalPrice: historicalRecord?.price ?? currentPrice,
    historicalSource: historicalRecord ? historicalRecord.supplier + ' · ' + historicalRecord.date : 'No item history available',
    competingQuote,
    quantity: currentQuote?.quantity ?? currentInvoice?.quantity ?? 1,
  }
}

function copilotSuppliersForItem(item: string) {
  return uniqueValues([
    ...priceMemory.filter((record) => record.item === item).map((record) => record.supplier),
    ...quoteRecords.filter((record) => record.item === item).map((record) => record.supplier),
  ])
}

const copilotItems = uniqueValues([
  ...priceMemory.map((record) => record.item),
  ...quoteRecords.map((record) => record.item),
])

function suggestedCopilotTarget(context: CopilotPriceContext) {
  if (context.currentPrice === null) return 0
  if (context.historicalPrice === null) return Math.round(context.currentPrice * 0.95)
  return Math.round((context.currentPrice + context.historicalPrice) / 2)
}

function CopilotWorkspace({ onToast }: ModuleProps) {
  const [quotes, setQuotes] = useState<ApiQuote[]>([])
  const [item, setItem] = useState('')
  const [supplierId, setSupplierId] = useState<number | null>(null)
  const [target, setTarget] = useState(0)
  const [tone, setTone] = useState('Professional')
  const [message, setMessage] = useState('')
  const [aiGenerated, setAiGenerated] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([])
  useEffect(() => {
    void Promise.all([billwiseApi.quotes(), billwiseApi.negotiationDrafts()]).then(([rows,drafts]) => {
      setQuotes(rows)
      const firstItem = rows[0]?.items[0]?.item_name ?? ''
      setItem(firstItem)
      setSupplierId(rows[0]?.supplier_id ?? null)
      const latest = drafts[0] as Record<string, unknown> | undefined
      if (latest?.draft_message) setMessage(String(latest.draft_message))
    }).catch((reason) => setError(errorMessage(reason)))
  }, [])
  const itemNames = uniqueValues(quotes.flatMap((quote) => quote.items.map((entry) => entry.item_name)))
  const suppliersForItem = uniqueValues(quotes.filter((quote) => quote.items.some((entry) => entry.item_name === item)).map((quote) => quote.supplier_name))
  const selectedQuote = quotes.find((quote) => quote.supplier_id === supplierId && quote.items.some((entry) => entry.item_name === item))
  const itemQuote = selectedQuote?.items.find((entry) => entry.item_name === item)
  const competing = quotes.filter((quote) => quote.supplier_id !== supplierId && quote.items.some((entry) => entry.item_name === item)).sort((a,b) => (a.items.find((entry) => entry.item_name === item)?.unit_price ?? 0) - (b.items.find((entry) => entry.item_name === item)?.unit_price ?? 0))[0]
  const competingItem = competing?.items.find((entry) => entry.item_name === item)
  useEffect(() => {
    if (!item) return
    void billwiseApi.priceHistory(item).then((result) => setHistory(result.history)).catch(() => setHistory([]))
  }, [item])
  const historicalLow = history.length ? Math.min(...history.map((row) => Number(row.unit_price))) : itemQuote?.unit_price ?? 0
  const current = itemQuote?.unit_price ?? 0
  const suggested = competingItem?.unit_price ?? historicalLow
  useEffect(() => { if (!target && suggested) setTarget(suggested) }, [suggested, target])
  const updateItem = (next: string) => {
    setItem(next)
    const nextQuote = quotes.find((quote) => quote.items.some((entry) => entry.item_name === next))
    setSupplierId(nextQuote?.supplier_id ?? null)
    setTarget(0); setMessage('')
  }
  const updateSupplier = (name: string) => {
    const next = quotes.find((quote) => quote.supplier_name === name && quote.items.some((entry) => entry.item_name === item))
    setSupplierId(next?.supplier_id ?? null); setTarget(0); setMessage('')
  }
  const createDraft = async () => {
    if (!selectedQuote || !item) { setError('Save a supplier quote for this item before drafting a negotiation.'); return }
    setSaving(true)
    try {
      const draft = await billwiseApi.createNegotiationDraft({ supplier_id: selectedQuote.supplier_id, item_name: item, tone, target_price: target || null })
      setMessage(String(draft.draft_message ?? ''))
      setAiGenerated(Boolean(draft.ai_generated))
      setError('')
      onToast(Boolean(draft.ai_generated) ? 'AI-assisted wording saved; BillWise calculated the evidence.' : 'Evidence-based fallback draft saved.')
    } catch (reason) { setError(errorMessage(reason)) }
    finally { setSaving(false) }
  }
  const copyMessage = async () => {
    if (!message) { onToast('Create a saved evidence-based draft first.'); return }
    try { await navigator.clipboard.writeText(message); onToast('Saved negotiation draft copied to clipboard.') }
    catch { onToast('Copy is unavailable in this browser; the draft remains visible.') }
  }
  return <><WorkspaceHeader eyebrow="Financial intelligence / negotiation" title="AI negotiation copilot" description="Use saved supplier evidence for a draft. Optional AI can help with wording; BillWise calculates all prices." action={<Button icon={<Copy size={15} />} onClick={() => { void copyMessage() }}>Copy message</Button>} /><ModuleNotice tone={error ? 'warning' : 'info'}>{error || (aiGenerated === null ? 'BillWise calculates price evidence deterministically. Configure OPENAI_API_KEY for optional AI wording; messages are never sent.' : aiGenerated ? 'AI assisted with wording only. Prices and evidence came from BillWise calculations. The draft was not sent.' : 'No AI key or AI service response was available, so BillWise used its evidence-based fallback. The draft was not sent.')}</ModuleNotice><div className="copilot-controls"><label>Supplier<SelectField label="Supplier" value={selectedQuote?.supplier_name ?? ''} onChange={updateSupplier} options={suppliersForItem} /></label><label>Item<SelectField label="Item" value={item} onChange={updateItem} options={itemNames} /></label><label>Target unit price<input type="number" min="0" value={target} onChange={(event) => setTarget(Number(event.target.value))} /></label><label>Tone<SelectField label="Tone" value={tone} onChange={setTone} options={['Professional','Friendly','Firm']} /></label><Button variant="secondary" disabled={saving || !selectedQuote} onClick={() => { void createDraft() }} icon={<Sparkles size={15} />}>{saving ? 'Preparing…' : 'Create saved draft'}</Button></div><div className="copilot-grid"><section className="panel module-panel"><div className="copilot-heading"><div className="copilot-orb"><Sparkles size={19} /></div><div><Eyebrow>Saved price evidence</Eyebrow><h2>Negotiation position</h2><p>Evidence is selected for {item || 'the selected item'} and {selectedQuote?.supplier_name ?? 'the selected supplier'}.</p></div></div><div className="copilot-evidence"><CopilotEvidence label="Current selected supplier quote" value={itemQuote ? displayAmount(current) : 'Unavailable'} note={itemQuote ? `Quote #${selectedQuote?.id} · ${item}` : 'No saved quote for selected supplier'} /><CopilotEvidence label="Historical low" value={history.length ? displayAmount(historicalLow) : 'Unavailable'} note={history.length ? `${history.length} saved quote record(s)` : 'No earlier saved quote'} /><CopilotEvidence label="Best competing quote" value={competingItem ? displayAmount(competingItem.unit_price) : 'Unavailable'} note={competingItem ? `${competing?.supplier_name} · ${item}` : 'No competing supplier quote'} /><CopilotEvidence label="Negotiation target" value={target ? displayAmount(target) : '—'} note="Editable target submitted to backend" highlight /></div><div className="talking-points"><Eyebrow>Evidence note</Eyebrow><p>The backend creates a rule-based draft from saved quotes. Validate the terms before sending it yourself.</p></div></section><section className="panel module-panel message-panel"><div className="panel__header"><SectionHeading eyebrow="Saved supplier outreach draft" title="Negotiation message" detail="Editable only after backend draft creation · not sent" /></div><textarea className="copilot-message" value={message} readOnly placeholder="Create a saved draft to see the backend generated message." /><div className="message-footer"><span><LockKeyhole size={13} /> Draft only</span><button onClick={() => onToast('The backend only stores the draft. It never contacts the supplier.')}>Why this is simulated <ArrowRight size={13} /></button></div></section></div></>
}

function CopilotEvidence({ label, value, note, highlight = false }: { label: string; value: string; note: string; highlight?: boolean }) { return <div className={cn('copilot-evidence-item', highlight && 'copilot-evidence-item--highlight')}><span>{label}</span><strong>{value}</strong><small>{note}</small></div> }

function InsightsWorkspace({ path, onToast }: { path: string } & ModuleProps) {
  const [data, setData] = useState<BusinessAnalytics | null>(null)
  const [period, setPeriod] = useState('Last 6 months')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    void billwiseApi.analytics()
      .then((result) => { setData(result); setError('') })
      .catch((reason) => setError(errorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])
  const pageInfo: Record<string, { eyebrow: string; title: string; description: string }> = {
    '/insights/reports': { eyebrow: 'Business insights / financial reports', title: 'Financial reports', description: 'Review actual quotes, recorded decisions, invoices and discrepancy findings.' },
    '/insights/analytics': { eyebrow: 'Business insights / procurement analytics', title: 'Procurement analytics', description: 'Explore recorded purchase spend and supplier activity.' },
    '/insights/savings': { eyebrow: 'Business insights / quote comparisons', title: 'Savings history', description: 'Review quote comparison differences attached to saved purchase decisions.' },
    '/insights/suppliers': { eyebrow: 'Business insights / supplier intelligence', title: 'Supplier insights', description: 'Review supplier quote, purchase and invoice counts from BillWise records.' },
  }
  const page = pageInfo[path] ?? pageInfo['/insights/analytics']
  const summary = data?.summary
  const monthLimit = period === 'All months' ? data?.monthly_spend.length ?? 0 : period === 'Last 12 months' ? 12 : 6
  const monthly = (data?.monthly_spend ?? []).slice(-monthLimit)
  const filteredSavings = (data?.savings_history ?? []).filter((row) => (period === 'All months' || row.created_at.slice(0, 7) >= (monthly[0]?.month ?? '9999-99')) && (row.purchase_title + ' ' + row.supplier_name).toLowerCase().includes(search.toLowerCase()))
  const filteredSuppliers = (data?.suppliers ?? []).filter((row) => (row.supplier_name).toLowerCase().includes(search.toLowerCase()))
  const maxSpend = Math.max(1, ...monthly.map((row) => row.selected_spend))
  const exportView = () => { window.print(); onToast('Print dialog opened. Choose Save as PDF to export this report.') }
  const notice = error || (loading ? 'Loading saved BillWise records…' : 'Figures below are calculated from records stored in the BillWise database.')
  if (path === '/insights/reports') return <>
    <WorkspaceHeader eyebrow={page.eyebrow} title={page.title} description={page.description} action={<Button icon={<DownloadIcon />} onClick={exportView}>Print report</Button>} />
    <ModuleNotice tone={error ? 'warning' : 'info'}>{notice}</ModuleNotice>
    <div className="memory-controls"><label>Period<SelectField label="Report period" value={period} onChange={setPeriod} options={['Last 6 months', 'Last 12 months', 'All months']} /></label></div>
    <MetricTiles items={[
      { label: 'Selected purchase spend', value: displayAmount(summary?.selected_spend ?? 0), meta: 'Recorded decisions' },
      { label: 'Quote comparison difference', value: displayAmount(summary?.quote_comparison_savings ?? 0), meta: 'Decision benchmark', tone: 'blue' },
      { label: 'Invoices recorded', value: String(summary?.total_invoices ?? 0), meta: 'Saved in BillWise' },
      { label: 'Open findings', value: String(summary?.open_findings ?? 0), meta: displayAmount(summary?.money_at_risk ?? 0) + ' positive exposure', tone: 'amber' },
    ]} />
    <section className="panel module-panel"><SectionHeading eyebrow="Recorded purchase activity" title="Monthly report" detail="Purchase totals reflect recorded supplier decisions." /><DataTable headers={['Month', 'Decisions', 'Selected spend', 'Quote comparison difference']} empty={loading ? 'Loading report data…' : 'No purchase decisions have been recorded yet.'}>
      {monthly.map((row) => <tr key={row.month}><td>{row.month}</td><td>{row.purchase_count}</td><td>{displayAmount(row.selected_spend)}</td><td>{displayAmount(row.quote_comparison_savings)}</td></tr>)}
    </DataTable></section>
  </>
  if (path === '/insights/savings') return <>
    <WorkspaceHeader eyebrow={page.eyebrow} title={page.title} description={page.description} action={<Button icon={<DownloadIcon />} onClick={exportView}>Print savings history</Button>} />
    <ModuleNotice tone={error ? 'warning' : 'info'}>{notice} Quote comparison differences are benchmarks, not proof of realized or recovered savings.</ModuleNotice>
    <MetricTiles items={[
      { label: 'Recorded decisions', value: String(summary?.purchase_decisions ?? 0), meta: 'Saved choices' },
      { label: 'Quote comparison difference', value: displayAmount(summary?.quote_comparison_savings ?? 0), meta: 'Highest quote versus selected quote', tone: 'blue' },
      { label: 'Selected purchase spend', value: displayAmount(summary?.selected_spend ?? 0), meta: 'Recorded decisions' },
      { label: 'Invoices needing review', value: String(summary?.pending_invoices ?? 0), meta: 'Not counted as savings', tone: 'amber' },
    ]} />
    <section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Decision evidence" title="Saved quote comparisons" detail="Each row comes from a purchase decision and its selected supplier quote." /></div><Toolbar search={search} onSearch={setSearch} /><DataTable headers={['Purchase request', 'Selected supplier', 'Selected total', 'Quote comparison difference', 'Recorded']} empty={loading ? 'Loading saved decisions…' : 'No purchase decisions have been recorded yet.'}>
      {filteredSavings.map((row) => <tr key={row.id}><td><strong>{row.purchase_title}</strong><small>Request #{row.purchase_request_id}</small></td><td>{row.supplier_name}</td><td>{displayAmount(row.selected_total)}</td><td>{displayAmount(row.quote_comparison_savings)}</td><td>{row.created_at}</td></tr>)}
    </DataTable></section>
  </>
  if (path === '/insights/suppliers') return <>
    <WorkspaceHeader eyebrow={page.eyebrow} title={page.title} description={page.description} action={<Button icon={<DownloadIcon />} onClick={exportView}>Print supplier report</Button>} />
    <ModuleNotice tone={error ? 'warning' : 'info'}>{notice} Counts show recorded activity; they are not supplier quality ratings.</ModuleNotice>
    <MetricTiles items={[
      { label: 'Suppliers with quotes', value: String(summary?.suppliers_tracked ?? 0), meta: 'Saved suppliers' },
      { label: 'Recorded purchase spend', value: displayAmount(summary?.selected_spend ?? 0), meta: 'Selected quotes' },
      { label: 'Supplier quote records', value: String(summary?.total_quotes ?? 0), meta: 'All saved quotes' },
      { label: 'Open invoice findings', value: String(summary?.open_findings ?? 0), meta: 'Across all suppliers', tone: 'amber' },
    ]} />
    <section className="panel module-panel"><div className="panel__header"><SectionHeading eyebrow="Supplier records" title="Saved supplier activity" detail="Purchases and invoice counts are taken from stored records." /></div><Toolbar search={search} onSearch={setSearch} /><DataTable headers={['Supplier', 'Quotes', 'Decisions', 'Selected spend', 'Invoices', 'Open findings']} empty={loading ? 'Loading supplier activity…' : 'No supplier quote records yet.'}>
      {filteredSuppliers.map((row) => <tr key={row.supplier_id}><td><strong>{row.supplier_name}</strong></td><td>{row.quote_count}</td><td>{row.decision_count}</td><td>{displayAmount(row.selected_spend)}</td><td>{row.invoice_count}</td><td>{row.open_findings}</td></tr>)}
    </DataTable></section>
  </>
  return <>
    <WorkspaceHeader eyebrow={page.eyebrow} title={page.title} description={page.description} action={<Button icon={<DownloadIcon />} onClick={exportView}>Print analytics</Button>} />
    <ModuleNotice tone={error ? 'warning' : 'info'}>{notice} Months without recorded purchase decisions are not shown.</ModuleNotice>
    <div className="memory-controls"><label>Period<SelectField label="Analytics period" value={period} onChange={setPeriod} options={['Last 6 months', 'Last 12 months', 'All months']} /></label></div>
    <MetricTiles items={[
      { label: 'Selected purchase spend', value: displayAmount(summary?.selected_spend ?? 0), meta: String(summary?.purchase_decisions ?? 0) + ' decisions' },
      { label: 'Supplier participation', value: String(summary?.suppliers_tracked ?? 0), meta: String(summary?.total_quotes ?? 0) + ' quotes' },
      { label: 'Quote comparison difference', value: displayAmount(summary?.quote_comparison_savings ?? 0), meta: 'Decision benchmark', tone: 'blue' },
      { label: 'Open discrepancy exposure', value: displayAmount(summary?.money_at_risk ?? 0), meta: String(summary?.open_findings ?? 0) + ' findings', tone: 'amber' },
    ]} />
    <div className="insights-grid"><section className="panel module-panel"><SectionHeading eyebrow="Recorded purchase spend" title="Monthly movement" detail="Totals by purchase-decision month" />
      {monthly.length ? <div className="insight-bars">{monthly.map((row) => <div className="insight-bar" key={row.month}><span style={{ height: Math.max(3, (row.selected_spend / maxSpend) * 100) + '%' }} /><small>{row.month}</small></div>)}</div> : <div className="empty-state"><BarChart3 size={18} /><strong>No purchase activity yet</strong><span>Record decisions from saved supplier comparisons to populate analytics.</span></div>}
    </section><section className="panel module-panel"><SectionHeading eyebrow="Supplier activity" title="Recorded suppliers" detail="Based on saved quotes, decisions and invoices." /><DataTable headers={['Supplier', 'Quotes', 'Decisions', 'Selected spend']} empty={loading ? 'Loading supplier activity…' : 'No supplier records yet.'}>
      {(data?.suppliers ?? []).slice(0, 6).map((row) => <tr key={row.supplier_id}><td>{row.supplier_name}</td><td>{row.quote_count}</td><td>{row.decision_count}</td><td>{displayAmount(row.selected_spend)}</td></tr>)}
    </DataTable></section></div>
  </>
}

function InsightNote({ icon, title, detail, tone }: { icon: ReactNode; title: string; detail: string; tone: string }) { return <div className="insight-note"><span className={`insight-note__icon insight-note__icon--${tone}`}>{icon}</span><div><strong>{title}</strong><span>{detail}</span></div><ArrowRight size={14} /></div> }

function SettingsWorkspace({ path, onToast }: { path: string } & ModuleProps) {
  const [storedSettings] = useState<Record<string, string>>(() => {
    try { return JSON.parse(window.localStorage.getItem('billwise.settings') ?? '{}') as Record<string, string> }
    catch { return {} }
  })
  const [saved, setSaved] = useState(false)
  const [businessName, setBusinessName] = useState(storedSettings.businessName ?? 'Arbor & Co.')
  const [legalName, setLegalName] = useState(storedSettings.legalName ?? 'Arbor & Co.')
  const [currency, setCurrency] = useState(storedSettings.currency ?? 'INR · ₹')
  const [reviewWindow, setReviewWindow] = useState(storedSettings.reviewWindow ?? 'Last 30 days')
  const [density, setDensity] = useState(storedSettings.density ?? 'Comfortable')
  const [notificationSummary, setNotificationSummary] = useState(storedSettings.notificationSummary ?? 'Important alerts only')
  const [displayName, setDisplayName] = useState(storedSettings.displayName ?? 'Workspace owner')
  const [email, setEmail] = useState(storedSettings.email ?? '')
  const [supportTopic, setSupportTopic] = useState(storedSettings.supportTopic ?? 'Using BillWise')
  const save = () => {
    try {
      window.localStorage.setItem('billwise.settings', JSON.stringify({ businessName, legalName, currency, reviewWindow, density, notificationSummary, displayName, email, supportTopic }))
      setSaved(true)
      onToast('Settings saved in this browser.')
    } catch {
      setSaved(false)
      onToast('Browser storage is unavailable. Settings were not saved.')
    }
  }
  if (path === '/settings/business') return <><WorkspaceHeader eyebrow="Settings / workspace identity" title="Business profile" description="Keep the company identity and display currency consistent across procurement records." action={<Button icon={<Save size={15} />} onClick={save}>Save profile</Button>} badge="Browser storage" /><div className="settings-layout"><section className="panel module-panel"><SectionHeading eyebrow="Business information" title="Arbor & Co." detail="Business details saved for this browser." /><div className="settings-form"><label>Business name<input value={businessName} onChange={(event) => { setBusinessName(event.target.value); setSaved(false) }} /></label><label>Legal or trading name<input value={legalName} onChange={(event) => { setLegalName(event.target.value); setSaved(false) }} /></label><label>Primary currency<SelectField label="Primary currency" value={currency} onChange={(value) => { setCurrency(value); setSaved(false) }} options={['INR · ₹', 'USD · $', 'EUR · €']} /></label><label>Default review window<SelectField label="Default review window" value={reviewWindow} onChange={(value) => { setReviewWindow(value); setSaved(false) }} options={['Last 30 days', 'Last 90 days', 'Year to date']} /></label></div><ModuleNotice tone={saved ? 'success' : 'info'}>{saved ? 'Business profile changes are saved in this browser.' : 'These details are saved in this browser; they do not change quote or invoice records.'}</ModuleNotice></section><section className="panel module-panel"><SectionHeading eyebrow="Profile context" title="Keep records consistent" detail="Useful conventions for future integrations." /><div className="principle-list"><div><Check size={15} /><span>Use the same company name on quotations, purchase decisions and invoices.</span></div><div><Check size={15} /><span>Currency changes do not perform conversion or alter stored values.</span></div><div><Check size={15} /><span>Workspace identity is local until a backend is connected.</span></div></div></section></div></>
  if (path === '/settings/preferences') return <><WorkspaceHeader eyebrow="Settings / experience controls" title="Preferences" description="Choose how BillWise presents your saved workspace and review information." action={<Button icon={<Save size={15} />} onClick={save}>Save preferences</Button>} badge="Browser storage" /><div className="settings-layout"><section className="panel module-panel"><SectionHeading eyebrow="Interface preferences" title="Workspace display" detail="Controls are local to this browser session." /><div className="settings-form"><label>Workspace density<SelectField label="Workspace density" value={density} onChange={(value) => { setDensity(value); setSaved(false) }} options={['Comfortable', 'Compact']} /></label><label>Default review window<SelectField label="Default review window" value={reviewWindow} onChange={(value) => { setReviewWindow(value); setSaved(false) }} options={['Last 30 days', 'Last 90 days', 'Year to date']} /></label><label>Display currency<SelectField label="Display currency" value={currency} onChange={(value) => { setCurrency(value); setSaved(false) }} options={['INR · ₹', 'USD · $', 'EUR · €']} /></label><label>Notification summary<select value={notificationSummary} onChange={(event) => { setNotificationSummary(event.target.value); setSaved(false) }}><option>Important alerts only</option><option>All available activity</option></select></label></div><ModuleNotice tone={saved ? 'success' : 'info'}>{saved ? 'Preference changes are saved in this browser.' : 'Preferences change presentation only; no notification service is connected.'}</ModuleNotice></section><section className="panel module-panel"><SectionHeading eyebrow="Preference guidance" title="Keep the review focused" detail="Recommended defaults for a first-time user." /><div className="principle-list"><div><Check size={15} /><span>Comfortable density keeps tables readable during a presentation.</span></div><div><Check size={15} /><span>Use a shorter review window for a focused operating view.</span></div><div><Check size={15} /><span>Alerts remain sample notifications until integrations are added.</span></div></div></section></div></>
  if (path === '/settings/account') return <><WorkspaceHeader eyebrow="Settings / account controls" title="Account settings" description="Review the local profile used by this frontend-only workspace." action={<Button icon={<Save size={15} />} onClick={save}>Save account</Button>} badge="Browser storage" /><div className="settings-layout"><section className="panel module-panel"><SectionHeading eyebrow="Profile and access" title="Workspace owner" detail="Authentication and permissions are not connected in this demo." /><div className="settings-form"><label>Display name<input value={displayName} onChange={(event) => { setDisplayName(event.target.value); setSaved(false) }} /></label><label>Email address<input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setSaved(false) }} /></label><label>Workspace role<select defaultValue="Owner"><option>Owner</option><option>Reviewer</option><option>Viewer</option></select></label><label>Session status<input readOnly className="calculated-field" value="Local demo session" /></label></div><ModuleNotice tone={saved ? 'success' : 'warning'}>{saved ? 'Account display changes are saved in this browser.' : 'No sign-in, password, permission, or account mutation is performed.'}</ModuleNotice></section><section className="panel module-panel"><SectionHeading eyebrow="Access boundary" title="What is and is not connected" detail="This keeps the demo honest." /><div className="principle-list"><div><Check size={15} /><span>Profile values remain in component state and reset on reload.</span></div><div><Check size={15} /><span>No real account, team, or permission records are changed.</span></div><div><Check size={15} /><span>Backend authentication can be added without changing this navigation model.</span></div></div></section></div></>
  return <><WorkspaceHeader eyebrow="Settings / support" title="Help and support" description="Find concise guidance for using the BillWise frontend demonstration responsibly." action={<Button icon={<ArrowRight size={15} />} onClick={() => onToast('Support request drafting is available in this demo only.')}>Draft support note</Button>} /><ModuleNotice>BillWise is a frontend demonstration. Support actions below do not send a message or create a ticket.</ModuleNotice><div className="settings-layout"><section className="panel module-panel"><SectionHeading eyebrow="Common questions" title="Choose a topic" detail="The selected topic is used only to shape the local guidance view." /><div className="settings-form"><label>Support topic<SelectField label="Support topic" value={supportTopic} onChange={setSupportTopic} options={['Using BillWise', 'Using invoice verification', 'Working with quotations', 'Understanding savings figures']} /></label></div><div className="support-answer"><strong>{supportTopic}</strong><p>{supportTopic === 'Using invoice verification' ? 'Open Invoice / PO Verification to compare expected and actual values, then record a local review action.' : supportTopic === 'Working with quotations' ? 'Use Supplier Quotations to select a file locally, search records, or add a structured quotation in the current session.' : supportTopic === 'Understanding savings figures' ? '₹78,000 is the broader opportunity scope, ₹58,260 is itemized evidence-backed impact, and ₹56,000 is verified savings.' : 'Sample records are illustrative and are not connected to accounting, banking, OCR, live AI, or supplier messaging.'}</p></div></section><section className="panel module-panel"><SectionHeading eyebrow="Need more help?" title="Support boundaries" detail="Available actions in this frontend-only handoff." /><div className="principle-list"><div><Check size={15} /><span>Review the relevant module before acting on any sample signal.</span></div><div><Check size={15} /><span>File selection and AI-style copy remain local and are not sent anywhere.</span></div><div><Check size={15} /><span>Use the provided README for local setup and build instructions.</span></div></div></section></div></>
}

function DownloadIcon() { return <ArrowDownRight size={15} /> }
