#!/usr/bin/env python3
"""Static validation checks for hk-staycation (stdlib only)."""

from __future__ import annotations

import json
import os
import re
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML_FILES = ["index.html", "discovery-bay.html"]
CSS_FILES = ["assets/shared.css", "assets/index.css", "assets/discovery-bay.css"]
JS_FILES = ["assets/shared.js", "assets/index.js", "assets/discovery-bay.js", "sw.js"]
OG_MAX_BYTES = 300 * 1024


def get_jpeg_size(data: bytes) -> tuple[int, int]:
    if not data.startswith(b"\xff\xd8"):
        raise ValueError("Not a JPEG file")
    i = 2
    while i < len(data):
        while i < len(data) and data[i] != 0xFF:
            i += 1
        while i < len(data) and data[i] == 0xFF:
            i += 1
        if i >= len(data):
            break
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9) or (0xD0 <= marker <= 0xD7):
            continue
        if i + 2 > len(data):
            break
        length = struct.unpack(">H", data[i : i + 2])[0]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h, w = struct.unpack(">HH", data[i + 3 : i + 7])
            return w, h
        i += length
    raise ValueError("Could not find JPEG SOF marker")


def get_webp_size(data: bytes) -> tuple[int, int]:
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("Not a WebP file")
    chunk = data[12:16]
    if chunk == b"VP8 ":
        w = struct.unpack("<H", data[26:28])[0] & 0x3FFF
        h = struct.unpack("<H", data[28:30])[0] & 0x3FFF
        return w, h
    if chunk == b"VP8L":
        bits = struct.unpack("<I", data[21:25])[0]
        w = (bits & 0x3FFF) + 1
        h = ((bits >> 14) & 0x3FFF) + 1
        return w, h
    if chunk == b"VP8X":
        w = int.from_bytes(data[24:27], "little") + 1
        h = int.from_bytes(data[27:30], "little") + 1
        return w, h
    raise ValueError(f"Unsupported WebP chunk {chunk!r}")


def get_png_size(data: bytes) -> tuple[int, int]:
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("Not a PNG file")
    w, h = struct.unpack(">II", data[16:24])
    return w, h


def get_image_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    ext = path.suffix.lower()
    if ext in (".jpg", ".jpeg"):
        return get_jpeg_size(data)
    if ext == ".webp":
        return get_webp_size(data)
    if ext == ".png":
        return get_png_size(data)
    raise ValueError(f"Unsupported image extension: {ext}")


class PageAuditor(HTMLParser):
    def __init__(self, filename: str) -> None:
        super().__init__(convert_charrefs=True)
        self.filename = filename
        self.in_head = False
        self.in_body = False
        self.h1_count = 0
        self.metas: list[dict[str, str]] = []
        self.links: list[dict[str, str]] = []
        self.scripts: list[dict[str, str]] = []
        self.imgs: list[dict[str, str]] = []
        self.sources: list[dict[str, str]] = []
        self.anchors_in_body: list[dict[str, str]] = []
        self.ids: list[str] = []
        self.tabs: list[dict[str, str]] = []
        self.tabpanels: set[str] = set()
        self.role_stack: list[str] = []
        self.radiogroup_depth = 0
        self.aria_pressed_in_radiogroup = False

    def handle_starttag(self, tag: str, attrs_list: list[tuple[str, str | None]]) -> None:
        attrs = {k: (v if v is not None else "") for k, v in attrs_list}
        if "id" in attrs and attrs["id"]:
            self.ids.append(attrs["id"])

        if tag == "head":
            self.in_head = True
        elif tag == "body":
            self.in_body = True
        elif tag == "h1":
            self.h1_count += 1
        elif tag == "meta":
            self.metas.append(attrs)
        elif tag == "link":
            self.links.append(attrs)
        elif tag == "script":
            self.scripts.append(attrs)
        elif tag == "img":
            self.imgs.append(attrs)
        elif tag == "source":
            self.sources.append(attrs)
        elif tag == "a" and self.in_body:
            self.anchors_in_body.append(attrs)

        role = attrs.get("role", "")
        self.role_stack.append(role)
        if role == "radiogroup":
            self.radiogroup_depth += 1
        if self.radiogroup_depth > 0 and "aria-pressed" in attrs:
            self.aria_pressed_in_radiogroup = True
        if role == "tab":
            self.tabs.append(attrs)
        if role == "tabpanel" and attrs.get("id"):
            self.tabpanels.add(attrs["id"])

    def handle_endtag(self, tag: str) -> None:
        if tag == "head":
            self.in_head = False
        elif tag == "body":
            self.in_body = False
        if self.role_stack:
            role = self.role_stack.pop()
            if role == "radiogroup":
                self.radiogroup_depth = max(0, self.radiogroup_depth - 1)


