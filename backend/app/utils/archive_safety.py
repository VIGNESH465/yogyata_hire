"""Safe, non-executing ZIP archive inspection utilities.

Protects against path traversal, symlinks, encrypted archives, duplicate entries,
nested archives, zip bombs (including spoofed metadata headers), and accidental
leakage of secret files. Files are never extracted to disk and candidate code is
never executed.

Note: This utility does NOT perform antivirus or malware scanning.
"""

from __future__ import annotations

import io
import os
import posixpath
import stat
import zipfile
import zlib
from dataclasses import dataclass, field
from pathlib import PurePosixPath, PureWindowsPath

from app.services.exceptions import FileValidationError

TEXT_EXTENSIONS: frozenset[str] = frozenset(
    {
        ".py",
        ".js",
        ".jsx",
        ".ts",
        ".tsx",
        ".java",
        ".kt",
        ".go",
        ".rs",
        ".c",
        ".cpp",
        ".h",
        ".hpp",
        ".cs",
        ".rb",
        ".php",
        ".sql",
        ".html",
        ".css",
        ".scss",
        ".json",
        ".yaml",
        ".yml",
        ".toml",
        ".xml",
        ".md",
        ".txt",
        ".ini",
        ".cfg",
        ".sh",
    }
)

SENSITIVE_FILENAME_PATTERNS: frozenset[str] = frozenset(
    {
        ".env",
        ".env.local",
        ".env.production",
        ".env.development",
        "id_rsa",
        "id_dsa",
        "id_ed25519",
        "credentials.json",
        "secrets.json",
        "secrets.yaml",
        "secrets.yml",
    }
)

SENSITIVE_EXTENSIONS: frozenset[str] = frozenset(
    {".pem", ".key", ".pfx", ".p12", ".jks", ".keystore"}
)

NESTED_ARCHIVE_EXTENSIONS: frozenset[str] = frozenset(
    {".zip", ".tar", ".gz", ".tgz", ".bz2", ".xz", ".7z", ".rar", ".cab"}
)

_DECOMPRESS_CHUNK_SIZE = 64 * 1024
_SIGNATURE_PEEK_BYTES = 264
_NESTED_ARCHIVE_SIGNATURES: tuple[tuple[bytes, str], ...] = (
    (b"PK\x03\x04", "ZIP"),
    (b"PK\x05\x06", "ZIP"),
    (b"PK\x07\x08", "ZIP"),
    (b"\x1f\x8b", "GZIP"),
    (b"\xfd7zXZ\x00", "XZ"),
    (b"7z\xbc\xaf\x27\x1c", "7Z"),
    (b"Rar!\x1a\x07", "RAR"),
)
_BZIP2_MAGIC_RE_HEADER = b"\x31\x41\x59\x26\x53\x59"


def _detect_nested_archive_signature(head: bytes) -> str | None:
    """Detect embedded archive formats from magic bytes regardless of extension."""
    for sig, label in _NESTED_ARCHIVE_SIGNATURES:
        if head.startswith(sig):
            return label
    if len(head) >= 10 and head[:3] == b"BZh" and head[3:4] in b"123456789" and head[4:10] == _BZIP2_MAGIC_RE_HEADER:
        return "BZIP2"
    if len(head) >= 262 and head[257:262] == b"ustar":
        return "TAR"
    return None


@dataclass
class ArchiveInspectionResult:
    """Metadata safely gathered from inspecting a ZIP archive in memory."""

    file_count: int
    directory_count: int
    total_compressed_bytes: int
    total_uncompressed_bytes: int
    files: list[str] = field(default_factory=list)
    extension_counts: dict[str, int] = field(default_factory=dict)
    manifest_truncated: bool = False
    warnings: list[str] = field(default_factory=list)


def _is_unsafe_archive_path(raw_name: str) -> bool:
    if "\x00" in raw_name:
        return True
    normalized = raw_name.replace("\\", "/")
    if normalized.startswith("/") or normalized.startswith("~"):
        return True
    win_path = PureWindowsPath(raw_name)
    if win_path.drive or win_path.is_absolute():
        return True
    posix_path = PurePosixPath(normalized)
    if posix_path.is_absolute():
        return True
    if ".." in posix_path.parts:
        return True
    cleaned = posixpath.normpath(normalized)
    if cleaned == ".." or cleaned.startswith("../") or cleaned.startswith("/"):
        return True
    return False


def _is_symlink(info: zipfile.ZipInfo) -> bool:
    # Unix file mode occupies upper 16 bits of external_attr.
    mode = (info.external_attr >> 16) & 0xFFFF
    return stat.S_ISLNK(mode)


def _is_sensitive_path(path_str: str) -> bool:
    name = os.path.basename(path_str.replace("\\", "/")).lower()
    if name in SENSITIVE_FILENAME_PATTERNS or name.startswith(".env."):
        return True
    _, ext = os.path.splitext(name)
    return ext in SENSITIVE_EXTENSIONS


def _is_nested_archive(path_str: str) -> bool:
    name = os.path.basename(path_str.replace("\\", "/")).lower()
    _, ext = os.path.splitext(name)
    return ext in NESTED_ARCHIVE_EXTENSIONS


