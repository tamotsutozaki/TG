"""
Renderiza os diagramas em HTML/SVG desta pasta como PNG em monografia/figuras.
Uso (com o Playwright instalado, por exemplo o ambiente dos testes):
    tests\\.venv\\Scripts\\python monografia\\diagramas\\renderizar.py
"""
from pathlib import Path

from playwright.sync_api import sync_playwright

PASTA = Path(__file__).resolve().parent
FIGURAS = PASTA.parent / "figuras"
DIAGRAMAS = {"estados.html": "diagrama-estados.png", "casos-uso.html": "diagrama-casos-uso.png",
             "er.html": "diagrama-er.png"}

with sync_playwright() as p:
    navegador = p.chromium.launch()
    pagina = navegador.new_page(device_scale_factor=1)
    for origem, destino in DIAGRAMAS.items():
        pagina.goto((PASTA / origem).as_uri())
        pagina.locator("#diagrama").screenshot(path=str(FIGURAS / destino))
        print(destino)
    navegador.close()
