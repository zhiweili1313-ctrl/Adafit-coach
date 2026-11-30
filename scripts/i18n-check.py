"""List Chinese text not wrapped in t(): python3 scripts/i18n-check.py src/**/*.tsx"""
import re,sys
CJK=re.compile('[一-鿿]')
for p in sys.argv[1:]:
    for i,line in enumerate(open(p,encoding='utf-8'),1):
        stripped=re.sub(r"\bt\('(?:[^'\\]|\\.)*'", "", line)
        stripped=re.sub(r"//.*$|/\*.*?\*/","",stripped)
        if CJK.search(stripped):
            # show only CJK-containing snippets
            frags=re.findall(r"[`'\"][^`'\"]*[一-鿿][^`'\"]*[`'\"]", stripped)
            print(f"{p}:{i}: {' | '.join(frags)[:400] if frags else stripped.strip()[:200]}")