def _measure_actual_uncompressed_size(
    zf: zipfile.ZipFile,
    info: zipfile.ZipInfo,
    *,
    max_single_file_bytes: int,
    remaining_total_bytes: int,
    max_compression_ratio: int,
) -> int:
    """Stream-decompress an entry strictly in memory to verify actual byte counts."""
    allowed_bytes = min(max_single_file_bytes, remaining_total_bytes)
    actual_size = 0
    head_buf = bytearray()
    sig_checked = False
    try:
        with zf.open(info, mode="r") as fp:
            while True:
                read_limit = min(_DECOMPRESS_CHUNK_SIZE, allowed_bytes - actual_size + 1)
                chunk = fp.read(read_limit)
                if not chunk:
                    break
                actual_size += len(chunk)
                if actual_size > max_single_file_bytes:
                    raise FileValidationError(
                        f"Archive entry exceeds single-file size limit "
                        f"({max_single_file_bytes // (1024 * 1024)} MB)."
                    )
                if actual_size > remaining_total_bytes:
                    raise FileValidationError(
                        "ZIP archive actual uncompressed size exceeds total allowed limit."
                    )
                if not sig_checked:
                    needed = _SIGNATURE_PEEK_BYTES - len(head_buf)
                    if needed > 0:
                        head_buf.extend(chunk[:needed])
                    if len(head_buf) >= _SIGNATURE_PEEK_BYTES:
                        fmt = _detect_nested_archive_signature(bytes(head_buf))
                        if fmt is not None:
                            raise FileValidationError(
                                f"Nested {fmt} archive detected inside project submission: {info.filename}"
                            )
                        sig_checked = True
                if info.compress_size == 0 and actual_size > 0:
                    raise FileValidationError(
                        "ZIP archive contains suspicious compression metadata."
                    )
                if (
                    info.compress_size > 0
                    and (actual_size / info.compress_size) > max_compression_ratio
                ):
                    raise FileValidationError(
                        "ZIP archive rejected due to excessive actual compression ratio "
                        "(potential zip bomb)."
                    )
        if not sig_checked and head_buf:
            fmt = _detect_nested_archive_signature(bytes(head_buf))
            if fmt is not None:
                raise FileValidationError(
                    f"Nested {fmt} archive detected inside project submission: {info.filename}"
                )
    except FileValidationError:
        raise
    except (zipfile.BadZipFile, zlib.error, RuntimeError, EOFError, OSError, NotImplementedError) as exc:
        raise FileValidationError(
            "ZIP archive entry is corrupted, unsupported, or unreadable."
        ) from exc

    return actual_size


