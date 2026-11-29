from fastapi import APIRouter, HTTPException

from database import get_connection
from schemas import SimulationCreate

router = APIRouter(prefix="/api/simulator", tags=["What-if Financial Simulator"])


def calculate_total(quantity, unit_price, shipping, tax, discount):
    return round(quantity * unit_price + shipping + tax - discount, 2)


@router.post("/run")
def run_simulation(payload: SimulationCreate):
    simulated_total = calculate_total(
        payload.quantity,
        payload.unit_price,
        payload.shipping_cost,
        payload.tax_amount,
        payload.discount_amount,
    )

    with get_connection() as connection:
        comparison_total = None

        if payload.purchase_request_id is not None:
            request_row = connection.execute(
                """
                SELECT id FROM purchase_requests
                WHERE id = ?
                """,
                (payload.purchase_request_id,),
            ).fetchone()

            if request_row is None:
                raise HTTPException(
                    status_code=404,
                    detail="Purchase request not found.",
                )

            selected = connection.execute(
                """
                SELECT q.normalized_total
                FROM purchase_decisions d
                JOIN quotes q ON q.id = d.selected_quote_id
                WHERE d.purchase_request_id = ?
                """,
                (payload.purchase_request_id,),
            ).fetchone()

            if selected:
                comparison_total = round(float(selected["normalized_total"]), 2)

        cursor = connection.execute(
            """
            INSERT INTO simulations (
                purchase_request_id,
                scenario_name,
                quantity,
                unit_price,
                shipping_cost,
                tax_amount,
                discount_amount,
                simulated_total
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.purchase_request_id,
                payload.scenario_name.strip(),
                payload.quantity,
                payload.unit_price,
                payload.shipping_cost,
                payload.tax_amount,
                payload.discount_amount,
                simulated_total,
            ),
        )

        difference = (
            round(comparison_total - simulated_total, 2)
            if comparison_total is not None
            else None
        )

        return {
            "simulation_id": cursor.lastrowid,
            "scenario_name": payload.scenario_name,
            "simulated_total": simulated_total,
            "approved_purchase_total": comparison_total,
            "potential_savings": max(difference, 0) if difference is not None else None,
            "potential_extra_cost": abs(min(difference, 0)) if difference is not None else None,
        }


@router.get("")
def list_simulations():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                id,
                purchase_request_id,
                scenario_name,
                quantity,
                unit_price,
                shipping_cost,
                tax_amount,
                discount_amount,
                simulated_total,
                created_at
            FROM simulations
            ORDER BY id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]
