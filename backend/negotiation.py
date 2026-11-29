from fastapi import APIRouter, HTTPException

from database import get_connection
from schemas import NegotiationDraftCreate

router = APIRouter(prefix="/api/negotiation", tags=["AI Negotiation Copilot"])


@router.post("/draft")
def create_negotiation_draft(payload: NegotiationDraftCreate):
    item_name = payload.item_name.strip()

    with get_connection() as connection:
        supplier = connection.execute(
            "SELECT id, name FROM suppliers WHERE id = ?",
            (payload.supplier_id,),
        ).fetchone()

        if supplier is None:
            raise HTTPException(status_code=404, detail="Supplier not found.")

        supplier_prices = connection.execute(
            """
            SELECT qi.unit_price, q.created_at, pr.title
            FROM quote_items qi
            JOIN quotes q ON q.id = qi.quote_id
            JOIN purchase_requests pr ON pr.id = q.purchase_request_id
            WHERE q.supplier_id = ?
              AND lower(qi.item_name) = lower(?)
            ORDER BY q.created_at DESC, q.id DESC
            """,
            (payload.supplier_id, item_name),
        ).fetchall()

        competing_prices = connection.execute(
            """
            SELECT s.name AS supplier_name, qi.unit_price, q.created_at
            FROM quote_items qi
            JOIN quotes q ON q.id = qi.quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            WHERE lower(qi.item_name) = lower(?)
              AND q.supplier_id != ?
            ORDER BY qi.unit_price ASC
            """,
            (item_name, payload.supplier_id),
        ).fetchall()

        if not supplier_prices and not competing_prices:
            raise HTTPException(
                status_code=404,
                detail="No saved price evidence exists for this item.",
            )

        latest_supplier_price = (
            float(supplier_prices[0]["unit_price"]) if supplier_prices else None
        )
        best_competing_price = (
            float(competing_prices[0]["unit_price"]) if competing_prices else None
        )

        evidence = []
        if latest_supplier_price is not None:
            evidence.append(f"your latest quoted unit price is ₹{latest_supplier_price:,.2f}")
        if best_competing_price is not None:
            evidence.append(
                f"our best competing quote is ₹{best_competing_price:,.2f} per unit "
                f"from {competing_prices[0]['supplier_name']}"
            )

        target = payload.target_price
        if target is None:
            target = best_competing_price or latest_supplier_price

        if target is None:
            raise HTTPException(
                status_code=400,
                detail="A target price is required when no price evidence is available.",
            )

        evidence_text = "; ".join(evidence)

        if payload.tone == "Friendly":
            message = (
                f"Hi {supplier['name']}, we're reviewing options for {item_name}. "
                f"Based on our recent price comparison, {evidence_text}. "
                f"Would you be able to offer a unit price near ₹{target:,.2f}? "
                "We'd be happy to continue working together if we can align on the price."
            )
        elif payload.tone == "Firm":
            message = (
                f"Hello {supplier['name']}, our records show that {evidence_text}. "
                f"To proceed with {item_name}, we need a revised unit price of "
                f"₹{target:,.2f} or lower. Please confirm whether you can meet this target."
            )
        else:
            message = (
                f"Hello {supplier['name']}, we are reviewing the purchase of {item_name}. "
                f"Our saved procurement evidence shows that {evidence_text}. "
                f"Could you please review your offer and consider a unit price of "
                f"₹{target:,.2f}? We would appreciate your revised quotation."
            )

        cursor = connection.execute(
            """
            INSERT INTO negotiation_drafts (
                supplier_id, item_name, target_price, tone, draft_message
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (payload.supplier_id, item_name, target, payload.tone, message),
        )

        return {
            "draft_id": cursor.lastrowid,
            "supplier_id": supplier["id"],
            "supplier_name": supplier["name"],
            "item_name": item_name,
            "tone": payload.tone,
            "target_price": round(target, 2),
            "evidence": evidence,
            "draft_message": message,
            "ai_generated": False,
            "note": "This draft is rule-based and uses saved BillWise quote evidence. No AI service was called.",
        }


@router.get("/drafts")
def list_negotiation_drafts():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                d.id,
                d.supplier_id,
                s.name AS supplier_name,
                d.item_name,
                d.target_price,
                d.tone,
                d.draft_message,
                d.created_at
            FROM negotiation_drafts d
            JOIN suppliers s ON s.id = d.supplier_id
            ORDER BY d.id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]
