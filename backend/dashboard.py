from fastapi import APIRouter

from database import get_connection

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def dashboard_summary():
    with get_connection() as connection:
        quote_stats = connection.execute(
            """
            SELECT
                COUNT(*) AS total_quotes,
                COUNT(DISTINCT supplier_id) AS suppliers_tracked
            FROM quotes
            """
        ).fetchone()

        decision_stats = connection.execute(
            """
            SELECT
                COUNT(*) AS purchase_decisions,
                COALESCE(SUM(evidenced_savings), 0) AS quote_savings
            FROM purchase_decisions
            """
        ).fetchone()

        invoice_stats = connection.execute(
            """
            SELECT
                COUNT(*) AS total_invoices,
                SUM(CASE WHEN status = 'Pending Review' THEN 1 ELSE 0 END) AS pending_invoices
            FROM invoices
            """
        ).fetchone()

        leak_stats = connection.execute(
            """
            SELECT
                COUNT(*) AS open_findings,
                COALESCE(SUM(
                    CASE WHEN financial_impact > 0 THEN financial_impact ELSE 0 END
                ), 0) AS money_at_risk
            FROM verification_findings
            WHERE status = 'Open'
            """
        ).fetchone()

        return {
            "total_quotes": quote_stats["total_quotes"],
            "suppliers_tracked": quote_stats["suppliers_tracked"],
            "purchase_decisions": decision_stats["purchase_decisions"],
            "quote_savings": round(float(decision_stats["quote_savings"]), 2),
            "total_invoices": invoice_stats["total_invoices"] or 0,
            "pending_invoices": invoice_stats["pending_invoices"] or 0,
            "open_findings": leak_stats["open_findings"],
            "money_at_risk": round(float(leak_stats["money_at_risk"]), 2),
        }


@router.get("/recent-activity")
def recent_activity(limit: int = 10):
    limit = max(1, min(limit, 50))

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT event_type, description, event_date, record_id
            FROM (
                SELECT
                    'Quote received' AS event_type,
                    s.name || ' quote for ' || pr.title AS description,
                    q.created_at AS event_date,
                    q.id AS record_id
                FROM quotes q
                JOIN suppliers s ON s.id = q.supplier_id
                JOIN purchase_requests pr ON pr.id = q.purchase_request_id

                UNION ALL

                SELECT
                    'Purchase decision' AS event_type,
                    'Decision recorded for ' || pr.title AS description,
                    d.created_at AS event_date,
                    d.id AS record_id
                FROM purchase_decisions d
                JOIN purchase_requests pr ON pr.id = d.purchase_request_id

                UNION ALL

                SELECT
                    'Invoice received' AS event_type,
                    i.invoice_number || ' from ' || s.name AS description,
                    i.created_at AS event_date,
                    i.id AS record_id
                FROM invoices i
                JOIN suppliers s ON s.id = i.supplier_id
            )
            ORDER BY event_date DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

        return [dict(row) for row in rows]
