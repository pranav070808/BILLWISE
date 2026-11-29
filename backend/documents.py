import io
import os
import re
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pypdf import PdfReader

router = APIRouter(prefix="/api/documents", tags=["Document Extraction"])

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_PDF_PAGES = 50
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}


def _amount(value: str) -> float | None:
    try:
        return float(value.replace(",", "").replace("₹", "").replace("$", "").strip())
    except (TypeError, ValueError):
        return None


def _label_value(text: str, labels: str) -> str | None:
    match = re.search(rf"(?im)^\s*(?:{labels})\s*[:#-]\s*(.+?)\s*$", text)
    return match.group(1).strip()[:200] if match else None


def _labeled_amount(text: str, labels: str) -> float | None:
    match = re.search(
        rf"(?im)^\s*(?:{labels})\s*[:#-]?\s*(?:₹|INR|USD|\$)?\s*([\d,]+(?:\.\d{{1,2}})?)\b",
        text,
    )
    return _amount(match.group(1)) if match else None


def suggest_fields(text: str, document_type: str) -> dict:
    invoice_match = re.search(
        r"(?i)\b(?:invoice|inv)\s*(?:number|no\.?|#|id)?\s*[:#-]\s*([A-Z0-9][A-Z0-9/_-]{1,})",
        text,
    )
    supplier = _label_value(text, r"supplier|vendor|seller|billed\s*from")
    total = _labeled_amount(text, r"grand\s*total|invoice\s*total|total\s*amount|amount\s*due|balance\s*due")
    subtotal = _labeled_amount(text, r"subtotal|sub\s*total|items\s*total")
    tax = _labeled_amount(text, r"tax|gst|vat|sales\s*tax")
    shipping = _labeled_amount(text, r"shipping|delivery|freight|transport")
    discount = _labeled_amount(text, r"discount|rebate")

    items = []
    # Conservative tabular hint: only accept a row when the printed line amount
    # approximately equals quantity × unit price. Users must verify suggestions.
    money = r"(?:₹|\$|INR\s*)?([\d,]+(?:\.\d{1,2})?)"
    row_pattern = re.compile(
        r"^\s*(.{3,100}?)\s+(\d+(?:\.\d+)?)\s+" + money + r"\s+" + money + r"\s*$"
    )
    for line in text.splitlines():
        match = row_pattern.match(line)
        if not match:
            continue
        name, quantity_text, unit_text, line_text = match.groups()
        quantity = _amount(quantity_text)
        unit_price = _amount(unit_text)
        line_total = _amount(line_text)
        if quantity and unit_price is not None and line_total is not None:
            if abs(quantity * unit_price - line_total) <= max(1.0, line_total * 0.02):
                items.append({
                    "item_name": name.strip()[:200],
                    "quantity": quantity,
                    "unit_price": unit_price,
                })
        if len(items) >= 20:
            break

    return {
        "document_type": document_type,
        "invoice_number": invoice_match.group(1).strip()[:100] if invoice_match else None,
        "supplier_name": supplier,
        "total_amount": total,
        "subtotal": subtotal,
        "tax_amount": tax,
        "shipping_cost": shipping,
        "discount_amount": discount,
        "items": items,
    }


async def _read_text(file: UploadFile, data: bytes, suffix: str) -> tuple[str, list[str]]:
    warnings: list[str] = []
    if suffix == ".pdf":
        try:
            reader = PdfReader(io.BytesIO(data), strict=False)
            if len(reader.pages) > MAX_PDF_PAGES:
                raise HTTPException(status_code=413, detail="PDFs are limited to 50 pages.")
            text = "\n".join((page.extract_text() or "") for page in reader.pages).strip()
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=422, detail="This PDF could not be read. Try a text-based PDF or enter its details manually.") from exc
        if not text:
            raise HTTPException(status_code=422, detail="No selectable text was found. This may be a scanned PDF; use a text-based PDF or enter details manually.")
        return text, warnings

    try:
        from PIL import Image
        import pytesseract
    except ImportError as exc:
        raise HTTPException(status_code=503, detail="Image OCR is not installed. Install the listed Python requirements, then install Tesseract OCR on this computer.") from exc

    tesseract_cmd = os.getenv("TESSERACT_CMD")
    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
    try:
        image = Image.open(io.BytesIO(data))
        text = pytesseract.image_to_string(image).strip()
    except Exception as exc:
        raise HTTPException(status_code=422, detail="Image text could not be read. Confirm Tesseract OCR is installed, or enter the details manually.") from exc
    if not text:
        raise HTTPException(status_code=422, detail="No readable text was found in this image. Enter the details manually.")
    warnings.append("OCR suggestions can be inaccurate; compare every field with the original document.")
    return text, warnings


@router.post("/extract")
async def extract_document(
    document_type: str = Form(..., pattern="^(invoice|quote)$"),
    file: UploadFile = File(...),
):
    filename = Path(file.filename or "document").name
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Choose a PDF, PNG or JPG document.")
    data = await file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="Documents are limited to 10 MB.")
    if not data:
        raise HTTPException(status_code=400, detail="The selected file is empty.")

    text, warnings = await _read_text(file, data, suffix)
    return {
        "filename": filename,
        "document_type": document_type,
        "source_text": text[:30000],
        "suggested_fields": suggest_fields(text, document_type),
        "warnings": warnings,
        "requires_human_review": True,
        "stored": False,
    }
