from fastapi import APIRouter

from database import get_connection

router = APIRouter(prefix="/api/analytics", tags=["Business Insights"])


@router.get("/summary")
def analytics_summary():
    """Return aggregate views derived only from persisted BillWise records."""
    with get_connection() as connection:
        summary = connection.execute(
            """
            SELECT
                (SELECT COUNT(*) FROM quotes) AS total_quotes,
                (SELECT COUNT(DISTINCT supplier_id) FROM quotes) AS suppliers_tracked,
                COUNT(d.id) AS purchase_decisions,
                COALESCE(SUM(q.normalized_total), 0) AS selected_spend,
                COALESCE(SUM(d.evidenced_savings), 0) AS quote_comparison_savings,
                (SELECT COUNT(*) FROM invoices) AS total_invoices,
                (SELECT COUNT(*) FROM invoices WHERE status = 'Pending Review') AS pending_invoices,
                (SELECT COUNT(*) FROM verification_findings WHERE status = 'Open') AS open_findings,
                (SELECT COALESCE(SUM(CASE WHEN financial_impact > 0 THEN financial_impact ELSE 0 END), 0)
                 FROM verification_findings WHERE status = 'Open') AS money_at_risk
            FROM purchase_decisions d
            JOIN quotes q ON q.id = d.selected_quote_id
            """
        ).fetchone()

        monthly = connection.execute(
            """
            SELECT
                strftime('%Y-%m', d.created_at) AS month,
                COUNT(d.id) AS purchase_count,
                ROUND(SUM(q.normalized_total), 2) AS selected_spend,
                ROUND(SUM(d.evidenced_savings), 2) AS quote_comparison_savings
            FROM purchase_decisions d
            JOIN quotes q ON q.id = d.selected_quote_id
            GROUP BY strftime('%Y-%m', d.created_at)
            ORDER BY month
            """
        ).fetchall()

        suppliers = connection.execute(
            """
            WITH quote_stats AS (
                SELECT supplier_id, COUNT(*) AS quote_count, MAX(created_at) AS latest_quote_at
                FROM quotes
                GROUP BY supplier_id
            ),
            decision_stats AS (
                SELECT q.supplier_id, COUNT(d.id) AS decision_count,
                       ROUND(SUM(q.normalized_total), 2) AS selected_spend
                FROM purchase_decisions d
                JOIN quotes q ON q.id = d.selected_quote_id
                GROUP BY q.supplier_id
            ),
            invoice_stats AS (
                SELECT supplier_id, COUNT(*) AS invoice_count
                FROM invoices
                GROUP BY supplier_id
            ),
            finding_stats AS (
                SELECT i.supplier_id, COUNT(f.id) AS open_findings
                FROM invoices i
                LEFT JOIN verification_findings f ON f.invoice_id = i.id AND f.status = 'Open'
                GROUP BY i.supplier_id
            )
            SELECT
                s.id AS supplier_id,
                s.name AS supplier_name,
                COALESCE(q.quote_count, 0) AS quote_count,
                COALESCE(d.decision_count, 0) AS decision_count,
                COALESCE(d.selected_spend, 0) AS selected_spend,
                COALESCE(i.invoice_count, 0) AS invoice_count,
                COALESCE(f.open_findings, 0) AS open_findings,
                q.latest_quote_at
            FROM suppliers s
            LEFT JOIN quote_stats q ON q.supplier_id = s.id
            LEFT JOIN decision_stats d ON d.supplier_id = s.id
            LEFT JOIN invoice_stats i ON i.supplier_id = s.id
            LEFT JOIN finding_stats f ON f.supplier_id = s.id
            WHERE q.supplier_id IS NOT NULL
            ORDER BY selected_spend DESC, s.name COLLATE NOCASE
            """
        ).fetchall()

        savings = connection.execute(
            """
            SELECT
                d.id,
                d.purchase_request_id,
                pr.title AS purchase_title,
                s.name AS supplier_name,
                q.normalized_total AS selected_total,
                d.evidenced_savings AS quote_comparison_savings,
                d.created_at
            FROM purchase_decisions d
            JOIN purchase_requests pr ON pr.id = d.purchase_request_id
            JOIN quotes q ON q.id = d.selected_quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            ORDER BY d.created_at DESC, d.id DESC
            """
        ).fetchall()

        return {
            "summary": {
                "total_quotes": summary["total_quotes"],
                "suppliers_tracked": summary["suppliers_tracked"],
                "purchase_decisions": summary["purchase_decisions"],
                "selected_spend": round(float(summary["selected_spend"] or 0), 2),
                "quote_comparison_savings": round(float(summary["quote_comparison_savings"] or 0), 2),
                "total_invoices": summary["total_invoices"] or 0,
                "pending_invoices": summary["pending_invoices"] or 0,
                "open_findings": summary["open_findings"] or 0,
                "money_at_risk": round(float(summary["money_at_risk"] or 0), 2),
            },
            "monthly_spend": [dict(row) for row in monthly],
            "suppliers": [dict(row) for row in suppliers],
            "savings_history": [dict(row) for row in savings],
        }
