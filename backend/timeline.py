from fastapi import APIRouter, HTTPException

from database import get_connection

router = APIRouter(prefix="/api/timeline", tags=["Invoice Time Machine"])


@router.get("/purchase-requests/{purchase_request_id}")
def purchase_timeline(purchase_request_id: int):
    with get_connection() as connection:
        request_row = connection.execute(
            """
            SELECT id, title, description, created_at
            FROM purchase_requests
            WHERE id = ?
            """,
            (purchase_request_id,),
        ).fetchone()

        if request_row is None:
            raise HTTPException(status_code=404, detail="Purchase request not found.")

        events = connection.execute(
            """
            SELECT
                'Quote received' AS event_type,
                s.name || ' quote received for ' || printf('%.2f', q.normalized_total) AS description,
                q.created_at AS event_date,
                q.id AS record_id
            FROM quotes q
            JOIN suppliers s ON s.id = q.supplier_id
            WHERE q.purchase_request_id = ?

            UNION ALL

            SELECT
                'Purchase decision' AS event_type,
                'Selected ' || s.name || ' for ' || printf('%.2f', q.normalized_total) AS description,
                d.created_at AS event_date,
                d.id AS record_id
            FROM purchase_decisions d
            JOIN quotes q ON q.id = d.selected_quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            WHERE d.purchase_request_id = ?

            UNION ALL

            SELECT
                'Invoice received' AS event_type,
                i.invoice_number || ' from ' || s.name || ' for ' || printf('%.2f', i.invoice_total) AS description,
                i.created_at AS event_date,
                i.id AS record_id
            FROM invoices i
            JOIN purchase_decisions d ON d.id = i.purchase_decision_id
            JOIN suppliers s ON s.id = i.supplier_id
            WHERE d.purchase_request_id = ?

            UNION ALL

            SELECT
                'Verification finding' AS event_type,
                f.finding_type || ': ' || f.description AS description,
                f.created_at AS event_date,
                f.id AS record_id
            FROM verification_findings f
            JOIN invoices i ON i.id = f.invoice_id
            JOIN purchase_decisions d ON d.id = i.purchase_decision_id
            WHERE d.purchase_request_id = ?

            ORDER BY event_date ASC
            """,
            (
                purchase_request_id,
                purchase_request_id,
                purchase_request_id,
                purchase_request_id,
            ),
        ).fetchall()

        return {
            "purchase_request": dict(request_row),
            "event_count": len(events),
            "events": [dict(event) for event in events],
        }


@router.get("/invoices/{invoice_id}")
def invoice_timeline(invoice_id: int):
    with get_connection() as connection:
        invoice = connection.execute(
            """
            SELECT
                i.id,
                i.invoice_number,
                i.invoice_total,
                i.status,
                i.created_at,
                s.name AS supplier_name,
                d.purchase_request_id,
                pr.title AS purchase_title
            FROM invoices i
            JOIN suppliers s ON s.id = i.supplier_id
            JOIN purchase_decisions d ON d.id = i.purchase_decision_id
            JOIN purchase_requests pr ON pr.id = d.purchase_request_id
            WHERE i.id = ?
            """,
            (invoice_id,),
        ).fetchone()

        if invoice is None:
            raise HTTPException(status_code=404, detail="Invoice not found.")

        findings = connection.execute(
            """
            SELECT
                id,
                finding_type,
                severity,
                description,
                financial_impact,
                status,
                created_at
            FROM verification_findings
            WHERE invoice_id = ?
            ORDER BY created_at ASC, id ASC
            """,
            (invoice_id,),
        ).fetchall()

        return {
            "invoice": dict(invoice),
            "finding_count": len(findings),
            "findings": [dict(finding) for finding in findings],
        }
