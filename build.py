"""Junta src/index.html + styles.css + data.js + app.js em um unico arquivo (dist/grade.html).
Uso: python3 build.py"""
import re, pathlib
src = pathlib.Path("src"); out = pathlib.Path("dist"); out.mkdir(exist_ok=True)
html = (src / "index.html").read_text(encoding="utf-8")
html = re.sub(r'<link rel="stylesheet" href="styles\.css[^"]*">',
                    lambda m: "<style>\n" + (src / "styles.css").read_text(encoding="utf-8") + "</style>")
def inline(m):
    return "<script>\n" + (src / m.group(1).split("?")[0]).read_text(encoding="utf-8") + "</script>"
html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
(out / "grade.html").write_text(html, encoding="utf-8")
print("gerado dist/grade.html", len(html) // 1024, "KB")
