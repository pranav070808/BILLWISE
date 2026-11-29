import io
import json
import os
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

import database
import main
from documents import suggest_fields
from negotiation import ai_negotiation_message


class BillWiseAPITests(unittest.TestCase):
    def setUp(self):
        self.test_db = (
            Path(tempfile.gettempdir())
            / f"billwise-test-{uuid.uuid4().hex}.db"
        )
        self.db_patcher = patch.object(database, "DATABASE_PATH", self.test_db)
        self.db_patcher.start()
        database.init_database()
        self.client = TestClient(main.app)

    def tearDown(self):
        self.client.close()
        self.db_patcher.stop()

    def create_quote(
        self,
        title="Test chairs",
        supplier="Test Supplier",
        item="Chair",
        quantity=2,
        unit_price=100,
        shipping=10,
        tax=0,
        discount=0,
    ):
        response = self.client.post(
            "/api/quotes",
            json={
                "purchase_title": title,
                "purchase_description": "Automated test purchase",
                "supplier_name": supplier,
                "items": [
                    {
                        "item_name": item,
                        "quantity": quantity,
                        "unit_price": unit_price,
                    }
                ],
                "shipping_cost": shipping,
                "tax_amount": tax,
                "discount_amount": discount,
            },
        )
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def create_decision(self, quote, rationale="Test purchase decision"):
        response = self.client.post(
            "/api/decisions",
            json={
                "purchase_request_id": quote["purchase_request_id"],
                "selected_quote_id": quote["id"],
                "rationale": rationale,
            },
        )
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def test_health_endpoint(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "healthy")

    def test_shared_access_token_protects_api_data(self):
        with patch.dict(os.environ, {"BILLWISE_ACCESS_TOKEN": "team-demo-code"}):
            status = self.client.get("/api/access/status")
            self.assertEqual(status.status_code, 200)
            self.assertTrue(status.json()["required"])

            denied = self.client.get("/api/quotes")
            self.assertEqual(denied.status_code, 401)

            headers = {"Authorization": "Bearer team-demo-code"}
            authorized = self.client.get("/api/quotes", headers=headers)
            self.assertEqual(authorized.status_code, 200, authorized.text)

            check = self.client.get("/api/access/check", headers=headers)
            self.assertEqual(check.status_code, 200)
            self.assertTrue(check.json()["authorized"])

    def test_quote_total_and_supplier_comparison(self):
        quote_a = self.create_quote(
            title="Test chairs",
            supplier="Supplier A",
            quantity=5,
            unit_price=8200,
            shipping=500,
            discount=300,
        )
        quote_b = self.create_quote(
            title="Test chairs",
            supplier="Supplier B",
            quantity=5,
            unit_price=8600,
            shipping=700,
        )

        self.assertEqual(quote_a["normalized_total"], 41200)
        self.assertEqual(quote_b["normalized_total"], 43700)

        response = self.client.get(
            f"/api/quotes/purchase-requests/"
            f"{quote_a['purchase_request_id']}/comparison"
        )
        self.assertEqual(response.status_code, 200, response.text)

        result = response.json()
        self.assertEqual(result["quote_count"], 2)
        self.assertEqual(result["quotes"][0]["supplier_name"], "Supplier A")
        self.assertTrue(result["quotes"][0]["is_best_value"])
        self.assertEqual(result["quotes"][1]["difference_from_best"], 2500)

    def test_purchase_decision_and_quote_savings(self):
        lower_quote = self.create_quote(
            title="Decision test",
            supplier="Lower supplier",
            quantity=1,
            unit_price=100,
            shipping=0,
        )
        self.create_quote(
            title="Decision test",
            supplier="Higher supplier",
            quantity=1,
            unit_price=150,
            shipping=0,
        )

        decision = self.create_decision(lower_quote)
        self.assertEqual(decision["supplier_name"], "Lower supplier")
        self.assertEqual(decision["selected_total"], 100)
        self.assertEqual(decision["evidenced_savings"], 50)

        listed = self.client.get("/api/decisions")
        self.assertEqual(listed.status_code, 200, listed.text)
        self.assertEqual(len(listed.json()), 1)

    def test_invoice_verification_detects_overcharge(self):
        quote = self.create_quote(
            title="Invoice test chairs",
            supplier="Invoice Supplier",
            quantity=2,
            unit_price=100,
            shipping=10,
        )
        decision = self.create_decision(quote)

        response = self.client.post(
            "/api/invoices/verify",
            json={
                "purchase_decision_id": decision["id"],
                "invoice_number": "INV-OVERCHARGE-TEST",
                "items": [
                    {"item_name": "Chair", "quantity": 2, "unit_price": 125}
                ],
                "shipping_cost": 10,
                "tax_amount": 0,
                "discount_amount": 0,
            },
        )
        self.assertEqual(response.status_code, 201, response.text)

        result = response.json()
        self.assertEqual(result["status"], "Pending Review")
        self.assertEqual(result["expected_total"], 210)
        self.assertEqual(result["billed_total"], 260)
        self.assertTrue(
            any(
                finding["finding_type"] == "Unit price mismatch"
                for finding in result["findings"]
            )
        )

    def test_leak_summary_tracks_and_resolves_findings(self):
        quote = self.create_quote(
            title="Leak test chairs",
            supplier="Leak Supplier",
            quantity=1,
            unit_price=100,
            shipping=0,
        )
        decision = self.create_decision(quote)

        invoice = self.client.post(
            "/api/invoices/verify",
            json={
                "purchase_decision_id": decision["id"],
                "invoice_number": "INV-LEAK-TEST",
                "items": [
                    {"item_name": "Chair", "quantity": 1, "unit_price": 120}
                ],
                "shipping_cost": 0,
                "tax_amount": 0,
                "discount_amount": 0,
            },
        )
        self.assertEqual(invoice.status_code, 201, invoice.text)

        summary = self.client.get("/api/leaks/summary")
        self.assertEqual(summary.status_code, 200, summary.text)
        self.assertEqual(summary.json()["open_findings"], 2)
        self.assertEqual(summary.json()["money_at_risk"], 20)

        findings = self.client.get("/api/leaks/findings")
        self.assertEqual(findings.status_code, 200, findings.text)
        finding_id = findings.json()[0]["id"]

        resolved = self.client.patch(
            f"/api/leaks/findings/{finding_id}/resolve"
        )
        self.assertEqual(resolved.status_code, 200, resolved.text)
        self.assertEqual(resolved.json()["status"], "Resolved")

    def test_supplier_price_memory(self):
        self.create_quote(
            title="Price memory test",
            supplier="Price Supplier A",
            item="Desk",
            quantity=1,
            unit_price=500,
            shipping=0,
        )
        self.create_quote(
            title="Price memory test",
            supplier="Price Supplier B",
            item="Desk",
            quantity=1,
            unit_price=450,
            shipping=0,
        )

        items = self.client.get("/api/price-memory/items")
        self.assertEqual(items.status_code, 200, items.text)
        self.assertIn("Desk", [row["item_name"] for row in items.json()])

        history = self.client.get(
            "/api/price-memory/history",
            params={"item_name": "Desk"},
        )
        self.assertEqual(history.status_code, 200, history.text)
        self.assertEqual(history.json()["price_count"], 2)
        self.assertEqual(history.json()["lowest_historical_unit_price"], 450)

        comparison = self.client.get(
            "/api/price-memory/comparison",
            params={"item_name": "Desk"},
        )
        self.assertEqual(comparison.status_code, 200, comparison.text)
        self.assertEqual(comparison.json()["best_current_price"], 450)
        self.assertEqual(
            comparison.json()["suppliers"][0]["supplier_name"],
            "Price Supplier B",
        )

    def test_purchase_and_invoice_timelines(self):
        quote = self.create_quote(
            title="Timeline test",
            supplier="Timeline Supplier",
            quantity=1,
            unit_price=100,
            shipping=0,
        )
        decision = self.create_decision(quote)

        invoice = self.client.post(
            "/api/invoices/verify",
            json={
                "purchase_decision_id": decision["id"],
                "invoice_number": "INV-TIMELINE-TEST",
                "items": [
                    {"item_name": "Chair", "quantity": 1, "unit_price": 100}
                ],
                "shipping_cost": 0,
                "tax_amount": 0,
                "discount_amount": 0,
            },
        )
        self.assertEqual(invoice.status_code, 201, invoice.text)
        invoice_id = invoice.json()["invoice_id"]

        purchase_timeline = self.client.get(
            f"/api/timeline/purchase-requests/"
            f"{quote['purchase_request_id']}"
        )
        self.assertEqual(
            purchase_timeline.status_code, 200, purchase_timeline.text
        )
        self.assertGreaterEqual(purchase_timeline.json()["event_count"], 3)

        invoice_timeline = self.client.get(
            f"/api/timeline/invoices/{invoice_id}"
        )
        self.assertEqual(invoice_timeline.status_code, 200, invoice_timeline.text)
        self.assertEqual(
            invoice_timeline.json()["invoice"]["invoice_number"],
            "INV-TIMELINE-TEST",
        )

    def test_simulator_calculates_total_and_savings(self):
        quote = self.create_quote(
            title="Simulation test",
            supplier="Simulation Supplier",
            quantity=5,
            unit_price=8200,
            shipping=500,
            discount=300,
        )
        self.create_decision(quote)

        response = self.client.post(
            "/api/simulator/run",
            json={
                "purchase_request_id": quote["purchase_request_id"],
                "scenario_name": "Reduce unit price to 8000",
                "quantity": 5,
                "unit_price": 8000,
                "shipping_cost": 500,
                "tax_amount": 0,
                "discount_amount": 300,
            },
        )
        self.assertEqual(response.status_code, 200, response.text)

        result = response.json()
        self.assertEqual(result["simulated_total"], 40200)
        self.assertEqual(result["approved_purchase_total"], 41200)
        self.assertEqual(result["potential_savings"], 1000)
        self.assertEqual(result["potential_extra_cost"], 0)

    def test_negotiation_draft_uses_saved_price_evidence(self):
        self.create_quote(
            title="Negotiation test",
            supplier="Negotiation Supplier",
            item="Lamp",
            quantity=1,
            unit_price=500,
            shipping=0,
        )
        self.create_quote(
            title="Negotiation test",
            supplier="Competing Supplier",
            item="Lamp",
            quantity=1,
            unit_price=450,
            shipping=0,
        )

        with database.get_connection() as connection:
            supplier = connection.execute(
                "SELECT id FROM suppliers WHERE name = ?",
                ("Negotiation Supplier",),
            ).fetchone()

        response = self.client.post(
            "/api/negotiation/draft",
            json={
                "supplier_id": supplier["id"],
                "item_name": "Lamp",
                "tone": "Professional",
                "target_price": 450,
            },
        )
        self.assertEqual(response.status_code, 200, response.text)

        result = response.json()
        self.assertEqual(result["supplier_name"], "Negotiation Supplier")
        self.assertEqual(result["target_price"], 450)
        self.assertFalse(result["ai_generated"])
        self.assertTrue(result["evidence"])
        self.assertIn("₹", result["draft_message"])

    def test_dashboard_summary_and_recent_activity(self):
        quote = self.create_quote(
            title="Dashboard test",
            supplier="Dashboard Supplier",
            item="Monitor",
            quantity=1,
            unit_price=300,
            shipping=0,
        )
        self.create_decision(quote)

        summary = self.client.get("/api/dashboard/summary")
        self.assertEqual(summary.status_code, 200, summary.text)
        result = summary.json()
        self.assertEqual(result["total_quotes"], 1)
        self.assertEqual(result["suppliers_tracked"], 1)
        self.assertEqual(result["purchase_decisions"], 1)

        activity = self.client.get("/api/dashboard/recent-activity")
        self.assertEqual(activity.status_code, 200, activity.text)
        self.assertGreaterEqual(len(activity.json()), 2)

    def test_comparison_returns_404_for_unknown_purchase_request(self):
        response = self.client.get(
            "/api/quotes/purchase-requests/99999/comparison"
        )
        self.assertEqual(response.status_code, 404)

    def test_decision_rejects_quote_from_another_request(self):
        first_quote = self.create_quote(
            title="First request",
            supplier="Supplier A",
            quantity=1,
            unit_price=100,
            shipping=0,
        )
        other_quote = self.create_quote(
            title="Second request",
            supplier="Supplier B",
            quantity=1,
            unit_price=200,
            shipping=0,
        )

        response = self.client.post(
            "/api/decisions",
            json={
                "purchase_request_id": first_quote["purchase_request_id"],
                "selected_quote_id": other_quote["id"],
                "rationale": "This quote belongs to another request.",
            },
        )
        self.assertEqual(response.status_code, 400)

    def test_invoice_rejects_duplicate_invoice_number(self):
        quote = self.create_quote(
            title="Duplicate invoice test",
            supplier="Invoice Supplier",
            quantity=1,
            unit_price=100,
            shipping=0,
        )
        decision = self.create_decision(quote)
        invoice_payload = {
            "purchase_decision_id": decision["id"],
            "invoice_number": "INV-DUPLICATE",
            "items": [
                {"item_name": "Chair", "quantity": 1, "unit_price": 100}
            ],
            "shipping_cost": 0,
            "tax_amount": 0,
            "discount_amount": 0,
        }

        first = self.client.post("/api/invoices/verify", json=invoice_payload)
        second = self.client.post("/api/invoices/verify", json=invoice_payload)

        self.assertEqual(first.status_code, 201, first.text)
        self.assertEqual(second.status_code, 409)
        self.assertEqual(
            second.json()["detail"],
            "An invoice with this invoice number already exists.",
        )

    def test_invoice_flags_missing_and_unexpected_items(self):
        quote = self.create_quote(
            title="Item mismatch test",
            supplier="Item Supplier",
            item="Chair",
            quantity=1,
            unit_price=100,
            shipping=0,
        )
        decision = self.create_decision(quote)

        response = self.client.post(
            "/api/invoices/verify",
            json={
                "purchase_decision_id": decision["id"],
                "invoice_number": "INV-ITEM-MISMATCH",
                "items": [
                    {"item_name": "Desk", "quantity": 1, "unit_price": 150}
                ],
                "shipping_cost": 0,
                "tax_amount": 0,
                "discount_amount": 0,
            },
        )
        self.assertEqual(response.status_code, 201, response.text)

        finding_types = {
            finding["finding_type"]
            for finding in response.json()["findings"]
        }
        self.assertIn("Missing item", finding_types)
        self.assertIn("Unexpected item", finding_types)

    def test_quote_rejects_invalid_values(self):
        response = self.client.post(
            "/api/quotes",
            json={
                "purchase_title": "Invalid quote",
                "supplier_name": "Invalid Supplier",
                "items": [
                    {"item_name": "Chair", "quantity": -1, "unit_price": 100}
                ],
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_analytics_summary_uses_saved_decisions(self):
        selected = self.create_quote(
            title="Analytics purchase",
            supplier="Analytics Supplier A",
            quantity=2,
            unit_price=100,
            shipping=0,
        )
        self.create_quote(
            title="Analytics purchase",
            supplier="Analytics Supplier B",
            quantity=2,
            unit_price=150,
            shipping=0,
        )
        self.create_decision(selected)

        response = self.client.get("/api/analytics/summary")

        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertEqual(payload["summary"]["total_quotes"], 2)
        self.assertEqual(payload["summary"]["suppliers_tracked"], 2)
        self.assertEqual(payload["summary"]["purchase_decisions"], 1)
        self.assertEqual(payload["summary"]["selected_spend"], 200)
        self.assertEqual(payload["summary"]["quote_comparison_savings"], 100)
        self.assertEqual(len(payload["monthly_spend"]), 1)
        self.assertEqual(len(payload["suppliers"]), 2)
        self.assertEqual(len(payload["savings_history"]), 1)

    def test_document_upload_extracts_text_hints_and_requires_review(self):
        suggestions = suggest_fields(
            "Supplier: Blue Peak\nInvoice No: INV-904\n"
            "Chair 2 100.00 200.00\nShipping: 10.00\nGrand Total: ₹210.00",
            "invoice",
        )
        self.assertEqual(suggestions["supplier_name"], "Blue Peak")
        self.assertEqual(suggestions["invoice_number"], "INV-904")
        self.assertEqual(suggestions["total_amount"], 210.0)
        self.assertEqual(suggestions["items"][0]["item_name"], "Chair")

        response = self.client.post(
            "/api/documents/extract",
            data={"document_type": "invoice"},
            files={"file": ("broken.pdf", b"not a PDF", "application/pdf")},
        )
        self.assertEqual(response.status_code, 422)

    def test_optional_ai_wording_returns_provider_text_without_changing_calculation(self):
        response_mock = MagicMock()
        response_mock.__enter__.return_value.read.return_value = json.dumps({
            "choices": [{"message": {"content": "Hello supplier, please review your price."}}]
        }).encode("utf-8")
        with patch.dict(os.environ, {"OPENAI_API_KEY": "test-key", "OPENAI_MODEL": "test-model"}), patch(
            "negotiation.urlopen", return_value=response_mock
        ) as mocked_urlopen:
            result = ai_negotiation_message(
                "Example Supplier", "Desk", "Professional", 125.0, "A competing quote is ₹125.00"
            )
        self.assertEqual(result, "Hello supplier, please review your price.")
        request = mocked_urlopen.call_args.args[0]
        sent = json.loads(request.data.decode("utf-8"))
        self.assertEqual(sent["model"], "test-model")
        self.assertIn("Exact target unit price: ₹125.00", sent["messages"][1]["content"])


if __name__ == "__main__":
    unittest.main()
