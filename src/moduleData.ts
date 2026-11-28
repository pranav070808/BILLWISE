import { formatCurrency } from './data'

export type QuoteRecord = {
  id: string
  supplier: string
  request: string
  item: string
  quantity: number
  unitPrice: number
  shipping: number
  taxRate: number
  discount: number
  currency: string
  date: string
  delivery: string
  payment: string
  validity: string
}

export type InvoiceRecord = {
  id: string
  supplier: string
  po: string
  date: string
  due: string
  total: number
  status: 'Matched' | 'Pending Review' | 'Mismatch'
  item: string
  quantity: number
  unitPrice: number
  shipping: number
  discount: number
  taxRate: number
  orderedQuantity: number
  agreedUnitPrice: number
  expectedShipping: number
  expectedDiscount: number
  expectedTaxRate: number
}

export const quoteRecords: QuoteRecord[] = [
  { id: 'QT-2048', supplier: 'Vertex Office', request: 'Workspace refresh', item: 'Ergonomic chairs', quantity: 5, unitPrice: 8200, shipping: 500, taxRate: 18, discount: 300, currency: 'INR', date: '24 Nov 2026', delivery: '5–7 days', payment: 'Net 30', validity: '14 days' },
  { id: 'QT-2049', supplier: 'Northstar Tech', request: 'Workspace refresh', item: 'Ergonomic chairs', quantity: 5, unitPrice: 8600, shipping: 700, taxRate: 18, discount: 0, currency: 'INR', date: '24 Nov 2026', delivery: '3–5 days', payment: 'Net 15', validity: '10 days' },
  { id: 'QT-2042', supplier: 'Asteria Supplies', request: 'Warehouse supplies', item: 'Packing tape cartons', quantity: 24, unitPrice: 430, shipping: 260, taxRate: 12, discount: 180, currency: 'INR', date: '18 Nov 2026', delivery: '2–3 days', payment: 'Prepaid', validity: '7 days' },
]

let quoteSequence = Math.max(...quoteRecords.map((quote) => Number(quote.id.replace(/\D/g, '')) || 0), 2049)
export const createQuoteId = (existingIds: string[]) => {
  let candidate = ''
  do {
    quoteSequence += 1
    candidate = `QT-${quoteSequence}`
  } while (existingIds.includes(candidate))
  return candidate
}

export const invoiceRecords: InvoiceRecord[] = [
  { id: 'INV-2048', supplier: 'Vertex Office', po: 'PO-1092', date: '28 Nov 2026', due: '28 Dec 2026', total: 48616, status: 'Matched', item: 'Ergonomic chairs', quantity: 5, unitPrice: 8200, shipping: 500, discount: 300, taxRate: 18, orderedQuantity: 5, agreedUnitPrice: 8200, expectedShipping: 500, expectedDiscount: 300, expectedTaxRate: 18 },
  { id: 'INV-2046', supplier: 'Morrow Logistics', po: 'PO-1088', date: '27 Nov 2026', due: '27 Dec 2026', total: 71530, status: 'Pending Review', item: 'Inbound freight service', quantity: 1, unitPrice: 58200, shipping: 4000, discount: 0, taxRate: 15, orderedQuantity: 1, agreedUnitPrice: 58200, expectedShipping: 4000, expectedDiscount: 0, expectedTaxRate: 15 },
  { id: 'INV-2041', supplier: 'Northstar Tech', po: 'PO-1079', date: '22 Nov 2026', due: '22 Dec 2026', total: 100300, status: 'Mismatch', item: 'Network switches', quantity: 8, unitPrice: 10400, shipping: 1800, discount: 0, taxRate: 18, orderedQuantity: 6, agreedUnitPrice: 8100, expectedShipping: 1800, expectedDiscount: 0, expectedTaxRate: 18 },
  { id: 'INV-2037', supplier: 'Asteria Supplies', po: 'PO-1072', date: '18 Nov 2026', due: '18 Dec 2026', total: 11648, status: 'Mismatch', item: 'Packing tape cartons', quantity: 24, unitPrice: 430, shipping: 260, discount: 180, taxRate: 12, orderedQuantity: 24, agreedUnitPrice: 430, expectedShipping: 0, expectedDiscount: 180, expectedTaxRate: 12 },
]