def inspect_zip_bytes(
    data: bytes,
    *,
    max_entries: int = 500,
    max_uncompressed_bytes: int = 50 * 1024 * 1024,
    max_single_file_bytes: int = 10 * 1024 * 1024,
    max_compression_ratio: int = 100,
    max_manifest_files: int = 200,
) -> ArchiveInspectionResult:
    """Validate and inspect ZIP archive bytes without extracting to disk."""
    if len(data) < 4 or data[:4] not in {b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"}:
        raise FileValidationError("Uploaded file is not a valid ZIP archive.")

    try:
        zf = zipfile.ZipFile(io.BytesIO(data), mode="r")
    except (zipfile.BadZipFile, OSError, ValueError) as exc:
        raise FileValidationError("Uploaded ZIP archive is corrupted or unreadable.") from exc

    with zf:
        infos = zf.infolist()
        if not infos:
            raise FileValidationError("ZIP archive is empty.")
        if len(infos) > max_entries:
            raise FileValidationError(
                f"ZIP archive contains too many entries (limit: {max_entries})."
            )

        file_count = 0
        directory_count = 0
        total_compressed = 0
        total_uncompressed = 0
        files: list[str] = []
        ext_counts: dict[str, int] = {}
        warnings: list[str] = []
        seen_paths: set[str] = set()

        for info in infos:
            if _is_unsafe_archive_path(info.filename):
                raise FileValidationError(
                    "ZIP archive contains an unsafe path (path traversal or absolute path detected)."
                )
            if _is_symlink(info):
                raise FileValidationError("ZIP archive must not contain symbolic links.")
            if info.flag_bits & 0x1:
                raise FileValidationError("Encrypted ZIP archives are not permitted.")

            normalized = posixpath.normpath(info.filename.replace("\\", "/"))
            if info.is_dir():
                directory_count += 1
                continue

            canonical_key = normalized.lower()
            if canonical_key in seen_paths:
                raise FileValidationError(
                    f"ZIP archive contains duplicate entry name: {normalized}"
                )
            seen_paths.add(canonical_key)

            if _is_nested_archive(normalized):
                raise FileValidationError(
                    f"Nested archives are not permitted inside project submissions: {normalized}"
                )

            if info.file_size < 0 or info.compress_size < 0:
                raise FileValidationError("ZIP archive contains invalid entry sizes.")
            if info.file_size > max_single_file_bytes:
                raise FileValidationError(
                    f"Archive entry exceeds single-file size limit "
                    f"({max_single_file_bytes // (1024 * 1024)} MB)."
                )
            if info.compress_size == 0 and info.file_size > 0:
                raise FileValidationError("ZIP archive contains suspicious compression metadata.")
            if (
                info.compress_size > 0
                and (info.file_size / info.compress_size) > max_compression_ratio
            ):
                raise FileValidationError(
                    "ZIP archive rejected due to excessive compression ratio (potential zip bomb)."
                )

            remaining_total = max_uncompressed_bytes - total_uncompressed
            actual_size = _measure_actual_uncompressed_size(
                zf,
                info,
                max_single_file_bytes=max_single_file_bytes,
                remaining_total_bytes=remaining_total,
                max_compression_ratio=max_compression_ratio,
            )

            total_compressed += info.compress_size
            total_uncompressed += actual_size
            if total_uncompressed > max_uncompressed_bytes:
                raise FileValidationError(
                    f"ZIP archive uncompressed size exceeds limit "
                    f"({max_uncompressed_bytes // (1024 * 1024)} MB)."
                )

            file_count += 1
            if len(files) < max_manifest_files:
                files.append(normalized)
            _, ext = os.path.splitext(normalized.lower())
            ext_key = ext or "(no_ext)"
            ext_counts[ext_key] = ext_counts.get(ext_key, 0) + 1
            if _is_sensitive_path(normalized):
                warnings.append(f"Sensitive file detected and excluded from review: {normalized}")

        if file_count == 0:
            raise FileValidationError("ZIP archive contains no files.")

        return ArchiveInspectionResult(
            file_count=file_count,
            directory_count=directory_count,
            total_compressed_bytes=total_compressed,
            total_uncompressed_bytes=total_uncompressed,
            files=files,
            extension_counts=ext_counts,
            manifest_truncated=file_count > max_manifest_files,
            warnings=warnings[:20],
        )


def read_safe_text_snippets_from_zip(
    data: bytes,
    *,
    max_files: int = 12,
    max_bytes_per_file: int = 6_000,
    max_total_bytes: int = 40_000,
    max_entries: int = 500,
    max_uncompressed_bytes: int = 50 * 1024 * 1024,
    max_single_file_bytes: int = 10 * 1024 * 1024,
    max_compression_ratio: int = 100,
) -> list[dict[str, str]]:
    """Read bounded UTF-8 text snippets from safe source/doc files inside a ZIP.

    Always validates the archive with ``inspect_zip_bytes`` first so standalone
    callers cannot bypass path, symlink, encryption, zip-bomb, or nested-archive
    checks. Never extracts files to disk or executes anything.
    """
    inspect_zip_bytes(
        data,
        max_entries=max_entries,
        max_uncompressed_bytes=max_uncompressed_bytes,
        max_single_file_bytes=max_single_file_bytes,
        max_compression_ratio=max_compression_ratio,
    )
    snippets: list[dict[str, str]] = []
    total_read = 0
    skip_dirs = {"node_modules", ".git", "__pycache__", ".venv", "venv", "dist", "build"}

    with zipfile.ZipFile(io.BytesIO(data), mode="r") as zf:
        candidates: list[zipfile.ZipInfo] = []
        for info in zf.infolist():
            if info.is_dir() or _is_unsafe_archive_path(info.filename) or _is_symlink(info):
                continue
            normalized = posixpath.normpath(info.filename.replace("\\", "/"))
            parts = {p.lower() for p in PurePosixPath(normalized).parts[:-1]}
            if parts & skip_dirs:
                continue
            if _is_sensitive_path(normalized) or _is_nested_archive(normalized):
                continue
            _, ext = os.path.splitext(normalized.lower())
            base = os.path.basename(normalized).lower()
            if ext in TEXT_EXTENSIONS or base in {"readme", "dockerfile", "makefile"}:
                candidates.append(info)

        # Prioritize README and smaller source/config files first.
        def _priority(item: zipfile.ZipInfo) -> tuple[int, int]:
            name = os.path.basename(item.filename).lower()
            if name.startswith("readme"):
                return (0, item.file_size)
            if name in {"requirements.txt", "package.json", "pyproject.toml", "dockerfile"}:
                return (1, item.file_size)
            return (2, item.file_size)

        candidates.sort(key=_priority)

        for info in candidates:
            if len(snippets) >= max_files or total_read >= max_total_bytes:
                break
            remaining = min(max_bytes_per_file, max_total_bytes - total_read)
            if remaining <= 0:
                break
            with zf.open(info, mode="r") as fp:
                raw = fp.read(remaining + 1)
            truncated = len(raw) > remaining
            if truncated:
                raw = raw[:remaining]
            if b"\x00" in raw:
                continue
            text = raw.decode("utf-8", errors="ignore").strip()
            if not text:
                continue
            if truncated:
                text += "\n... [truncated]"
            snippets.append({"path": posixpath.normpath(info.filename.replace("\\", "/")), "content": text})
            total_read += len(raw)

    return snippets
