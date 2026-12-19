#!/usr/bin/env python3
"""有料論文のページを暗号化して papers/<slug>/ に書き出す。

平文の正本は private/<slug>/（git に入れない）。index.html が読む demo.js などの
<script src> を埋め込んでから、ページ全体を AES-256-GCM で暗号化する。
鍵はパスワード（.lock-password）から PBKDF2-SHA256 で作る。ブラウザの WebCrypto で復号する。

使い方: python3 tools/lock.py <slug> [<slug> ...]
         python3 tools/lock.py --all     # private/ の全ページを作り直す（パスワード変更時）
"""
import base64, json, os, re, secrets, shutil, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ROOT = Path(__file__).resolve().parent.parent
ITER = 600_000


def key_for(pw: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, ITER).derive(pw.encode())


def inline_scripts(html: str, folder: Path) -> str:
    # ../../assets/ の共有ファイルは公開のままでよい。ページ固有の相対ファイルだけ埋め込む。
    def rep(m):
        src = m.group(1).split("?")[0]
        if src.startswith(("../", "http", "/")):
            return m.group(0)
        code = (folder / src).read_text(encoding="utf-8").replace("</script", "<\\/script")
        return "<script>\n" + code + "\n</script>"
    return re.sub(r'<script src="([^"]+)"></script>', rep, html)


def encrypt(plain: str, pw: str) -> dict:
    salt, iv = secrets.token_bytes(16), secrets.token_bytes(12)
    ct = AESGCM(key_for(pw, salt)).encrypt(iv, plain.encode(), None)
    b = lambda x: base64.b64encode(x).decode()
    return {"salt": b(salt), "iv": b(iv), "ct": b(ct), "iter": ITER}


def decrypt(blob: dict, pw: str) -> str:  # 自己点検用
    d = lambda k: base64.b64decode(blob[k])
    return AESGCM(key_for(pw, d("salt"))).decrypt(d("iv"), d("ct"), None).decode()


def lock(slug: str, pw: str) -> Path:
    src = ROOT / "private" / slug
    out = ROOT / "papers" / slug
    out.mkdir(parents=True, exist_ok=True)
    html = inline_scripts((src / "index.html").read_text(encoding="utf-8"), src)
    title = re.search(r"<title>(.*?)</title>", html, re.S)
    page = (ROOT / "tools" / "locked.html").read_text(encoding="utf-8")
    page = page.replace("__TITLE__", title.group(1) if title else slug)
    page = page.replace("__BLOB__", json.dumps(encrypt(html, pw)))
    (out / "index.html").write_text(page, encoding="utf-8")
    # 一覧のサムネイルは公開のまま
    if (src / "preview.svg").exists():
        shutil.copy(src / "preview.svg", out / "preview.svg")
    for f in out.iterdir():  # 平文の demo.js などを公開側に残さない
        if f.name not in ("index.html", "preview.svg"):
            f.unlink()
    return out


def main():
    pw = os.environ.get("VIZ_LOCK_PASSWORD") or (ROOT / ".lock-password").read_text().strip()
    slugs = sys.argv[1:]
    if slugs == ["--all"]:
        slugs = sorted(p.name for p in (ROOT / "private").iterdir() if p.is_dir())
    if not slugs:
        sys.exit(__doc__)
    for s in slugs:
        out = lock(s, pw)
        blob = json.loads(re.search(r'id="blob">(.*?)</script>', (out / "index.html").read_text()).group(1))
        assert "<html" in decrypt(blob, pw), s
        print("locked", s)


if __name__ == "__main__":
    main()
