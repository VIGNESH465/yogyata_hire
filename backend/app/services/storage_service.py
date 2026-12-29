"""Safe local file storage service for resumes and project archives."""

from __future__ import annotations

import hashlib
import logging
import os
import re
from dataclasses import dataclass
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import Settings
from app.services.exceptions import FileValidationError

logger = logging.getLogger(__name__)

ALLOWED_RESUME_EXTENSIONS: frozenset[str] = frozenset({".pdf", ".docx", ".txt"})
ALLOWED_RESUME_MIME_TYPES: frozenset[str] = frozenset(
    {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
        "application/octet-stream",  # Some browsers/clients omit specific MIME
    }
)

ALLOWED_PROJECT_EXTENSIONS: frozenset[str] = frozenset({".zip"})
ALLOWED_PROJECT_MIME_TYPES: frozenset[str] = frozenset(
    {
        "application/zip",
        "application/x-zip-compressed",
        "application/octet-stream",
    }
)

_FILENAME_CLEAN_RE = re.compile(r"[^A-Za-z0-9._-]+")


@dataclass(frozen=True)
class StoredFileInfo:
    """Metadata returned after safely writing an uploaded file to disk."""

    original_filename: str
    stored_filename: str
    storage_key: str
    content_type: str
    file_size_bytes: int
    sha256_hash: str


def sanitize_original_filename(filename: str | None, fallback: str = "upload") -> str:
    """Strip directory components and unsafe characters from user-supplied filenames."""
    base = os.path.basename((filename or "").replace("\\", "/")).strip()
    if not base:
        base = fallback
    cleaned = _FILENAME_CLEAN_RE.sub("_", base).strip("._")
    if not cleaned:
        cleaned = fallback
    return cleaned[:200]


def _resolve_storage_root(settings: Settings) -> Path:
    root = Path(settings.upload_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def resolve_safe_path(settings: Settings, storage_key: str) -> Path:
    """Resolve a storage key strictly inside ``settings.upload_dir``."""
    root = _resolve_storage_root(settings)
    if not storage_key or "\x00" in storage_key:
        raise FileValidationError("Invalid storage key.")
    normalized = storage_key.replace("\\", "/").lstrip("/")
    target = (root / normalized).resolve()
    try:
        target.relative_to(root)
    except ValueError as exc:
        raise FileValidationError("Invalid storage path.") from exc
    return target


async def read_upload_with_limit(upload: UploadFile, max_bytes: int) -> bytes:
    """Read an uploaded file incrementally while enforcing a hard size cap."""
    chunks: list[bytes] = []
    total = 0
    chunk_size = 64 * 1024
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise FileValidationError(
                f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB."
            )
        chunks.append(chunk)
    if total == 0:
        raise FileValidationError("Uploaded file is empty.")
    return b"".join(chunks)


def validate_resume_file(filename: str, content_type: str | None, data: bytes) -> tuple[str, str]:
    """Validate resume extension, MIME type, and file signature (magic bytes)."""
    safe_name = sanitize_original_filename(filename, fallback="resume")
    _, ext = os.path.splitext(safe_name.lower())
    if ext not in ALLOWED_RESUME_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_RESUME_EXTENSIONS))
        raise FileValidationError(f"Unsupported resume file type. Allowed: {allowed}.")

    mime = (content_type or "application/octet-stream").split(";")[0].strip().lower()
    if mime not in ALLOWED_RESUME_MIME_TYPES:
        raise FileValidationError(f"Unsupported resume MIME type: {mime}.")

    if ext == ".pdf" and not data.startswith(b"%PDF-"):
        raise FileValidationError("Uploaded PDF file does not have a valid PDF signature.")
    if ext == ".docx" and not data.startswith(b"PK\x03\x04"):
        raise FileValidationError("Uploaded DOCX file does not have a valid DOCX archive header.")
    if ext == ".txt" and b"\x00" in data[:4096]:
        raise FileValidationError("Uploaded TXT resume appears to be binary.")

    canonical_mime = {
        ".pdf": "application/pdf",
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".txt": "text/plain",
    }[ext]
    return safe_name, canonical_mime


def validate_project_zip_file(filename: str, content_type: str | None, data: bytes) -> tuple[str, str]:
    """Validate project submission archive extension, MIME type, and ZIP magic bytes."""
    safe_name = sanitize_original_filename(filename, fallback="project.zip")
    _, ext = os.path.splitext(safe_name.lower())
    if ext not in ALLOWED_PROJECT_EXTENSIONS:
        raise FileValidationError("Only .zip archives are accepted for project submissions.")

    mime = (content_type or "application/octet-stream").split(";")[0].strip().lower()
    if mime not in ALLOWED_PROJECT_MIME_TYPES:
        raise FileValidationError(f"Unsupported archive MIME type: {mime}.")

    if len(data) < 4 or data[:4] not in {b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"}:
        raise FileValidationError("Uploaded file is not a valid ZIP archive.")

    return safe_name, "application/zip"


def save_bytes(
    settings: Settings,
    *,
    category: str,
    owner_id: str,
    original_filename: str,
    content_type: str,
    data: bytes,
) -> StoredFileInfo:
    """Persist validated file bytes under an isolated UUID filename."""
    safe_category = re.sub(r"[^a-z0-9_-]", "", category.lower()) or "files"
    safe_owner = re.sub(r"[^a-zA-Z0-9_-]", "", owner_id) or "unknown"
    _, ext = os.path.splitext(original_filename.lower())
    stored_filename = f"{uuid4().hex}{ext}"
    storage_key = f"{safe_category}/{safe_owner}/{stored_filename}"

    target = resolve_safe_path(settings, storage_key)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)

    return StoredFileInfo(
        original_filename=original_filename,
        stored_filename=stored_filename,
        storage_key=storage_key,
        content_type=content_type,
        file_size_bytes=len(data),
        sha256_hash=hashlib.sha256(data).hexdigest(),
    )


def read_stored_bytes(settings: Settings, storage_key: str) -> bytes:
    """Read a stored file's bytes after validating containment within upload_dir."""
    target = resolve_safe_path(settings, storage_key)
    if not target.is_file():
        raise FileNotFoundError("Stored file not found.")
    return target.read_bytes()


def delete_stored_file(settings: Settings, storage_key: str) -> None:
    """Delete a stored file safely if it exists."""
    try:
        target = resolve_safe_path(settings, storage_key)
    except FileValidationError:
        return
    if target.is_file():
        try:
            target.unlink()
        except OSError as exc:
            logger.warning("Failed to delete stored file (%s).", type(exc).__name__)
