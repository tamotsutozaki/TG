"""
Acabamento das figuras capturadas por tests/figuras_tg.py: converte o PDF do laudo em PNG
e aplica a borda cinza usada em todas as telas do TG.
Uso: python monografia/acabamento_figuras.py
"""
from pathlib import Path

import fitz
from PIL import Image, ImageOps

FIGURAS = Path(__file__).resolve().parent / "figuras"
TELAS = ["tela-dashboard.png", "tela-templates.png", "tela-editor-laudo.png",
         "tela-detalhe-concluido.png", "tela-recusa-amostra.png", "laudo-pdf.png",
         "tela-insumos-consumidos.png", "tela-cadastro-laboratorio.png", "tela-solicitacoes-veterinario.png",
         "tela-nova-solicitacao-ia.png", "tela-estoque.png", "tela-veterinarios.png", "tela-meus-laboratorios.png",
         "tela-admin-convites.png", "tela-home.png", "tela-consulta-publica.png"]

# Celular: três capturas lado a lado, cada uma com a borda cinza
partes = [FIGURAS / f"_celular-{i}.png" for i in (1, 2, 3)]
if all(p.exists() for p in partes):
    imgs = [ImageOps.expand(Image.open(p).convert("RGB"), border=2, fill=(200, 200, 200)) for p in partes]
    espaco = 60
    largura = sum(i.width for i in imgs) + espaco * (len(imgs) - 1)
    celular = Image.new("RGB", (largura, max(i.height for i in imgs)), "white")
    x = 0
    for i in imgs:
        celular.paste(i, (x, 0))
        x += i.width + espaco
    celular.save(FIGURAS / "tela-celular.png")
    for p in partes:
        p.unlink()
    print("tela-celular.png", celular.size)

pdf = FIGURAS / "laudo-pdf.pdf"
if pdf.exists():
    with fitz.open(pdf) as doc:
        doc[0].get_pixmap(dpi=171).save(str(FIGURAS / "laudo-pdf.png"))
    pdf.unlink()

for nome in TELAS:
    caminho = FIGURAS / nome
    img = Image.open(caminho).convert("RGB")
    # Já tem borda (acabamento aplicado antes)? Não aplica de novo
    if img.getpixel((0, 0)) == (200, 200, 200) and img.getpixel((img.width - 1, img.height - 1)) == (200, 200, 200):
        continue
    ImageOps.expand(img, border=2, fill=(200, 200, 200)).save(caminho)
    print(nome, Image.open(caminho).size)
