"""Machine-generated files: the rules marked `generated = "skip"` in rules.toml do not look at them.

A file is generated when the comment block at its top (before the first line of code, within the first HEADER_LINES
lines) carries `@generated` or states that the file was generated (`FILE_GENERATED`). A ban on hand edits
alone is a K2 finding, not a marker, and a mention of generated data is not a statement about the file.
A Payload CMS migration is recognised by its path: `migrations/<8 digits>_<6 digits>_<name>.ts` that imports from
`@payloadcms/`, its `.json` snapshot, and `migrations/index.ts` whose imports are only those migrations.
"""
from __future__ import annotations

import re

HEADER_LINES = 10
AT_GENERATED = re.compile(r"(?<![\w@])@generated\b")
FILE_GENERATED = re.compile(
    r"\bthis\s+(?:file|code|module)\s+(?:is|was|has\s+been)\s+(?:auto(?:matically)?[- ]?)?generated\b"
    r"|(?:^|[.!?]\s)\s*(?:code\s+)?generated\s+(?:by|from|with)\b"
    r"|\bauto(?:matically)?[- ]generated\s+(?:file|code)\b", re.I)
COMMENT_START = ("//", "#", "--", "/*")
MIGRATION = re.compile(r"(?:^|/)migrations/\d{8}_\d{6}_[^/]+\.(ts|json)$")
MIGRATION_INDEX = re.compile(r"(?:^|/)migrations/index\.ts$")
PAYLOAD_IMPORT = re.compile(r"""\bfrom\s+['"]@payloadcms/""")
IMPORT_SOURCE = re.compile(r"""^\s*import\b[^;'"]*?\bfrom\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]""", re.M)
MIGRATION_SOURCE = re.compile(r"\./\d{8}_\d{6}_[\w-]+")


def _strip(line: str) -> str:
    line = line.strip()
    for mark in ("/**", "/*", "//", "#", "--", "*"):
        if line.startswith(mark):
            line = line[len(mark):]
            break
    return line.removesuffix("*/").strip()


def header(text: str) -> list[str]:
    """Comment lines at the top of the file, without comment marks, up to the first line of code."""
    out: list[str] = []
    in_block = False
    for index, line in enumerate(text.split("\n")[:HEADER_LINES]):
        stripped = line.strip()
        if in_block:
            out.append(_strip(stripped))
            in_block = "*/" not in stripped
            if not in_block and stripped.split("*/", 1)[1].strip():
                break
        elif not stripped or (index == 0 and stripped.startswith("#!")):
            continue
        elif stripped.startswith(COMMENT_START):
            out.append(_strip(stripped))
            in_block = stripped.startswith("/*") and "*/" not in stripped[2:]
            if stripped.startswith("/*") and not in_block and stripped.split("*/", 1)[1].strip():
                break
        else:
            break
    return out


def _header_reason(text: str) -> str | None:
    lines = header(text)
    if any(AT_GENERATED.search(line) for line in lines):
        return "header @generated"
    if any(FILE_GENERATED.search(line) for line in lines):
        return "header says the file was generated"
    return None


def _migrations_index(text: str) -> bool:
    sources = [a or b for a, b in IMPORT_SOURCE.findall(text)]
    return bool(sources) and all(MIGRATION_SOURCE.fullmatch(source) for source in sources)


def reason(path: str, text: str) -> str | None:
    """Why the file counts as generated, or None when it is written by hand."""
    found = MIGRATION.search(path)
    if found and (found.group(1) == "json" or PAYLOAD_IMPORT.search(text)):
        return "Payload migration"
    if MIGRATION_INDEX.search(path) and _migrations_index(text):
        return "Payload migrations index"
    return _header_reason(text)
