export type ApiQuoteItem = { item_name: string; quantity: number; unit_price: number; line_total: number }
export type ApiQuote = {
  id: number
  purchase_request_id: number
  created_at: string
  supplier_id: number
  supplier_name: string
  items: ApiQuoteItem[]
  items_subtotal: number
  shipping_cost: number
  tax_amount: number
  discount_amount: number
  normalized_total: number
  status: string
  is_best_value?: boolean
  difference_from_best?: number
}
export type PurchaseRequest = { id: number; title: string; description?: string | null; status: string; created_at: string }
export type ApiDecision = {
  id: number
  purchase_request_id: number
  selected_quote_id: number
  supplier_name: string
  selected_total: number
  evidenced_savings: number
  rationale?: string | null
  created_at: string
}
export type ApiInvoice = {
  id: number
  invoice_number: string
  supplier_id: number
  supplier_name: string
  invoice_total: number
  status: string
  created_at: string
}
export type ApiFinding = {
  id: number
  invoice_id: number
  invoice_number: string
  supplier_name: string
  finding_type: string
  severity: string
  description: string
  financial_impact: number
  status: string
  created_at: string
}

export type ApiInvoiceTimeline = {
  invoice: { id: number; invoice_number: string; invoice_total: number; status: string; created_at: string; supplier_name: string; purchase_request_id: number; purchase_title: string }
  finding_count: number
  findings: Array<{ id: number; finding_type: string; severity: string; description: string; financial_impact: number; status: string; created_at: string }>
}
export type DashboardSummary = {
  total_quotes: number
  suppliers_tracked: number
  purchase_decisions: number
  quote_savings: number
  total_invoices: number
  pending_invoices: number
  open_findings: number
  money_at_risk: number
}

export type BusinessAnalytics = {
  summary: {
    total_quotes: number
    suppliers_tracked: number
    purchase_decisions: number
    selected_spend: number
    quote_comparison_savings: number
    total_invoices: number
    pending_invoices: number
    open_findings: number
    money_at_risk: number
  }
  monthly_spend: Array<{ month: string; purchase_count: number; selected_spend: number; quote_comparison_savings: number }>
  suppliers: Array<{ supplier_id: number; supplier_name: string; quote_count: number; decision_count: number; selected_spend: number; invoice_count: number; open_findings: number; latest_quote_at: string | null }>
  savings_history: Array<{ id: number; purchase_request_id: number; purchase_title: string; supplier_name: string; selected_total: number; quote_comparison_savings: number; created_at: string }>
}

export type DocumentSuggestedFields = {
  document_type: 'invoice' | 'quote'
  invoice_number: string | null
  supplier_name: string | null
  total_amount: number | null
  subtotal: number | null
  tax_amount: number | null
  shipping_cost: number | null
  discount_amount: number | null
  items: Array<{ item_name: string; quantity: number; unit_price: number }>
}
export type DocumentExtraction = {
  filename: string
  document_type: 'invoice' | 'quote'
  source_text: string
  suggested_fields: DocumentSuggestedFields
  warnings: string[]
  requires_human_review: boolean
  stored: boolean
}

const API_BASE = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '')).replace(/\/$/, '')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  const headers = new Headers(init?.headers)
  if (!(init?.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const accessToken = window.localStorage.getItem('billwise.accessToken')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers })
  } catch {
    throw new Error('Cannot reach BillWise API. Start the backend at http://127.0.0.1:8000 and try again.')
  }
  if (!response.ok) {
    let message = `API request failed (${response.status})`
    try {
      const body = await response.json()
      message = typeof body.detail === 'string' ? body.detail : message
    } catch { /* Keep the HTTP status message. */ }
    throw new Error(message)
  }
  return response.json() as Promise<T>
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
})

export const billwiseApi = {
  accessStatus: () => request<{ required: boolean }>('/api/access/status'),
  checkAccess: () => request<{ authorized: boolean }>('/api/access/check'),
  health: () => request<{ status: string; service: string }>('/api/health'),
  dashboard: () => request<DashboardSummary>('/api/dashboard/summary'),
  analytics: () => request<BusinessAnalytics>('/api/analytics/summary'),
  activity: () => request<Array<{ event_type: string; description: string; event_date: string; record_id: number }>>('/api/dashboard/recent-activity'),
  quotes: () => request<ApiQuote[]>('/api/quotes'),
  purchaseRequests: () => request<PurchaseRequest[]>('/api/quotes/purchase-requests'),
  comparison: (requestId: number) => request<{ purchase_request: PurchaseRequest; quote_count: number; lowest_normalized_total: number; quotes: ApiQuote[] }>(`/api/quotes/purchase-requests/${requestId}/comparison`),
  createQuote: (body: unknown) => request<ApiQuote>('/api/quotes', json('POST', body)),
  decisions: () => request<ApiDecision[]>('/api/decisions'),
  createDecision: (body: unknown) => request<ApiDecision>('/api/decisions', json('POST', body)),
  invoices: () => request<ApiInvoice[]>('/api/invoices'),
  verifyInvoice: (body: unknown) => request<Record<string, unknown>>('/api/invoices/verify', json('POST', body)),
  findings: () => request<ApiFinding[]>('/api/leaks/findings'),
  leakSummary: () => request<{ open_findings: number; money_at_risk: number; resolved_findings: number; resolved_impact: number }>('/api/leaks/summary'),
  resolveFinding: (id: number) => request<{ id: number; status: string }>(`/api/leaks/findings/${id}/resolve`, { method: 'PATCH' }),
  priceItems: () => request<Array<{ item_name: string }>>('/api/price-memory/items'),
  priceHistory: (item: string) => request<{ item_name: string; price_count: number; history: Array<Record<string, unknown>>; lowest_historical_unit_price: number | null }>(`/api/price-memory/history?item_name=${encodeURIComponent(item)}`),
  priceComparison: (item: string) => request<{ item_name: string; supplier_count: number; best_current_price: number | null; suppliers: Array<Record<string, unknown>> }>(`/api/price-memory/comparison?item_name=${encodeURIComponent(item)}`),
  purchaseTimeline: (id: number) => request<{ purchase_request: Record<string, unknown>; event_count: number; events: Array<Record<string, unknown>> }>(`/api/timeline/purchase-requests/${id}`),
  invoiceTimeline: (id: number) => request<ApiInvoiceTimeline>(`/api/timeline/invoices/${id}`),
  runSimulation: (body: unknown) => request<Record<string, unknown>>('/api/simulator/run', json('POST', body)),
  simulations: () => request<Array<Record<string, unknown>>>('/api/simulator'),
  negotiationDrafts: () => request<Array<Record<string, unknown>>>('/api/negotiation/drafts'),
  createNegotiationDraft: (body: unknown) => request<Record<string, unknown>>('/api/negotiation/draft', json('POST', body)),
  extractDocument: (file: File, documentType: 'invoice' | 'quote') => {
    const body = new FormData()
    body.append('file', file)
    body.append('document_type', documentType)
    return request<DocumentExtraction>('/api/documents/extract', { method: 'POST', body })
  },
}
