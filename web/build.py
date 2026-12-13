import re
from pathlib import Path

here = Path(__file__).resolve().parent
page = (here / "index.html").read_text()
style = (here / "style.css").read_text()
page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{style}</style>")
for name in re.findall(r'<script src="([^"]+)"></script>', page):
    code = (here / name).read_text().replace("</script", "<\\/script")
    page = page.replace(f'<script src="{name}"></script>', f"<script>\n{code}</script>")
assert not re.search(r'<script src=', page)
(here.parent / "darwin.html").write_text(page)
print("darwin.html", len(page.encode()))