def strip_css_blocks(css_text: str) -> str:
    """Remove @media print and @media (prefers-reduced-motion: reduce) blocks before checking !important."""
    out = []
    i = 0
    n = len(css_text)
    while i < n:
        if css_text.startswith("@media print", i) or css_text.startswith("@media (prefers-reduced-motion: reduce)", i):
            brace = css_text.find("{", i)
            if brace == -1:
                break
            depth = 1
            j = brace + 1
            while j < n and depth > 0:
                if css_text[j] == "{":
                    depth += 1
                elif css_text[j] == "}":
                    depth -= 1
                j += 1
            i = j
        else:
            out.append(css_text[i])
            i += 1
    return "".join(out)


def check_local_ref(ref: str, source_file: str, errors: list[str]) -> None:
    if not ref:
        return
    if ref.startswith(("#", "http://", "https://", "tel:", "mailto:", "data:")):
        return
    if ref.startswith("/"):
        errors.append(f"{source_file}: root-absolute path {ref!r} breaks GitHub Pages subpath")
        return
    clean_ref = ref.split("#", 1)[0].split("?", 1)[0]
    target = (ROOT / clean_ref).resolve()
    if not target.exists():
        errors.append(f"{source_file}: missing referenced local file {ref!r}")


def main() -> int:
    errors: list[str] = []

    # 1. Check files exist
    for rel in HTML_FILES + CSS_FILES + JS_FILES + ["manifest.webmanifest", "photos/CREDITS.md", "README.md"]:
        if not (ROOT / rel).exists():
            errors.append(f"Missing required file: {rel}")

    # 2. Validate HTML files
    referenced_photos: set[str] = set()
    for fname in HTML_FILES:
        path = ROOT / fname
        if not path.exists():
            continue
        raw = path.read_text(encoding="utf-8")

        if "头号" in raw:
            errors.append(f"{fname}: found Simplified Chinese typo '头号'")
        if "fonts.googleapis.com" in raw:
            errors.append(f"{fname}: static Google Fonts reference found (must be lazy-loaded in JS)")

        auditor = PageAuditor(fname)
        auditor.feed(raw)

        if auditor.h1_count != 1:
            errors.append(f"{fname}: expected 1 <h1>, found {auditor.h1_count}")

        if len(auditor.ids) != len(set(auditor.ids)):
            dups = sorted({x for x in auditor.ids if auditor.ids.count(x) > 1})
            errors.append(f"{fname}: duplicate element IDs: {dups}")

        meta_names = {m.get("name") for m in auditor.metas}
        meta_props = {m.get("property") for m in auditor.metas}
        for req_name in ("description", "theme-color"):
            if req_name not in meta_names:
                errors.append(f"{fname}: missing <meta name={req_name!r}>")
        for req_prop in ("og:title", "og:description", "og:image", "og:url"):
            if req_prop not in meta_props:
                errors.append(f"{fname}: missing <meta property={req_prop!r}>")

        for m in auditor.metas:
            if m.get("property") == "og:image":
                og_url = m.get("content", "")
                prefix = "https://danielwongcx.github.io/hk-staycation/"
                if not og_url.startswith(prefix):
                    errors.append(f"{fname}: og:image must start with {prefix!r}, got {og_url!r}")
                else:
                    og_file = ROOT / og_url[len(prefix) :]
                    if not og_file.exists():
                        errors.append(f"{fname}: og:image target {og_file} does not exist")
                    elif og_file.stat().st_size > OG_MAX_BYTES:
                        errors.append(f"{fname}: og:image {og_file.name} exceeds {OG_MAX_BYTES // 1024} KB")

        link_rels = {l.get("rel") for l in auditor.links}
        for req_rel in ("icon", "manifest", "stylesheet"):
            if req_rel not in link_rels:
                errors.append(f"{fname}: missing <link rel={req_rel!r}>")

        for l in auditor.links:
            check_local_ref(l.get("href", ""), fname, errors)
        for s in auditor.scripts:
            check_local_ref(s.get("src", ""), fname, errors)
        for src in auditor.sources:
            srcset = src.get("srcset", "").split()[0] if src.get("srcset") else ""
            check_local_ref(srcset, fname, errors)
            if srcset.startswith("photos/"):
                referenced_photos.add(Path(srcset).name)

        for a in auditor.anchors_in_body:
            href = a.get("href", "")
            check_local_ref(href, fname, errors)
            if href.startswith(("http://", "https://")):
                rel_tokens = set(a.get("rel", "").split())
                if "noopener" not in rel_tokens:
                    errors.append(f"{fname}: external link {href!r} missing rel='noopener'")

        for img in auditor.imgs:
            src = img.get("src", "")
            if not src:
                continue
            check_local_ref(src, fname, errors)
            if src.startswith("photos/"):
                referenced_photos.add(Path(src).name)
                img_path = ROOT / src
                if img_path.exists():
                    w_attr = img.get("width", "")
                    h_attr = img.get("height", "")
                    if not (w_attr.isdigit() and h_attr.isdigit()):
                        errors.append(f"{fname}: <img> {src} missing numeric width/height")
                    else:
                        aw, ah = get_image_size(img_path)
                        if (int(w_attr), int(h_attr)) != (aw, ah):
                            errors.append(
                                f"{fname}: <img> {src} width/height ({w_attr}x{h_attr}) != actual ({aw}x{ah})"
                            )

        if auditor.aria_pressed_in_radiogroup:
            errors.append(f"{fname}: found aria-pressed inside role='radiogroup'")

        for tab in auditor.tabs:
            ctrl = tab.get("aria-controls", "")
            if not ctrl or ctrl not in auditor.tabpanels:
                errors.append(f"{fname}: tab aria-controls={ctrl!r} has no matching role='tabpanel'")

    # 3. Validate photos/ completeness & CREDITS.md
    photos_dir = ROOT / "photos"
    stems_jpg = {p.stem for p in photos_dir.glob("*.jpg")}
    stems_webp = {p.stem for p in photos_dir.glob("*.webp")}
    if stems_jpg != stems_webp:
        errors.append(f"photos/: .jpg and .webp stem mismatch: jpg-webp={stems_jpg - stems_webp}, webp-jpg={stems_webp - stems_jpg}")

    all_photo_files = {p.name for p in photos_dir.iterdir() if p.suffix in (".jpg", ".webp")}
    unreferenced = sorted(all_photo_files - referenced_photos)
    if unreferenced:
        errors.append(f"photos/: unreferenced image files: {unreferenced}")

    credits_text = (photos_dir / "CREDITS.md").read_text(encoding="utf-8") if (photos_dir / "CREDITS.md").exists() else ""
    for stem in sorted(stems_jpg | stems_webp):
        if stem not in credits_text:
            errors.append(f"photos/CREDITS.md: missing entry for {stem}")
        wp = photos_dir / f"{stem}.webp"
        jp = photos_dir / f"{stem}.jpg"
        if wp.exists() and jp.exists():
            if get_image_size(wp) != get_image_size(jp):
                errors.append(f"photos/: dimension mismatch between {wp.name} and {jp.name}")

    # 4. Validate CSS !important usage
    for css_rel in CSS_FILES:
        css_path = ROOT / css_rel
        if not css_path.exists():
            continue
        stripped = strip_css_blocks(css_path.read_text(encoding="utf-8"))
        if "!important" in stripped:
            errors.append(f"{css_rel}: unexpected !important outside @media print / prefers-reduced-motion")

    # 5. Validate manifest.webmanifest & sw.js precache entries
    manifest_path = ROOT / "manifest.webmanifest"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for key in ("start_url", "scope"):
            val = manifest.get(key, "")
            if val.startswith("/"):
                errors.append(f"manifest.webmanifest: {key}={val!r} must be relative")
        for icon in manifest.get("icons", []):
            check_local_ref(icon.get("src", ""), "manifest.webmanifest", errors)

    sw_path = ROOT / "sw.js"
    if sw_path.exists():
        sw_text = sw_path.read_text(encoding="utf-8")
        m = re.search(r"PRECACHE_URLS\s*=\s*\[(.*?)\];", sw_text, re.S)
        if not m:
            errors.append("sw.js: could not locate PRECACHE_URLS array")
        else:
            urls = re.findall(r"'([^']+)'", m.group(1))
            for u in urls:
                if u.startswith("/"):
                    errors.append(f"sw.js: root-absolute precache path {u!r}")
                elif u != "./":
                    check_local_ref(u, "sw.js", errors)

    if errors:
        print("Validation FAILED:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(
        f"Validation PASSED: {len(HTML_FILES)} HTML pages, {len(CSS_FILES)} CSS files, "
        f"{len(JS_FILES)} JS files, {len(stems_webp)} WebP/JPG photo pairs verified."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
