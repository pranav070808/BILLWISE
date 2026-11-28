from fastapi import APIRouter

from database import get_connection

router = APIRouter(prefix="/api/leaks", tags=["Financial Leak Detector"])


@router.get("/findings")
def list_findings(status: str | None = None, severity: str | None = None):
    query = """
        SELECT
            f.id,
            f.invoice_id,
            i.invoice_number,
            s.name AS supplier_name,
            f.finding_type,
            f.severity,
            f.description,
            f.financial_impact,
            f.status,
            f.created_at
        FROM verification_findings f
        JOIN invoices i ON i.id = f.invoice_id
        JOIN suppliers s ON s.id = i.supplier_id
        WHERE 1 = 1
    """
    parameters = []

    if status:
        query += " AND lower(f.status) = lower(?)"
        parameters.append(status)

    if severity:
        query += " AND lower(f.severity) = lower(?)"
        parameters.append(severity)

    query += " ORDER BY f.created_at DESC, f.id DESC"

    with get_connection() as connection:
        rows = connection.execute(query, parameters).fetchall()
        return [dict(row) for row in rows]

@router.get("/summary")
def leak_summary():
    with get_connection() as connection:
        counts = connection.execute(
            """
            SELECT
                SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS open_findings,
                SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved_findings
            FROM verification_findings
            """
        ).fetchone()

        exposure = connection.execute(
            """
            SELECT
                COALESCE(SUM(
                    CASE
                        WHEN i.status = 'Pending Review'
                             AND i.invoice_total > q.normalized_total
                        THEN i.invoice_total - q.normalized_total
                        ELSE 0
                    END
                ), 0) AS money_at_risk
            FROM invoices i
            JOIN purchase_decisions d ON d.id = i.purchase_decision_id
            JOIN quotes q ON q.id = d.selected_quote_id
            """
        ).fetchone()

        resolved_impact = connection.execute(
            """
            SELECT COALESCE(SUM(financial_impact), 0) AS resolved_impact
            FROM verification_findings
            WHERE status = 'Resolved'
              AND financial_impact > 0
            """
        ).fetchone()

        return {
            "open_findings": counts["open_findings"] or 0,
            "money_at_risk": round(float(exposure["money_at_risk"]), 2),
            "resolved_findings": counts["resolved_findings"] or 0,
            "resolved_impact": round(float(resolved_impact["resolved_impact"]), 2),
        }


@router.patch("/findings/{finding_id}/resolve")
def resolve_finding(finding_id: int):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE verification_findings
            SET status = 'Resolved'
            WHERE id = ? AND status = 'Open'
            """,
            (finding_id,),
        )

        if cursor.rowcount == 0:
            existing = connection.execute(
                "SELECT id, status FROM verification_findings WHERE id = ?",
                (finding_id,),
            ).fetchone()

            if existing is None:
                from fastapi import HTTPException
                raise HTTPException(status_code=404, detail="Finding not found.")

            return {"id": finding_id, "status": existing["status"]}

        return {"id": finding_id, "status": "Resolved"}
