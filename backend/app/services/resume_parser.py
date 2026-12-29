"""Safe text extraction utilities for PDF, DOCX, and TXT resumes."""

from __future__ import annotations

import io
import os
import zipfile

from defusedxml import ElementTree as DefusedET

from app.models.enums import ExtractionStatus

MAX_EXTRACTED_CHARS = 50_000
MAX_DOCX_XML_BYTES = 5 * 1024 * 1024
MAX_DOCX_COMPRESSION_RATIO = 100


def _extract_pdf_text(data: bytes) -> tuple[str, ExtractionStatus]:
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            return "", ExtractionStatus.FAILED
        pages: list[str] = []
        for page in reader.pages[:50]:
            text = page.extract_text() or ""
            if text.strip():
                pages.append(text.strip())
        combined = "\n\n".join(pages).strip()
        if not combined:
            return "", ExtractionStatus.PARTIAL
        return combined[:MAX_EXTRACTED_CHARS], ExtractionStatus.COMPLETED
    except Exception:
        return "", ExtractionStatus.FAILED


def _extract_docx_text(data: bytes) -> tuple[str, ExtractionStatus]:
    try:
        with zipfile.ZipFile(io.BytesIO(data), mode="r") as zf:
            if "word/document.xml" not in zf.namelist():
                return "", ExtractionStatus.FAILED
            info = zf.getinfo("word/document.xml")
            if info.flag_bits & 0x1:
                return "", ExtractionStatus.FAILED
            if info.file_size < 0 or info.compress_size < 0:
                return "", ExtractionStatus.FAILED
            if info.file_size > MAX_DOCX_XML_BYTES:
                return "", ExtractionStatus.FAILED
            if info.compress_size == 0 and info.file_size > 0:
                return "", ExtractionStatus.FAILED
            if info.compress_size > 0 and (info.file_size / info.compress_size) > MAX_DOCX_COMPRESSION_RATIO:
                return "", ExtractionStatus.FAILED
            # Read bounded bytes from the stream instead of trusting ZIP header sizes alone.
            with zf.open(info, mode="r") as xml_stream:
                xml_bytes = xml_stream.read(MAX_DOCX_XML_BYTES + 1)
            if len(xml_bytes) > MAX_DOCX_XML_BYTES:
                return "", ExtractionStatus.FAILED
        # Reject DTDs, entity declarations, and external references across all XML encodings
        # (UTF-8, UTF-16, UTF-32, etc.) using defusedxml.
        root = DefusedET.fromstring(
            xml_bytes,
            forbid_dtd=True,
            forbid_entities=True,
            forbid_external=True,
        )
        ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
        paragraphs: list[str] = []
        for para in root.findall(".//w:p", ns):
            texts = [t.text for t in para.findall(".//w:t", ns) if t.text]
            line = "".join(texts).strip()
            if line:
                paragraphs.append(line)
        combined = "\n".join(paragraphs).strip()
        if not combined:
            return "", ExtractionStatus.PARTIAL
        return combined[:MAX_EXTRACTED_CHARS], ExtractionStatus.COMPLETED
    except Exception:
        return "", ExtractionStatus.FAILED


def _extract_plain_text(data: bytes) -> tuple[str, ExtractionStatus]:
    try:
        text = data.decode("utf-8", errors="ignore").strip()
        if not text:
            return "", ExtractionStatus.PARTIAL
        return text[:MAX_EXTRACTED_CHARS], ExtractionStatus.COMPLETED
    except Exception:
        return "", ExtractionStatus.FAILED


def extract_resume_text(filename: str, data: bytes) -> tuple[str | None, ExtractionStatus]:
    """Extract normalized plaintext from an uploaded resume file."""
    _, ext = os.path.splitext(filename.lower())
    if ext == ".pdf":
        text, status = _extract_pdf_text(data)
    elif ext == ".docx":
        text, status = _extract_docx_text(data)
    elif ext == ".txt":
        text, status = _extract_plain_text(data)
    else:
        return None, ExtractionStatus.FAILED
    return (text or None), status
