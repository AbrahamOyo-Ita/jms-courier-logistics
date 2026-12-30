#!/usr/bin/env python3
"""Downloads the official payment logos shown in the footer into public/images/payments.

Run: python3 scripts/fetch-payment-logos.py

Sources are the companies' own sites, or Wikipedia where a site blocks scripts. A file is
kept only if it is a plain SVG picture: nothing that runs, and nothing loaded from elsewhere.
The marks belong to their owners; JMS shows them to say which payments it accepts.
"""
import pathlib
import re
import sys
import urllib.parse
import urllib.request

WIKI = "https://{}.org/wiki/Special:FilePath/{}"
LOGOS = {
    "paystack": WIKI.format("en.wikipedia", urllib.parse.quote("Paystack Logo.svg")),
    "flutterwave": "https://flutterwave.com/images/logo/full.svg",
    "visa": WIKI.format("commons.wikimedia", urllib.parse.quote("Visa Inc. logo (2021–present).svg")),
    "mastercard": WIKI.format("commons.wikimedia", urllib.parse.quote("Mastercard 2019 logo.svg")),
    # The version for light backgrounds. The file name changes when Verve rebuilds its site.
    "verve": "https://myverveworld.com/build-assets/Verve-logo-dark.Dz4FhTOB_Zenuao.svg",
}
ACTIVE = re.compile(rb"<script|<foreignObject|\son\w+\s*=|(?:href|src)\s*=\s*[\"'](?!#)|<!ENTITY", re.I)


def main() -> int:
    out = pathlib.Path(__file__).resolve().parent.parent / "public" / "images" / "payments"
    out.mkdir(parents=True, exist_ok=True)
    failed = 0
    for name, url in LOGOS.items():
        request = urllib.request.Request(url, headers={"User-Agent": "logo-fetch/1.0 (python-urllib)"})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                data = response.read(200_000)
        except OSError as error:
            print(f"{name}: not downloaded ({error}); the current file stays", file=sys.stderr)
            failed += 1
            continue
        if b"<svg" not in data[:2000] or ACTIVE.search(data):
            print(f"{name}: not a plain SVG; the current file stays", file=sys.stderr)
            failed += 1
            continue
        (out / f"{name}.svg").write_bytes(data)
        print(f"{name}: {len(data)} bytes")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