export const leakRecords = [
  { id: 'LEAK-013', title: 'Unexpected unit price increase', supplier: 'Northstar Tech', invoice: 'INV-2041', date: '22 Nov 2026', severity: 'High', impact: 18400, category: 'Price variance', evidence: '8 network switches billed at ₹10,400 each; the PO rate is ₹8,100 each.', action: 'Review invoice INV-2041 and request a corrected rate before approval.' },
  { id: 'LEAK-012', title: 'Possible duplicate invoice signal', supplier: 'Morrow Logistics', invoice: 'INV-2046', date: '27 Nov 2026', severity: 'Critical', impact: 12400, category: 'Duplicate signal', evidence: 'Supplier, amount and service window overlap with INV-2039 by 86%.', action: 'Compare supporting delivery records and place payment on hold pending review.' },
  { id: 'LEAK-011', title: 'Shipping charge outside agreement', supplier: 'Asteria Supplies', invoice: 'INV-2037', date: '18 Nov 2026', severity: 'Medium', impact: 260, category: 'Unexpected shipping', evidence: 'Invoice includes ₹260 shipping; the purchase order says delivery included. The itemized impact is ₹260 before tax (₹291 tax-inclusive at 12%), not ₹2,600.', action: 'Ask the supplier to remove or substantiate the shipping line.' },
  { id: 'LEAK-010', title: 'Quantity above purchase order', supplier: 'Northstar Tech', invoice: 'INV-2041', date: '22 Nov 2026', severity: 'High', impact: 16200, category: 'Quantity mismatch', evidence: 'The invoice lists 8 network switches while PO-1079 records 6 ordered units.', action: 'Hold approval and reconcile the receiving record against PO-1079.' },
  { id: 'LEAK-009', title: 'Discount not applied', supplier: 'Vertex Office', invoice: 'INV-2028', date: '11 Nov 2026', severity: 'Low', impact: 1800, category: 'Missing discount', evidence: 'Agreed 2% volume discount is absent from the invoice subtotal.', action: 'Request a credit note for the missing discount.' },
  { id: 'LEAK-008', title: 'Repeated higher-cost purchase', supplier: 'Northstar Tech', invoice: 'INV-2041', date: '22 Nov 2026', severity: 'Medium', impact: 9200, category: 'Repeated price increase', evidence: 'The latest network switch invoice is above the June and August purchase references.', action: 'Use Supplier Price Memory to negotiate against the historical range.' },
]

export const priceMemory = [
  { item: 'Ergonomic chairs', supplier: 'Vertex Office', date: 'Jun 2026', price: 7600, source: 'Purchase' },
  { item: 'Ergonomic chairs', supplier: 'Vertex Office', date: 'Sep 2026', price: 7900, source: 'Quotation' },
  { item: 'Ergonomic chairs', supplier: 'Vertex Office', date: 'Nov 2026', price: 8200, source: 'Invoice' },
  { item: 'Ergonomic chairs', supplier: 'Northstar Tech', date: 'Nov 2026', price: 8600, source: 'Quotation' },
  { item: 'Network switches', supplier: 'Northstar Tech', date: 'Jun 2026', price: 7600, source: 'Purchase' },
  { item: 'Network switches', supplier: 'Northstar Tech', date: 'Aug 2026', price: 8100, source: 'Purchase' },
  { item: 'Network switches', supplier: 'Northstar Tech', date: 'Nov 2026', price: 10400, source: 'Invoice' },
  { item: 'Packing tape cartons', supplier: 'Asteria Supplies', date: 'Nov 2026', price: 430, source: 'Invoice' },
]

export const historicalInvoices = [
  { id: 'INV-2048', supplier: 'Vertex Office', date: '28 Nov 2026', total: 48616, status: 'Matched', change: '+4.2%', item: 'Ergonomic chairs' },
  { id: 'INV-2028', supplier: 'Vertex Office', date: '11 Nov 2026', total: 46410, status: 'Missing discount', change: '+8.1%', item: 'Ergonomic chairs' },
  { id: 'INV-1988', supplier: 'Vertex Office', date: '18 Sep 2026', total: 44120, status: 'Matched', change: '—', item: 'Ergonomic chairs' },
  { id: 'INV-2041', supplier: 'Northstar Tech', date: '22 Nov 2026', total: 100300, status: 'Mismatch', change: '+28.4%', item: 'Network switches' },
  { id: 'INV-1991', supplier: 'Northstar Tech', date: '06 Sep 2026', total: 79020, status: 'Matched', change: '—', item: 'Network switches' },
]

export const quoteTotal = (quote: QuoteRecord, withTax = false) => {
  const beforeTax = quote.quantity * quote.unitPrice + quote.shipping - quote.discount
  return withTax ? beforeTax * (1 + quote.taxRate / 100) : beforeTax
}

export const lineTotal = (quantity: number, unitPrice: number, shipping: number, discount: number, taxRate: number) => {
  const beforeTax = quantity * unitPrice + shipping - discount
  return { beforeTax, tax: beforeTax * taxRate / 100, total: beforeTax * (1 + taxRate / 100) }
}

export const uniqueValues = (values: string[]) => [...new Set(values)]
export const displayAmount = (value: number) => formatCurrency(Math.round(value))
