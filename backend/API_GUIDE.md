\# BillWise API Guide



Base URL during local development: `http://127.0.0.1:8000`



Interactive API documentation: `http://127.0.0.1:8000/docs`



The API returns JSON. Financial calculations are performed by the backend. Negotiation drafts use deterministic price evidence; if OPENAI_API_KEY is configured, an optional provider can help with wording only. Drafts are never sent to suppliers.



\## Supplier Quotes



\### `POST /api/quotes`



Create a supplier quote. A purchase request with the same title is reused.



Example request:



```json

{

&#x20; "purchase\_title": "Ergonomic Office Chairs",

&#x20; "purchase\_description": "Chairs for the office",

&#x20; "supplier\_name": "ComfortWorks",

&#x20; "supplier\_email": "sales@example.com",

&#x20; "supplier\_phone": "9876543210",

&#x20; "items": \[

&#x20;   {

&#x20;     "item\_name": "Ergonomic Chair",

&#x20;     "quantity": 5,

&#x20;     "unit\_price": 8200

&#x20;   }

&#x20; ],

&#x20; "shipping\_cost": 500,

&#x20; "tax\_amount": 0,

&#x20; "discount\_amount": 300

}

```



Normalized total formula: `sum(quantity × unit\_price) + shipping + tax − discount`.



\### `GET /api/quotes`



List saved quotes.



\### `GET /api/quotes/purchase-requests`



List purchase requests. Use an `id` from this response in comparison and timeline routes.



\### `GET /api/quotes/purchase-requests/{purchase\_request\_id}/comparison`



Compare quotes for one request. Each quote includes `is\_best\_value` and `difference\_from\_best`.



\## Purchase Decisions



\### `POST /api/decisions`



Record the selected quote and rationale.



```json

{

&#x20; "purchase\_request\_id": 1,

&#x20; "selected\_quote\_id": 1,

&#x20; "rationale": "Lowest normalized total after reviewing terms."

}

```



\### `GET /api/decisions`



List saved purchase decisions.



\## Invoice / PO Verification



\### `POST /api/invoices/verify`



Create an invoice and compare it with the selected quote for a purchase decision.



```json

{

&#x20; "purchase\_decision\_id": 1,

&#x20; "invoice\_number": "INV-1001",

&#x20; "items": \[

&#x20;   {

&#x20;     "item\_name": "Ergonomic Chair",

&#x20;     "quantity": 5,

&#x20;     "unit\_price": 8400

&#x20;   }

&#x20; ],

&#x20; "shipping\_cost": 500,

&#x20; "tax\_amount": 0,

&#x20; "discount\_amount": 300

}

```



The response includes invoice status, expected and billed totals, total difference, and findings. Duplicate invoice numbers return HTTP `409`.



\### `GET /api/invoices`



List saved invoices.



\## Financial Leak Detector



\- `GET /api/leaks/findings` — list findings; optional query filters: `status`, `severity`.

\- `GET /api/leaks/summary` — return open findings, money at risk, resolved findings, and resolved impact.

\- `PATCH /api/leaks/findings/{finding\_id}/resolve` — mark a finding resolved.



\## Supplier Price Memory



\- `GET /api/price-memory/items` — list item names found in saved quotes.

\- `GET /api/price-memory/history?item\_name=Ergonomic%20Chair` — show historical quotes for an item.

\- `GET /api/price-memory/comparison?item\_name=Ergonomic%20Chair` — compare each supplier's latest saved price for the item.



\## Invoice Time Machine



\- `GET /api/timeline/purchase-requests/{purchase\_request\_id}` — show quote, decision, invoice, and finding events.

\- `GET /api/timeline/invoices/{invoice\_id}` — show an invoice and its findings.



\## What-if Simulator



\### `POST /api/simulator/run`



Calculate and save a scenario. `purchase\_request\_id` is optional; when supplied, the response compares the simulated total with its recorded selected purchase.



```json

{

&#x20; "purchase\_request\_id": 1,

&#x20; "scenario\_name": "Negotiate unit price to 8000",

&#x20; "quantity": 5,

&#x20; "unit\_price": 8000,

&#x20; "shipping\_cost": 500,

&#x20; "tax\_amount": 0,

&#x20; "discount\_amount": 300

}

```



\### `GET /api/simulator`



List saved simulations.



\## Negotiation Copilot



\### `POST /api/negotiation/draft`



Create and save a rule-based draft using saved supplier and competing quote prices. This is not an AI-generated message and does not contact the supplier.



```json

{

&#x20; "supplier\_id": 1,

&#x20; "item\_name": "Ergonomic Chair",

&#x20; "tone": "Professional",

&#x20; "target\_price": 8200

}

```



Allowed tones: `Professional`, `Friendly`, `Firm`.



\### `GET /api/negotiation/drafts`



List saved drafts.



\## Dashboard



\- `GET /api/dashboard/summary` — quote, supplier, decision, invoice, savings, and leak summary metrics.

\- `GET /api/dashboard/recent-activity?limit=10` — latest quote, decision, and invoice activity. Limit is between 1 and 50.



\## Health



\- `GET /api/health` — API health check.

\- `GET /` — service message and docs path.



\## Frontend connection



The local API allows browser requests from `http://localhost:5173` and `http://127.0.0.1:5173` through CORS. Frontend requests should use the base URL `http://127.0.0.1:8000` during local development. Use the `/docs` page to inspect the live request schemas and responses.




## Business Insights

### `GET /api/analytics/summary`

Returns monthly selected-purchase totals, supplier activity and purchase-decision comparison values derived from SQLite records. The `quote_comparison_savings` field is the difference between the highest saved quote and the selected quote; it is a comparison benchmark, not proof of realized or recovered savings. Empty collections are returned when no corresponding records exist.


## Document extraction

### `POST /api/documents/extract`

Send multipart form data with `file` (PDF, PNG or JPG, up to 10 MB) and `document_type` (`invoice` or `quote`). The API extracts text and returns suggested invoice number, supplier, totals and possible line items. These are unverified hints; review the source and enter/confirm all fields before saving a quote or verifying an invoice. Files and extracted text are not stored.

Text PDFs are read directly. Image OCR requires Tesseract installed on the server. Scanned PDFs without selectable text return a manual-entry message.

## Optional AI wording

Set `OPENAI_API_KEY` to enable optional wording assistance for negotiation drafts. Set `OPENAI_MODEL` and `OPENAI_BASE_URL` to configure the provider. Only supplier/item names and saved price evidence needed for the draft are sent to the configured provider. Price calculations stay deterministic, and no supplier message is sent. If the provider is missing or unavailable, the endpoint returns its deterministic fallback draft.
