from fastapi import APIRouter

from database import get_connection

router = APIRouter(prefix="/api/price-memory", tags=["Supplier Price Memory"])


@router.get("/items")
def list_tracked_items():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT DISTINCT qi.item_name
            FROM quote_items qi
            ORDER BY qi.item_name COLLATE NOCASE
            """
        ).fetchall()

        return [{"item_name": row["item_name"]} for row in rows]


@router.get("/history")
def item_price_history(item_name: str):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                s.name AS supplier_name,
                pr.title AS purchase_title,
                qi.item_name,
                qi.quantity,
                qi.unit_price,
                q.created_at AS quoted_at,
                q.id AS quote_id
            FROM quote_items qi
            JOIN quotes q ON q.id = qi.quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            JOIN purchase_requests pr ON pr.id = q.purchase_request_id
            WHERE lower(qi.item_name) = lower(?)
            ORDER BY q.created_at DESC, q.id DESC
            """,
            (item_name.strip(),),
        ).fetchall()

        if not rows:
            return {
                "item_name": item_name,
                "price_count": 0,
                "history": [],
                "lowest_historical_unit_price": None,
            }

        history = [dict(row) for row in rows]
        lowest_price = min(float(row["unit_price"]) for row in rows)

        return {
            "item_name": item_name,
            "price_count": len(history),
            "history": history,
            "lowest_historical_unit_price": round(lowest_price, 2),
        }


@router.get("/comparison")
def compare_latest_supplier_prices(item_name: str):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                s.name AS supplier_name,
                qi.item_name,
                qi.unit_price,
                q.created_at AS quoted_at,
                q.id AS quote_id
            FROM quote_items qi
            JOIN quotes q ON q.id = qi.quote_id
            JOIN suppliers s ON s.id = q.supplier_id
            JOIN (
                SELECT s2.id AS supplier_id, MAX(q2.id) AS latest_quote_id
                FROM quote_items qi2
                JOIN quotes q2 ON q2.id = qi2.quote_id
                JOIN suppliers s2 ON s2.id = q2.supplier_id
                WHERE lower(qi2.item_name) = lower(?)
                GROUP BY s2.id
            ) latest
              ON latest.latest_quote_id = q.id
             AND latest.supplier_id = s.id
            WHERE lower(qi.item_name) = lower(?)
            ORDER BY qi.unit_price ASC
            """,
            (item_name.strip(), item_name.strip()),
        ).fetchall()

        if not rows:
            return {
                "item_name": item_name,
                "supplier_count": 0,
                "best_current_price": None,
                "suppliers": [],
            }

        suppliers = [dict(row) for row in rows]
        best_price = float(suppliers[0]["unit_price"])

        for supplier in suppliers:
            supplier["difference_from_best"] = round(
                float(supplier["unit_price"]) - best_price, 2
            )
            supplier["is_best_price"] = float(supplier["unit_price"]) == best_price

        return {
            "item_name": item_name,
            "supplier_count": len(suppliers),
            "best_current_price": round(best_price, 2),
            "suppliers": suppliers,
        }
