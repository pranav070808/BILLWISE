from fastapi import APIRouter, HTTPException, status

from database import get_connection
from schemas import PurchaseDecisionCreate, PurchaseDecisionResponse

router = APIRouter(prefix="/api/decisions", tags=["Purchase Decisions"])


@router.post("", response_model=PurchaseDecisionResponse, status_code=status.HTTP_201_CREATED)
def record_decision(payload: PurchaseDecisionCreate):
    with get_connection() as connection:
        request_row = connection.execute(
            "SELECT id FROM purchase_requests WHERE id = ?",
            (payload.purchase_request_id,),
        ).fetchone()

        if request_row is None:
            raise HTTPException(status_code=404, detail="Purchase request not found.")

        quote_rows = connection.execute(
            """
            SELECT q.id, q.normalized_total, s.name AS supplier_name
            FROM quotes q
            JOIN suppliers s ON s.id = q.supplier_id
            WHERE q.purchase_request_id = ?
            ORDER BY q.normalized_total ASC, q.id ASC
            """,
            (payload.purchase_request_id,),
        ).fetchall()

        if not quote_rows:
            raise HTTPException(status_code=400, detail="This purchase request has no supplier quotes.")

        selected = next(
            (quote for quote in quote_rows if quote["id"] == payload.selected_quote_id),
            None,
        )
        if selected is None:
            raise HTTPException(
                status_code=400,
                detail="Selected quote does not belong to this purchase request.",
            )

        # Savings are the difference between the highest quote and chosen quote.
        # This is a quote comparison metric, not proof of realized savings.
        highest_total = max(float(quote["normalized_total"]) for quote in quote_rows)
        evidenced_savings = round(max(0.0, highest_total - float(selected["normalized_total"])), 2)

        existing = connection.execute(
            "SELECT id FROM purchase_decisions WHERE purchase_request_id = ?",
            (payload.purchase_request_id,),
        ).fetchone()

        if existing:
            connection.execute(
                """
                UPDATE purchase_decisions
                SET selected_quote_id = ?, rationale = ?, evidenced_savings = ?,
                    created_at = CURRENT_TIMESTAMP
                WHERE purchase_request_id = ?
                """,
                (
                    payload.selected_quote_id,
                    payload.rationale,
                    evidenced_savings,
                    payload.purchase_request_id,
                ),
            )
            decision_id = existing["id"]
        else:
            cursor = connection.execute(
                """
                INSERT INTO purchase_decisions (
                    purchase_request_id, selected_quote_id, rationale, evidenced_savings
                )
                VALUES (?, ?, ?, ?)
                """,
                (
                    payload.purchase_request_id,
                    payload.selected_quote_id,
                    payload.rationale,
                    evidenced_savings,
                ),
            )
            decision_id = cursor.lastrowid

        return {
            "id": decision_id,
            "purchase_request_id": payload.purchase_request_id,
            "selected_quote_id": payload.selected_quote_id,
            "supplier_name": selected["supplier_name"],
            "selected_total": round(float(selected["normalized_total"]), 2),
            "evidenced_savings": evidenced_savings,
            "rationale": payload.rationale,
            "created_at": connection.execute(
                "SELECT created_at FROM purchase_decisions WHERE id = ?",
                (decision_id,),
            ).fetchone()["created_at"],
        }


@router.get("", response_model=list[PurchaseDecisionResponse])
def list_decisions():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                d.id,
                d.purchase_request_id,
                d.selected_quote_id,
                s.name AS supplier_name,
                q.normalized_total AS selected_total,
                d.evidenced_savings,
                d.rationale,
                d.created_at
            FROM purchase_decisions d
            JOIN quotes q ON q.id = d.selected_quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            ORDER BY d.id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]
