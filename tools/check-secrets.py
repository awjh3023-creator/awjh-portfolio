#!/usr/bin/env python3
"""Offline, finite-pattern secret checks; results never include matched values.

Default: scan Git-tracked working files. --staged: scan all stage-0 index blobs.
This is a useful preflight, not a guarantee that every possible secret is found.
Exit codes: 0 clean, 1 findings, 2 unreadable files or unavailable Git/index.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import re
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BLOCK_SIZE = 1024 * 1024
OVERLAP = 16 * 1024
KEY_NAMES = r"(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|dify[_-]?api[_-]?key|openai[_-]?api[_-]?key|github[_-]?token|aws[_-]?secret[_-]?access[_-]?key|tencent[_-]?secret[_-]?key)"
PATTERNS = [
    ("dify-key", re.compile(r"\bapp-[A-Za-z0-9]{16,256}\b")),
    ("github-key", re.compile(r"\b(?:ghp_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{22,255})\b")),
    ("openai-key", re.compile(r"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,512}\b")),
    ("aws-access-key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("tencent-access-key", re.compile(r"\bAKID[A-Za-z0-9]{16,128}\b")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{8,4096}\b")),
    ("private-key", re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----")),
    ("url-password", re.compile(r"\b[a-z][a-z0-9+.-]*://[^\s/:@]{1,256}:([^\s/@]{1,4096})@", re.I)),
    ("credential-literal", re.compile(r"\b" + KEY_NAMES + r"\b[\"']?\s*[:=]\s*([\"'`])((?:(?!\1)[^\r\n]){1,4096})\1", re.I)),
    ("credential-literal", re.compile(r"(?m)^[ \t]*(?:export[ \t]+)?" + KEY_NAMES + r"[ \t]*=[ \t]*([^\s\"'#]{1,4096})", re.I)),
]
PATTERN_MARKERS = {
    "dify-key": ("app-",), "github-key": ("ghp_", "github_pat_"),
    "openai-key": ("sk-",), "aws-access-key": ("AKIA",),
    "tencent-access-key": ("AKID",), "jwt": ("eyJ",),
    "private-key": ("-----BEGIN ",), "url-password": ("://",),
    "credential-literal": ("password", "passwd", "pwd", "secret", "key", "token"),
}


def placeholder(value: str) -> bool:
    value = value.strip()
    lowered = value.lower()
    if not value:
        return True
    if re.fullmatch(r"\$\{[^{}\r\n]+\}|\{\{[^{}\r\n]+\}\}|\$[A-Z][A-Z0-9_]*|%[A-Z][A-Z0-9_]*%", value):
        return True
    if re.fullmatch(r"<(?:YOUR[_ -]|REPLACE[_ -]|INSERT[_ -]|EXAMPLE[_ -])[A-Z][A-Z0-9_ -]*>|\[(?:YOUR[_ -]|REPLACE[_ -]|INSERT[_ -]|EXAMPLE[_ -])[A-Z][A-Z0-9_ -]*\]", value, re.I):
        return True
    if lowered in {"none", "null", "undefined", "false", "true", "password", "secret", "token", "example", "changeme", "change-me", "placeholder", "todo", "redacted", "not-set", "disabled"}:
        return True
    if re.fullmatch(r"(?:process\.env\.|env\.)[A-Za-z_][A-Za-z0-9_]*|os\.environ\[[\"'][A-Za-z_][A-Za-z0-9_]*[\"']\]", value):
        return True
    if lowered.startswith(("your_", "your-", "replace_", "replace-", "insert_", "insert-")):
        return True
    if lowered.endswith(("_here", "-here")) or re.fullmatch(r"[xX*._-]{3,}", value):
        return True
    return False


def credential_filename(name: str) -> bool:
    base = Path(name).name.lower()
    if base.endswith((".example", ".sample", ".template", ".dist")):
        return False
    return bool(re.search(r"(?:^|[._-])env(?:[._-].*)?$", base)) or Path(base).suffix in {".pem", ".key", ".p12", ".pfx"}


def scan_stream(path: str, stream) -> list[dict]:
    found = set()
    if credential_filename(path):
        found.add((0, "credential-filename"))
    carry = ""
    line = 1
    for block in iter(lambda: stream.read(BLOCK_SIZE), b""):
        # Latin-1 preserves byte offsets and ASCII markers even inside binary assets.
        decoded = block.decode("latin-1")
        window = carry + decoded
        first_line = line - carry.count("\n")
        lowered_window = None
        for category, pattern in PATTERNS:
            # Cheap substring gates keep large media scans practical. They only
            # skip a regex when a necessary literal marker is absent.
            if category == "credential-literal":
                if lowered_window is None:
                    lowered_window = window.lower()
                candidate_window = lowered_window
            else:
                candidate_window = window
            if not any(marker in candidate_window for marker in PATTERN_MARKERS[category]):
                continue
            for match in pattern.finditer(window):
                if category == "credential-literal":
                    value = match.group(2) if pattern.groups == 2 else match.group(1)
                    if placeholder(value):
                        continue
                elif category == "url-password" and placeholder(match.group(1)):
                    continue
                elif category == "jwt":
                    try:
                        header = match.group().split(".", 1)[0]
                        payload = json.loads(base64.urlsafe_b64decode(header + "=" * (-len(header) % 4)))
                        if not isinstance(payload, dict) or not isinstance(payload.get("alg"), str):
                            continue
                    except (ValueError, UnicodeError, json.JSONDecodeError):
                        continue
                elif placeholder(match.group()):
                    continue
                found.add((first_line + window.count("\n", 0, match.start()), category))
        line += decoded.count("\n")
        carry = window[-OVERLAP:]
    return [{"path": path, "line": line_number, "class": category} for line_number, category in sorted(found)]


def git_bytes(root: Path, *args: str) -> bytes:
    result = subprocess.run(["git", "-C", str(root), *args], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=False)
    if result.returncode:
        raise OSError("git-command-failed")
    return result.stdout


def scan(root: Path = REPO, staged: bool = False) -> dict:
    report = {
        "ok": False, "mode": "index-blobs" if staged else "tracked-working-files",
        "scope": "finite credential patterns and filenames; not a complete secret guarantee",
        "scanned_files": 0, "findings": [], "errors": [],
    }
    try:
        if staged:
            entries = []
            for entry in git_bytes(root, "ls-files", "--stage", "-z").split(b"\0"):
                if not entry:
                    continue
                metadata, raw_path = entry.split(b"\t", 1)
                mode, object_id, stage = metadata.split()
                path = os.fsdecode(raw_path)
                if stage != b"0" or mode == b"160000":
                    report["errors"].append({"path": path, "line": 0, "class": "unsupported-or-unmerged-index-entry"})
                    continue
                entries.append((path, object_id.decode("ascii")))
        else:
            entries = [(os.fsdecode(raw_path), None) for raw_path in git_bytes(root, "ls-files", "-z").split(b"\0") if raw_path]
        for name, object_id in entries:
            try:
                if staged:
                    process = subprocess.Popen(["git", "-C", str(root), "cat-file", "blob", object_id], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
                    try:
                        report["findings"].extend(scan_stream(name, process.stdout))
                    finally:
                        process.stdout.close()
                    if process.wait():
                        raise OSError("index-blob-unavailable")
                else:
                    path = root / name
                    if path.is_symlink():
                        report["findings"].extend(scan_stream(name, io.BytesIO(os.fsencode(os.readlink(path)))))
                    else:
                        if not path.resolve().is_relative_to(root.resolve()):
                            raise OSError("tracked-path-outside-repository")
                        with path.open("rb") as stream:
                            report["findings"].extend(scan_stream(name, stream))
                report["scanned_files"] += 1
            except (OSError, ValueError):
                report["errors"].append({"path": name, "line": 0, "class": "unreadable-file-or-index-blob"})
    except (OSError, ValueError):
        report["errors"].append({"path": ".", "line": 0, "class": "git-index-unavailable"})
    report["findings"].sort(key=lambda item: (item["path"], item["line"], item["class"]))
    report["ok"] = not report["findings"] and not report["errors"]
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staged", action="store_true", help="scan Git index blobs, including content different from the working tree")
    args = parser.parse_args()
    report = scan(staged=args.staged)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 2 if report["errors"] else 1 if report["findings"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
