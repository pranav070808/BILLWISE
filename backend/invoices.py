from fastapi import APIRouter, HTTPException, status

from database import get_connection
from schemas import InvoiceCreate

router = APIRouter(prefix="/api/invoices", tags=["Invoice / PO Verification"])


def normalized_total(items, shipping, tax, discount):
    subtotal = sum(item["quantity"] * item["unit_price"] for item in items)
    return round(subtotal + shipping + tax - discount, 2)


@router.post("/verify", status_code=status.HTTP_201_CREATED)
def create_and_verify_invoice(payload: InvoiceCreate):
    with get_connection() as connection:
        decision = connection.execute(
            """
            SELECT
                d.id AS decision_id,
                d.purchase_request_id,
                d.selected_quote_id,
                q.shipping_cost AS expected_shipping,
                q.tax_amount AS expected_tax,
                q.discount_amount AS expected_discount,
                q.normalized_total AS expected_total,
                s.id AS supplier_id,
                s.name AS supplier_name
            FROM purchase_decisions d
            JOIN quotes q ON q.id = d.selected_quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            WHERE d.id = ?
            """,
            (payload.purchase_decision_id,),
        ).fetchone()

        if decision is None:
            raise HTTPException(status_code=404, detail="Purchase decision not found.")

        duplicate_invoice = connection.execute(
            "SELECT id FROM invoices WHERE lower(invoice_number) = lower(?)",
            (payload.invoice_number.strip(),),
        ).fetchone()
        if duplicate_invoice is not None:
            raise HTTPException(
                status_code=409,
                detail="An invoice with this invoice number already exists.",
            )

        expected_items = connection.execute(
            """
            SELECT item_name, quantity, unit_price
            FROM quote_items
            WHERE quote_id = ?
            ORDER BY id
            """,
            (decision["selected_quote_id"],),
        ).fetchall()

        expected_total = round(float(decision["expected_total"]), 2)
        billed_total = normalized_total(
            [item.model_dump() for item in payload.items],
            payload.shipping_cost,
            payload.tax_amount,
            payload.discount_amount,
        )

        findings = []
        expected_by_name = {}
        for row in expected_items:
            key = row["item_name"].strip().casefold()
            aggregate = expected_by_name.setdefault(
                key,
                {"item_name": row["item_name"], "quantity": 0.0, "amount": 0.0},
            )
            aggregate["quantity"] += float(row["quantity"])
            aggregate["amount"] += float(row["quantity"]) * float(row["unit_price"])

        billed_by_name = {}
        for item in payload.items:
            key = item.item_name.strip().casefold()
            aggregate = billed_by_name.setdefault(
                key,
                {"item_name": item.item_name, "quantity": 0.0, "amount": 0.0},
            )
            aggregate["quantity"] += float(item.quantity)
            aggregate["amount"] += float(item.quantity) * float(item.unit_price)

        for key, expected in expected_by_name.items():
            billed = billed_by_name.get(key)
            expected_quantity = float(expected["quantity"])
            expected_amount = round(float(expected["amount"]), 2)
            expected_unit_price = expected_amount / expected_quantity
            if billed is None:
                findings.append({
                    "finding_type": "Missing item",
                    "severity": "High",
                    "description": f"{expected['item_name']} was on the approved quote but is absent from the invoice.",
                    "financial_impact": round(expected_amount, 2),
                })
                continue

            billed_quantity = float(billed["quantity"])
            billed_amount = round(float(billed["amount"]), 2)
            billed_unit_price = billed_amount / billed_quantity
            quantity_delta = round(billed_quantity - expected_quantity, 4)
            if quantity_delta != 0:
                impact = round(quantity_delta * expected_unit_price, 2)
                findings.append({
                    "finding_type": "Quantity mismatch",
                    "severity": "High" if impact > 0 else "Medium",
                    "description": f"{expected['item_name']}: approved quantity {expected_quantity:g}, invoiced quantity {billed_quantity:g} across all invoice lines.",
                    "financial_impact": impact,
                })

            price_delta = round(billed_unit_price - expected_unit_price, 2)
            if price_delta != 0:
                impact = round(price_delta * billed_quantity, 2)
                findings.append({
                    "finding_type": "Unit price mismatch",
                    "severity": "High" if impact > 0 else "Low",
                    "description": f"{expected['item_name']}: approved weighted unit price {expected_unit_price:.2f}, invoiced weighted unit price {billed_unit_price:.2f} across all invoice lines.",
                    "financial_impact": impact,
                })

        for key, billed in billed_by_name.items():
            if key not in expected_by_name:
                impact = round(float(billed["amount"]), 2)
                findings.append({
                    "finding_type": "Unexpected item",
                    "severity": "High",
                    "description": f"{billed['item_name']} appears on the invoice but not on the approved quote.",
                    "financial_impact": impact,
                })

        total_delta = round(billed_total - expected_total, 2)
        if total_delta != 0:
            findings.append({
                "finding_type": "Invoice total mismatch",
                "severity": "High" if total_delta > 0 else "Low",
                "description": f"Invoice total differs from approved quote by {total_delta:.2f}.",
                "financial_impact": total_delta,
            })

        status_text = "Matched" if not findings else "Pending Review"

        invoice_id = connection.execute(
            """
            INSERT INTO invoices (
                purchase_decision_id, invoice_number, supplier_id, invoice_total, status
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                payload.purchase_decision_id,
                payload.invoice_number.strip(),
                decision["supplier_id"],
                billed_total,
                status_text,
            ),
        ).lastrowid

        connection.executemany(
            """
            INSERT INTO invoice_items (invoice_id, item_name, quantity, unit_price)
            VALUES (?, ?, ?, ?)
            """,
            [
                (invoice_id, item.item_name.strip(), item.quantity, item.unit_price)
                for item in payload.items
            ],
        )

        connection.executemany(
            """
            INSERT INTO verification_findings (
                invoice_id, finding_type, severity, description, financial_impact
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            [
                (
                    invoice_id,
                    finding["finding_type"],
                    finding["severity"],
                    finding["description"],
                    finding["financial_impact"],
                )
                for finding in findings
            ],
        )

        return {
            "invoice_id": invoice_id,
            "invoice_number": payload.invoice_number,
            "supplier_name": decision["supplier_name"],
            "status": status_text,
            "expected_total": expected_total,
            "billed_total": billed_total,
            "total_difference": total_delta,
            "findings": findings,
        }


@router.get("")
def list_invoices():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                i.id,
                i.invoice_number,
                i.supplier_id,
                s.name AS supplier_name,
                i.invoice_total,
                i.status,
                i.created_at
            FROM invoices i
            JOIN suppliers s ON s.id = i.supplier_id
            ORDER BY i.id DESC
            """
        ).fetchall()
        return [dict(row) for row in rows]

