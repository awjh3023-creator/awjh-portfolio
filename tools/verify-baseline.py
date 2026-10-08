#!/usr/bin/env python3
"""Verify the 204-file 2026-10-08 production baseline, not future revisions."""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from pathlib import Path

from preview import MEDIA_HANDLER, REPO, SITE, load_media_manifest, public_file, public_relative_path

BASELINE = REPO / "baseline" / "hero-type-grid-20261008.sha256.json"
EXPECTED_FILES = 204
BUFFER_SIZE = 1024 * 1024
WINDOWS_RESERVED = re.compile(r"^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)", re.I)


def digest_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(BUFFER_SIZE), b""):
            digest.update(block)
    return digest.hexdigest()


def windows_path_issues(paths: list[str]) -> list[dict]:
    issues = []
    # Include every parent, so Foo/a + foo/b is caught even without duplicate files.
    seen = {}
    for name in sorted(paths):
        prefix = []
        for part in name.split("/"):
            prefix.append(part)
            original = "/".join(prefix)
            canonical = "/".join(unicodedata.normalize("NFC", p).rstrip(" .").casefold() for p in prefix)
            if canonical in seen and seen[canonical] != original:
                issues.append({"path": original, "class": "windows-case-collision", "other_path": seen[canonical]})
            else:
                seen[canonical] = original
            if WINDOWS_RESERVED.match(part) or re.search(r'[<>:"\\|?*\x00-\x1f]', part) or part.rstrip(" .") != part:
                issues.append({"path": original, "class": "windows-invalid-name"})
    return [json.loads(item) for item in sorted({json.dumps(item, sort_keys=True) for item in issues})]


def verify(root: Path = SITE, baseline: Path = BASELINE) -> dict:
    report = {
        "ok": False, "scope": "2026-10-08 production baseline; future edits may intentionally differ",
        "expected_files": EXPECTED_FILES, "baseline_files": 0, "actual_files": 0,
        "missing": [], "unexpected": [], "hash_mismatches": [], "path_issues": [],
        "media": [], "errors": [],
    }
    try:
        expected = json.loads(baseline.read_text(encoding="utf-8"))
        if not isinstance(expected, dict):
            raise ValueError("invalid-baseline")
        report["baseline_files"] = len(expected)
        for name, value in expected.items():
            public_relative_path(name)
            if not isinstance(value, str) or not re.fullmatch(r"[a-f0-9]{64}", value):
                raise ValueError("invalid-baseline-hash")
        if len(expected) != EXPECTED_FILES:
            report["errors"].append({"path": "baseline/" + baseline.name, "class": "baseline-file-count"})
        if not root.is_dir() or root.is_symlink():
            raise ValueError("invalid-site-root")
        actual = {}
        for path in root.rglob("*"):
            name = path.relative_to(root).as_posix()
            if path.is_symlink():
                report["path_issues"].append({"path": name, "class": "symlink"})
            if path.is_file() or path.is_symlink():
                actual[name] = path
        report["actual_files"] = len(actual)
        report["missing"] = sorted(set(expected) - set(actual))
        report["unexpected"] = sorted(set(actual) - set(expected))
        report["path_issues"].extend(windows_path_issues(list(actual)))
        for name in sorted(set(expected) & set(actual)):
            try:
                if digest_file(public_file(root, name)) != expected[name]:
                    report["hash_mismatches"].append(name)
            except (OSError, ValueError, RuntimeError):
                report["errors"].append({"path": name, "class": "unreadable-or-unsafe-file"})
        manifest = load_media_manifest(root, check_parts=False)
        for virtual_path, item in sorted(manifest.items()):
            digest = hashlib.sha256()
            total = 0
            issues = []
            for index, name in enumerate(item["parts"]):
                relative = name[1:]
                try:
                    part = public_file(root, relative)
                    part_expected = min(item["partSize"], item["bytes"] - index * item["partSize"])
                    if part.stat().st_size != part_expected:
                        issues.append({"path": relative, "class": "media-part-size"})
                    with part.open("rb") as stream:
                        for block in iter(lambda: stream.read(BUFFER_SIZE), b""):
                            digest.update(block)
                            total += len(block)
                except (OSError, ValueError, RuntimeError):
                    issues.append({"path": relative, "class": "media-part-unreadable"})
            size_ok = total == item["bytes"]
            hash_ok = digest.hexdigest() == item["sha256"]
            report["media"].append({
                "path": virtual_path, "parts": len(item["parts"]), "bytes": total,
                "size_ok": size_ok, "sha256_ok": hash_ok, "issues": issues,
            })
    except (OSError, ValueError, TypeError, RuntimeError):
        report["errors"].append({"path": "baseline/" + baseline.name if not report["baseline_files"] else MEDIA_HANDLER, "class": "invalid-or-unreadable-input"})
    report["ok"] = (
        report["baseline_files"] == EXPECTED_FILES and report["actual_files"] == EXPECTED_FILES
        and not any(report[field] for field in ("missing", "unexpected", "hash_mismatches", "path_issues", "errors"))
        and all(item["size_ok"] and item["sha256_ok"] and not item["issues"] for item in report["media"])
    )
    return report


def main() -> int:
    report = verify()
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
