# BillWise — frontend procurement intelligence workspace

BillWise is a frontend-only procurement and financial intelligence command centre for small businesses. The delivered Stage 1 foundation and Stage 2 workspaces use a shared shell, consistent demonstration data and the approved Deep + Refined visual identity.

## Architecture

The dashboard is the landing route. The application shell groups navigation into Overview, Procurement Hub, Invoice Intelligence, Financial Intelligence, Business Insights and Settings. Route state is driven from `window.location.pathname`, while in-app navigation updates browser history with `pushState`; `public/manus-routes.json` declares the complete 21-route primary surface. Duplicate quote-management and invoice-intake sidebar destinations are intentionally consolidated into their primary workspaces.

The visual system is anchored to Midnight Blue `#101D32`, Ivory `#F2EFE7`, Slate `#424B5A`, Dusty Blue `#8298AC` and Espresso `#261B18`. Manrope provides the primary typeface and DM Mono is used for compact data labels. Shared navigation, demonstration records and formatting helpers live in `src/data.ts` and `src/moduleData.ts`; reusable UI primitives and chart components live in `src/components.tsx`; the shell and dashboard live in `src/App.tsx`; Stage 2 workspaces live in `src/ModuleViews.tsx`; styling is consolidated in `src/index.css`.

## Included functionality

### Stage 1 shell and dashboard

- Responsive shell with sidebar, header, neutral workspace greeting, business profile, search, notifications and grouped navigation collapse.
- Dashboard cards for procurement expenditure, potential savings, verified savings and pending invoices.
- A focused expenditure chart, pending activity list and a small set of leakage review signals using restrained brand colours.
- Date-range and expenditure-period controls, clickable chart points, supplier selection, activity search, profile/notification popovers and meaningful quick-action modals.
- File selection shows the selected filename only; it does not imply extraction or server-side processing.

### Stage 2 procurement workflow

- Supplier quotations with search, file selection, normalized comparison and validated quote-entry feedback; duplicate Quote Management navigation has been removed.
- Supplier comparison with cost components, recommendation context and selection behaviour.
- Purchase decisions with editable decision details, validation and saved demo feedback.
- Purchase history and the connected purchase-order-to-invoice demonstration records.

### Stage 2 invoice intelligence

- Invoice Management consolidates upload intake with filename preview and validated manual invoice entry as clear in-page tabs.
- Invoice / PO verification with matched, pending-review and mismatch states; PO-versus-invoice comparison; evidence and corrective-action tabs; and verification history.
- Discrepancies are explicitly described as signals requiring review. The interface never labels an unverified discrepancy as confirmed fraud.

### Stage 2 financial intelligence

- Financial Leak Detector with search, severity filtering and investigation feedback.
- Supplier Price Memory with supplier/item filters, historical price records and trend visualisation.
- Invoice Time Machine with selectable invoice pairs and timeline comparison.
- What-if Financial Simulator with live quantity, price, shipping, discount and tax calculations, additional-expenditure/savings deltas, scenario save and reset behaviour.
- AI Negotiation Copilot with supplier/item selection, editable target price, regenerated demo analysis, evidence cards, talking points, editable draft and copy feedback. Outputs are clearly labelled simulated and no supplier message is sent.

### Business insights and settings

- Financial Reports, Procurement Analytics, Savings History and Supplier Insights views with distinct purpose-specific sample metrics and actions.
- Business Profile, Preferences, Account Settings and Help & Support views with distinct editable/demo feedback where appropriate.
- All values, potential savings, verified savings and AI-style outputs are marked as demonstration, calculated or simulated where relevant.

## Validation

`npm run build` passes successfully. Representative browser click-through checks covered direct route loading, sidebar navigation, responsive layouts, supplier comparison, simulator quantity recalculation (5 to 8 changed the sample total from ₹48,616 to ₹77,644), copilot regeneration/copy feedback, mismatched invoice selection, Evidence & action content and corrective-action confirmation. Source scanning confirmed that personal-name placeholders were removed; greetings and profile copy are neutral. The simplified preview pass verified the centered logo, 21-route manifest, all primary route responses, preserved invoice intake tabs, distinct insights/settings pages, independent scroll regions and quotation file selection. Browser console inspection is not asserted by this README unless a specific browser run records it.

The final frontend audit also corrected the dashboard heading to `Your business at a glance.` with the required supporting copy, simplified the overview, removed duplicate sidebar destinations, consolidated invoice upload/manual entry under Invoice Management, made Business Insights and Settings pages purpose-specific, reconciled invoice totals against quantity/price/shipping/discount/tax inputs, added explicit PO-expected values to verification evidence, expanded quotation and manual-entry fields, added quantity/repeated-price leakage signals, scoped price-memory filters safely, and made settings fields locally editable with save feedback. No backend processing or live integrations are implied.

## Run locally

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
```

## Scope and limitations

This is intentionally a frontend-only demonstration. No backend, database, production authentication, external AI API, API key, banking integration, server-side document processing, external supplier messaging or backend deployment is included. Frontend state is local React state and resets on reload. Upload controls do not extract document contents, and simulated AI outputs do not represent live recommendations.
