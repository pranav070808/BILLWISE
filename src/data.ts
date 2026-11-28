import type { LucideIcon } from 'lucide-react'
import {
  BarChart3,
  BellRing,
  BookOpen,
  Bot,
  BriefcaseBusiness,
  Calculator,
  CircleDollarSign,
  ClipboardCheck,
  FileClock,
  FileSearch,
  FileText,
  Gauge,
  HandCoins,
  HelpCircle,
  History,
  LayoutDashboard,
  LineChart,
  ListChecks,
  PackageSearch,
  Receipt,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Store,
  Target,
  PenLine,
  UploadCloud,
  UsersRound,
  WalletCards,
} from 'lucide-react'

export type NavItem = {
  label: string
  href: string
  icon: LucideIcon
  description: string
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', href: '/', icon: LayoutDashboard, description: 'Your command centre' }],
  },
  {
    label: 'Procurement Hub',
    items: [
      { label: 'Supplier Quotations', href: '/procurement/quotations', icon: Receipt, description: 'Capture and manage quotes' },
      { label: 'Quote Management', href: '/procurement/quote-management', icon: FileText, description: 'Maintain quote records' },
      { label: 'Supplier Comparison', href: '/procurement/comparison', icon: UsersRound, description: 'Normalize total cost' },
      { label: 'Purchase Decisions', href: '/procurement/decisions', icon: ListChecks, description: 'Record buying rationale' },
      { label: 'Purchase History', href: '/procurement/history', icon: History, description: 'Explore buying patterns' },
    ],
  },
  {
    label: 'Invoice Intelligence',
    items: [
      { label: 'Invoice Management', href: '/invoices/management', icon: FileText, description: 'Track invoice records' },
      { label: 'Invoice Upload', href: '/invoices/upload', icon: UploadCloud, description: 'Stage a document locally' },
      { label: 'Manual Invoice Entry', href: '/invoices/manual-entry', icon: PenLine, description: 'Capture invoice details' },
      { label: 'Invoice / PO Verification', href: '/invoices/verification', icon: ClipboardCheck, description: 'Check against agreements' },
      { label: 'Verification History', href: '/invoices/history', icon: FileClock, description: 'Review past checks' },
    ],
  },
  {
    label: 'Financial Intelligence',
    items: [
      { label: 'Financial Leak Detector', href: '/financial/leaks', icon: ShieldAlert, description: 'Surface possible leakage' },
      { label: 'Supplier Price Memory', href: '/financial/price-memory', icon: BookOpen, description: 'Remember every price' },
      { label: 'Invoice Time Machine', href: '/financial/time-machine', icon: FileSearch, description: 'Compare over time' },
      { label: 'What-if Simulator', href: '/financial/simulator', icon: Calculator, description: 'Model better decisions' },
      { label: 'AI Negotiation Copilot', href: '/financial/copilot', icon: Bot, description: 'Prepare for negotiation' },
    ],
  },
  {
    label: 'Business Insights',
    items: [
      { label: 'Financial Reports', href: '/insights/reports', icon: BarChart3, description: 'Build business reports' },
      { label: 'Procurement Analytics', href: '/insights/analytics', icon: LineChart, description: 'Find useful patterns' },
      { label: 'Savings History', href: '/insights/savings', icon: HandCoins, description: 'Track captured value' },
      { label: 'Supplier Insights', href: '/insights/suppliers', icon: Store, description: 'Understand partners' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Business Profile', href: '/settings/business', icon: BriefcaseBusiness, description: 'Workspace identity' },
      { label: 'Preferences', href: '/settings/preferences', icon: SlidersHorizontal, description: 'Tune your experience' },
      { label: 'Account Settings', href: '/settings/account', icon: Settings2, description: 'Manage access' },
      { label: 'Help and Support', href: '/settings/help', icon: HelpCircle, description: 'Get oriented' },
    ],
  },
]

export const monthlySpend = {
  sixMonths: [
    { label: 'Jun', value: 184000 },
    { label: 'Jul', value: 226000 },
    { label: 'Aug', value: 208000 },
    { label: 'Sep', value: 278000 },
    { label: 'Oct', value: 246000 },
    { label: 'Nov', value: 314000 },
  ],
  ytd: [
    { label: 'Jan', value: 172000 },
    { label: 'Feb', value: 198000 },
    { label: 'Mar', value: 214000 },
    { label: 'Apr', value: 242000 },
    { label: 'May', value: 196000 },
    { label: 'Jun', value: 184000 },
    { label: 'Jul', value: 226000 },
    { label: 'Aug', value: 208000 },
    { label: 'Sep', value: 278000 },
    { label: 'Oct', value: 246000 },
    { label: 'Nov', value: 314000 },
  ],
}

export const supplierSpend = [
  { name: 'Vertex Office', amount: 124800, share: 31, tone: 'navy' },
  { name: 'Northstar Tech', amount: 92400, share: 23, tone: 'blue' },
  { name: 'Morrow Logistics', amount: 71600, share: 18, tone: 'slate' },
  { name: 'Asteria Supplies', amount: 55800, share: 14, tone: 'sand' },
  { name: 'Other suppliers', amount: 55600, share: 14, tone: 'espresso' },
]

export const savingsTrend = [
  { label: 'Jun', potential: 32000, verified: 18000 },
  { label: 'Jul', potential: 46000, verified: 24000 },
  { label: 'Aug', potential: 39000, verified: 31000 },
  { label: 'Sep', potential: 64000, verified: 42000 },
  { label: 'Oct', potential: 52000, verified: 38000 },
  { label: 'Nov', potential: 78000, verified: 56000 },
]

export const activityItems = [
  { type: 'verification', title: 'Invoice INV-2048 verified', detail: 'Vertex Office · 2 minutes ago', status: 'Verified', tone: 'success' },
  { type: 'alert', title: 'Potential price increase detected', detail: 'Northstar Tech · 41 minutes ago', status: 'Review', tone: 'warning' },
  { type: 'quote', title: 'New quotation added', detail: 'Asteria Supplies · Today, 09:32', status: 'New', tone: 'info' },
  { type: 'purchase', title: 'Purchase decision recorded', detail: 'Ergonomic chairs · Yesterday', status: 'Saved', tone: 'neutral' },
  { type: 'invoice', title: 'Invoice uploaded for review', detail: 'Morrow Logistics · Yesterday', status: 'Pending', tone: 'warning' },
]

export const leakageFindings = [
  { label: 'Price variance', count: 7, amount: 43800, tone: 'warning' },
  { label: 'Duplicate signals', count: 2, amount: 12400, tone: 'critical' },
  { label: 'Shipping and discounts', count: 4, amount: 2060, tone: 'info' },
]

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)

export const formatCompactCurrency = (value: number) => {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`
  return formatCurrency(value)
}

export const getAllNavItems = () => navGroups.flatMap((group) => group.items)

export const iconForActivity = (type: string) => {
  const icons: Record<string, LucideIcon> = {
    verification: ClipboardCheck,
    alert: ShieldAlert,
    quote: Receipt,
    purchase: PackageSearch,
    invoice: FileText,
  }
  return icons[type] ?? BellRing
}

export const heroMetricIcon = {
  spend: WalletCards,
  potential: Target,
  verified: CircleDollarSign,
  pending: FileText,
  leaks: ShieldAlert,
  gauge: Gauge,
  sparkles: Sparkles,
}
