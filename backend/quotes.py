from fastapi import APIRouter, HTTPException, status

from database import get_connection
from schemas import QuoteCreate, QuoteResponse

router = APIRouter(prefix="/api/quotes", tags=["Supplier Quotes"])


def money(value: float) -> float:
    return round(value, 2)


def quote_response(connection, quote_id: int) -> dict:
    quote = connection.execute(
        """
        SELECT
            q.id,
            q.purchase_request_id,
            q.shipping_cost,
            q.tax_amount,
            q.discount_amount,
            q.normalized_total,
            q.status,
            s.name AS supplier_name
        FROM quotes q
        JOIN suppliers s ON s.id = q.supplier_id
        WHERE q.id = ?
        """,
        (quote_id,),
    ).fetchone()

    item_rows = connection.execute(
        """
        SELECT item_name, quantity, unit_price
        FROM quote_items
        WHERE quote_id = ?
        ORDER BY id
        """,
        (quote_id,),
    ).fetchall()

    items = [
        {
            "item_name": item["item_name"],
            "quantity": item["quantity"],
            "unit_price": item["unit_price"],
            "line_total": money(item["quantity"] * item["unit_price"]),
        }
        for item in item_rows
    ]

    return {
        "id": quote["id"],
        "purchase_request_id": quote["purchase_request_id"],
        "supplier_name": quote["supplier_name"],
        "items": items,
        "items_subtotal": money(sum(item["line_total"] for item in items)),
        "shipping_cost": quote["shipping_cost"],
        "tax_amount": quote["tax_amount"],
        "discount_amount": quote["discount_amount"],
        "normalized_total": quote["normalized_total"],
        "status": quote["status"],
    }


@router.post("", response_model=QuoteResponse, status_code=status.HTTP_201_CREATED)
def create_quote(payload: QuoteCreate):
    items_subtotal = money(
        sum(item.quantity * item.unit_price for item in payload.items)
    )
    normalized_total = money(
        items_subtotal
        + payload.shipping_cost
        + payload.tax_amount
        - payload.discount_amount
    )

    with get_connection() as connection:
        supplier = connection.execute(
            "SELECT id FROM suppliers WHERE lower(name) = lower(?)",
            (payload.supplier_name.strip(),),
        ).fetchone()

        if supplier is None:
            supplier_id = connection.execute(
                """
                INSERT INTO suppliers (name, email, phone)
                VALUES (?, ?, ?)
                """,
                (
                    payload.supplier_name.strip(),
                    payload.supplier_email,
                    payload.supplier_phone,
                ),
            ).lastrowid
        else:
            supplier_id = supplier["id"]

        purchase_request = connection.execute(
            """
            SELECT id FROM purchase_requests
            WHERE lower(title) = lower(?)
            """,
            (payload.purchase_title.strip(),),
        ).fetchone()

        if purchase_request is None:
            purchase_request_id = connection.execute(
                """
                INSERT INTO purchase_requests (title, description)
                VALUES (?, ?)
                """,
                (
                    payload.purchase_title.strip(),
                    payload.purchase_description,
                ),
            ).lastrowid
        else:
            purchase_request_id = purchase_request["id"]

        quote_id = connection.execute(
            """
            INSERT INTO quotes (
                purchase_request_id,
                supplier_id,
                shipping_cost,
                tax_amount,
                discount_amount,
                normalized_total
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                purchase_request_id,
                supplier_id,
                payload.shipping_cost,
                payload.tax_amount,
                payload.discount_amount,
                normalized_total,
            ),
        ).lastrowid

        connection.executemany(
            """
            INSERT INTO quote_items (
                quote_id, item_name, quantity, unit_price
            )
            VALUES (?, ?, ?, ?)
            """,
            [
                (
                    quote_id,
                    item.item_name.strip(),
                    item.quantity,
                    item.unit_price,
                )
                for item in payload.items
            ],
        )

        return quote_response(connection, quote_id)


@router.get("", response_model=list[QuoteResponse])
def list_quotes():
    with get_connection() as connection:
        quote_rows = connection.execute(
            "SELECT id FROM quotes ORDER BY id DESC"
        ).fetchall()

        return [
            quote_response(connection, quote["id"])
            for quote in quote_rows
        ]
@router.get("/purchase-requests")
def list_purchase_requests():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, title, description, status, created_at
            FROM purchase_requests
            ORDER BY id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]


@router.get("/purchase-requests/{purchase_request_id}/comparison")
def compare_supplier_quotes(purchase_request_id: int):
    with get_connection() as connection:
        purchase_request = connection.execute(
            """
            SELECT id, title, description, status
            FROM purchase_requests
            WHERE id = ?
            """,
            (purchase_request_id,),
        ).fetchone()

        if purchase_request is None:
            raise HTTPException(
                status_code=404,
                detail="Purchase request not found.",
            )

        quote_rows = connection.execute(
            """
            SELECT id
            FROM quotes
            WHERE purchase_request_id = ?
            ORDER BY normalized_total ASC
            """,
            (purchase_request_id,),
        ).fetchall()

        quotes = [
            quote_response(connection, quote["id"])
            for quote in quote_rows
        ]

        lowest_total = min(
            quote["normalized_total"] for quote in quotes
        ) if quotes else 0

        for quote in quotes:
            quote["is_best_value"] = (
                quote["normalized_total"] == lowest_total
            )
            quote["difference_from_best"] = money(
                quote["normalized_total"] - lowest_total
            )

        return {
            "purchase_request": dict(purchase_request),
            "quote_count": len(quotes),
            "lowest_normalized_total": lowest_total,
            "quotes": quotes,
        }
