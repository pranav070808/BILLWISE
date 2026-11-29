from pydantic import BaseModel, Field


class QuoteItemCreate(BaseModel):
    item_name: str = Field(min_length=1, max_length=200)
    quantity: float = Field(gt=0)
    unit_price: float = Field(ge=0)


class QuoteCreate(BaseModel):
    purchase_title: str = Field(min_length=1, max_length=200)
    purchase_description: str | None = None
    supplier_name: str = Field(min_length=1, max_length=200)
    supplier_email: str | None = None
    supplier_phone: str | None = None
    items: list[QuoteItemCreate] = Field(min_length=1)
    shipping_cost: float = Field(default=0, ge=0)
    tax_amount: float = Field(default=0, ge=0)
    discount_amount: float = Field(default=0, ge=0)


class QuoteItemResponse(BaseModel):
    item_name: str
    quantity: float
    unit_price: float
    line_total: float


class QuoteResponse(BaseModel):
    id: int
    purchase_request_id: int
    supplier_name: str
    items: list[QuoteItemResponse]
    items_subtotal: float
    shipping_cost: float
    tax_amount: float
    discount_amount: float
    normalized_total: float
    status: str
class PurchaseDecisionCreate(BaseModel):
    purchase_request_id: int = Field(gt=0)
    selected_quote_id: int = Field(gt=0)
    rationale: str | None = Field(default=None, max_length=1000)


class PurchaseDecisionResponse(BaseModel):
    id: int
    purchase_request_id: int
    selected_quote_id: int
    supplier_name: str
    selected_total: float
    evidenced_savings: float
    rationale: str | None = None
    created_at: str
class InvoiceItemCreate(BaseModel):
    item_name: str = Field(min_length=1, max_length=200)
    quantity: float = Field(gt=0)
    unit_price: float = Field(ge=0)


class InvoiceCreate(BaseModel):
    purchase_decision_id: int = Field(gt=0)
    invoice_number: str = Field(min_length=1, max_length=100)
    items: list[InvoiceItemCreate] = Field(min_length=1)
    shipping_cost: float = Field(default=0, ge=0)
    tax_amount: float = Field(default=0, ge=0)
    discount_amount: float = Field(default=0, ge=0)
class SimulationCreate(BaseModel):
    purchase_request_id: int | None = Field(default=None, gt=0)
    scenario_name: str = Field(min_length=1, max_length=200)
    quantity: float = Field(gt=0)
    unit_price: float = Field(ge=0)
    shipping_cost: float = Field(default=0, ge=0)
    tax_amount: float = Field(default=0, ge=0)
    discount_amount: float = Field(default=0, ge=0)
class NegotiationDraftCreate(BaseModel):
    supplier_id: int = Field(gt=0)
    item_name: str = Field(min_length=1, max_length=200)
    tone: str = Field(default="Professional", pattern="^(Professional|Friendly|Firm)$")
    target_price: float | None = Field(default=None, ge=0)
