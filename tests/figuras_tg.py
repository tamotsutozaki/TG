r"""
Figuras do TG: monta um cenário fictício pela API (no ambiente isolado dos testes E2E)
e captura as telas no padrão das demais figuras (1283x803, escala 2, borda cinza).

Uso, na pasta tests:  .\.venv\Scripts\python -m pytest figuras_tg.py -s -p no:cacheprovider
As imagens vão para monografia/figuras (substituem as de mesmo nome).
"""
import re
import subprocess
from datetime import datetime, timedelta, timezone

import requests

from apoio import botao, botao_icone, campo, entrar, linha, menu, preencher, selecionar
from conftest import ADMIN_EMAIL, ADMIN_SENHA, API_URL, BANCO, FRONT_URL, INSTANCIA, RAIZ, SENHA, _sqlcmd

FIGURAS = RAIZ / "monografia" / "figuras"
LAB_EMAIL = "contato@alfapatologia.com"


# ── API ─────────────────────────────────────────────────────────────────────

class Api:
    def __init__(self, email, senha):
        r = requests.post(f"{API_URL}/api/auth/login", json={"email": email, "senha": senha}, timeout=30)
        r.raise_for_status()
        self.h = {"Authorization": f"Bearer {r.json()['token']}"}

    def get(self, rota):
        r = requests.get(f"{API_URL}/api{rota}", headers=self.h, timeout=60)
        r.raise_for_status()
        return r.json()

    def enviar(self, metodo, rota, corpo):
        r = requests.request(metodo, f"{API_URL}/api{rota}", json=corpo, headers=self.h, timeout=60)
        assert r.ok, f"{metodo} {rota}: {r.status_code} {r.text}"
        return r.json() if r.text else None


def sql(comando: str):
    subprocess.run([_sqlcmd(), "-S", INSTANCIA, "-d", BANCO, "-b", "-I", "-Q", comando], check=True, capture_output=True)


def utc(dias: float, hora: int = 12) -> str:
    """Data em UTC a partir de hoje no horário de Brasília (dias negativos = passado)."""
    brt = timezone(timedelta(hours=-3))
    d = datetime.now(brt).replace(hour=hora, minute=0, second=0, microsecond=0) + timedelta(days=dias)
    return d.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def montar_cenario():
    admin = Api(ADMIN_EMAIL, ADMIN_SENHA)
    convite = admin.enviar("POST", "/admin/convites", {"descricao": "Laboratório Alfa", "validadeDias": 7})
    requests.post(f"{API_URL}/api/auth/registrar-laboratorio", timeout=60, json={
        "token": convite["token"], "nome": "Laboratório Alfa de Patologia Veterinária", "cnpj": "11222333000181",
        "endereco": "Rua das Flores, 100, Centro", "cidade": "Indaiatuba", "uf": "SP", "telefone": "(19) 3333-5555",
        "email": LAB_EMAIL, "senha": SENHA, "responsavelTecnicoNome": "Dra. Ana Souza",
        "responsavelTecnicoCrmvNumero": "54321", "responsavelTecnicoCrmvEstado": "SP"}).raise_for_status()
    lab = Api(LAB_EMAIL, SENHA)

    tipos = {t["nome"]: t["id"] for t in lab.get("/tipos-exame")}
    insumos = {}
    for nome, unidade, minimo, atual in (("Tubo de coleta com EDTA", "un", 40, 52), ("Lâmina de vidro", "un", 50, 120),
                                         ("Tira reagente para urinálise", "un", 10, 7)):
        i = lab.enviar("POST", "/insumos", {"nome": nome, "unidadeMedida": unidade, "quantidadeMinima": minimo})
        lab.enviar("PATCH", f"/insumos/{i['id']}/quantidade", {"novaQuantidade": atual})
        insumos[nome] = i["id"]
    lab.enviar("POST", f"/tipos-exame/{tipos['Hemograma']}/insumos",
               {"insumoId": insumos["Tubo de coleta com EDTA"], "quantidadeConsumida": 1})
    lab.enviar("POST", f"/tipos-exame/{tipos['Urinálise']}/insumos",
               {"insumoId": insumos["Tira reagente para urinálise"], "quantidadeConsumida": 1})

    vets = [{"nome": "Dr. Bruno Lima", "crmvNumero": "12345", "crmvEstado": "SP", "email": None, "telefone": None},
            {"nome": "Dra. Paula Reis", "crmvNumero": "33211", "crmvEstado": "SP", "email": None, "telefone": None}]

    def solicitar(exame, paciente, especie, raca, sexo, anos, peso, tutor, fone, vet, descricao):
        s = lab.enviar("POST", "/solicitacoes", {
            "vetSolicitante": vets[vet], "tutor": {"nome": tutor, "telefone": fone, "email": None},
            "paciente": {"nome": paciente, "especie": especie, "raca": raca, "sexo": sexo, "idadeAnos": anos,
                         "idadeMeses": None, "pesoKg": peso},
            "tipoExameId": tipos[exame], "descricaoClinica": descricao, "metodoEntrada": "Manual"})
        return s["id"]

    def status(sid, *etapas):
        for e in etapas:
            lab.enviar("PUT", f"/solicitacoes/{sid}/status", {"novoStatus": e})

    def laudo(sid, exame, valores):
        modelo = lab.get(f"/tipos-exame/{tipos[exame]}")["templates"][0]["estrutura"]
        for (s, c, k), v in valores.items():
            modelo["secoes"][s]["campos"][c]["valores"][k] = v
        return lab.enviar("POST", "/laudos", {"solicitacaoId": sid, "estrutura": modelo})

    ids = {}
    # Concluídas: hemograma da Mel e bioquímico do Rex
    ids["mel"] = solicitar("Hemograma", "Mel", "Cão", "SRD", "Femea", 3, 12, "Carla Dias", "(19) 99999-1111", 0,
                           "Apatia e mucosas pálidas há 3 dias.")
    status(ids["mel"], "AguardandoAmostra", "AmostraRecebida", "EmAnalise")
    laudo(ids["mel"], "Hemograma", {
        (0, 0, 0): "7,50", (0, 1, 0): "17,80", (0, 2, 0): "50,80", (0, 3, 0): "67,73", (0, 4, 0): "23,73",
        (0, 5, 0): "35,03", (0, 6, 0): "13,40", (0, 7, 0): "0", (2, 0, 0): "11.590", (2, 1, 0): "11.590",
        # Contagem diferencial: 0 mielócitos, 1 metamielócitos, 2 bastonetes, 3 segmentados, 4 eosinófilos,
        # 5 basófilos, 6 linfócitos típicos, 7 atípicos, 8 monócitos, 9 outros
        **{(3, c, k): "0" for c in (0, 1, 2, 5, 7, 9) for k in (0, 1)},
        (3, 3, 0): "62", (3, 3, 1): "7.186", (3, 4, 0): "5", (3, 4, 1): "580", (3, 6, 0): "26", (3, 6, 1): "3.013",
        (3, 8, 0): "7", (3, 8, 1): "811", (5, 0, 0): "280.000", (5, 1, 0): "Sem agregados plaquetários"})
    ids["rex"] = solicitar("Bioquímico", "Rex", "Cão", "Pastor Alemão", "Macho", 10, 38.0, "João Pereira",
                           "(19) 98888-3333", 1, "Check-up geriátrico: função renal e hepática.")
    status(ids["rex"], "AguardandoAmostra", "AmostraRecebida")
    laudo(ids["rex"], "Bioquímico", {(0, 0, 0): "58", (0, 1, 0): "1,8", (0, 2, 0): "45", (0, 3, 0): "60"})
    # Em andamento, com prazos variados
    ids["thor"] = solicitar("Bioquímico", "Thor", "Cão", "Labrador", "Macho", 7, 32.5, "Mariana Lopes",
                            "(19) 98765-4321", 0, "Poliúria e polidipsia.")
    status(ids["thor"], "AguardandoAmostra", "AmostraRecebida", "EmAnalise")
    ids["nina"] = solicitar("Citologia aspirativa", "Nina", "Gato", "Siamês", "Femea", 5, 3.9, "Paulo Reis",
                            "(19) 98888-2222", 1, "Nódulo cutâneo em região cervical, cerca de 1,5 cm.")
    status(ids["nina"], "AguardandoAmostra", "AmostraRecebida")
    ids["fred"] = solicitar("Coproparasitológico", "Fred", "Cão", "Beagle", "Macho", 2, 11.0, "Lúcia Martins",
                            "(19) 97777-4444", 0, "Diarreia intermitente.")
    status(ids["fred"], "AguardandoAmostra", "AmostraRecebida")
    lab.enviar("POST", f"/solicitacoes/{ids['fred']}/recusar-amostra", {"motivo": "Volume de fezes insuficiente"})
    ids["luna"] = solicitar("Urinálise", "Luna", "Gato", "SRD", "Femea", 4, 4.2, "Renata Alves",
                            "(19) 96666-5555", 1, "Disúria e polaciúria.")
    ids["bob"] = solicitar("Hemograma", "Bob", "Cão", "Poodle", "Macho", 9, 6.5, "Carla Dias", "(19) 99999-1111", 0,
                           "Pré-operatório.")
    ids["bidu"] = solicitar("Urinálise", "Bidu", "Gato", "SRD", "Macho", 6, 5.0, "Paulo Reis", "(19) 98888-2222", 1,
                            "Solicitação registrada em duplicidade.")
    lab.enviar("POST", f"/solicitacoes/{ids['bidu']}/cancelar", {"motivo": "Solicitação registrada em duplicidade"})

    # Datas no passado, para o painel mostrar prazos variados e tempos realistas
    ajustes = {  # solicitação: (criada há N dias, prazo em N dias, conclusão há N dias)
        "mel": (-2, -1, -1), "rex": (-3, -2, -2), "thor": (-3, -1, None), "nina": (-2, 0, None),
        "fred": (-3, 1, None), "luna": (0, 1, None), "bob": (0, 1, None), "bidu": (-1, 0, None)}
    for chave, (criada, prazo, conclusao) in ajustes.items():
        sid = ids[chave]
        concl = f", DataConclusao = '{utc(conclusao, 16)}'" if conclusao is not None else ""
        sql(f"UPDATE Solicitacoes SET CriadoEm = '{utc(criada, 9)}', DataEstimadaConclusao = '{utc(prazo, 18)}'{concl} "
            f"WHERE Id = {sid}; "
            f"UPDATE HistoricoStatus SET AlteradoEm = DATEADD(MINUTE, Id, '{utc(criada, 10)}') WHERE SolicitacaoId = {sid}; "
            + (f"UPDATE Laudos SET EmitidoEm = '{utc(conclusao, 16)}', CriadoEm = '{utc(conclusao, 16)}' "
               f"WHERE SolicitacaoId = {sid}; "
               f"UPDATE HistoricoStatus SET AlteradoEm = '{utc(conclusao, 16)}' "
               f"WHERE SolicitacaoId = {sid} AND StatusNovo = 4; " if conclusao is not None else ""))
    # Fred: amostra recusada ontem, aguardando nova amostra
    sql(f"UPDATE HistoricoStatus SET AlteradoEm = '{utc(-1, 15)}' WHERE SolicitacaoId = {ids['fred']} "
        f"AND Observacao LIKE 'Amostra recusada%'")
    return ids


# ── Captura ─────────────────────────────────────────────────────────────────

def salvar(pg, nome, pagina_inteira=False):
    # A borda cinza é aplicada depois (monografia/acabamento_figuras.py), fora do ambiente dos testes
    caminho = FIGURAS / nome
    pg.wait_for_timeout(600)
    if pagina_inteira:
        # O conteúdo rola dentro do layout, não na página: a janela cresce até caber tudo
        altura = pg.evaluate("Math.max(...[...document.querySelectorAll('*')].map(e => e.scrollHeight))")
        pg.set_viewport_size({"width": 1283, "height": max(803, altura)})
        pg.wait_for_timeout(600)
    pg.screenshot(path=str(caminho))
    pg.set_viewport_size({"width": 1283, "height": 803})
    print("figura:", caminho.name)


def test_figuras(servidores, browser):
    ids = montar_cenario()
    ctx = browser.new_context(base_url=FRONT_URL, viewport={"width": 1283, "height": 803}, device_scale_factor=2,
                              locale="pt-BR", timezone_id="America/Sao_Paulo", accept_downloads=True)
    pg = ctx.new_page()
    pg.goto("/login")
    entrar(pg, LAB_EMAIL, SENHA)

    # Painel: ativas, alertas, concluídos recentes e indicadores
    menu(pg, "Dashboard")
    pg.get_by_text("Ativas").first.wait_for()
    salvar(pg, "tela-dashboard.png")

    # Modelo estruturado do hemograma (exame padrão)
    menu(pg, "Tipos de Exame")
    botao_icone(linha(pg, "Hemograma"), "description").click()
    pg.locator("app-laudo-estruturado").wait_for()
    salvar(pg, "tela-templates.png")
    pg.keyboard.press("Escape")

    # Emissão do laudo do Thor (bioquímico): campos e referências do modelo, resultados sendo digitados
    pg.goto(f"/solicitacoes/{ids['thor']}")
    botao(pg, "Emitir Laudo").click()
    pg.get_by_label("Bioquímica sérica: Ureia", exact=True).fill("72")
    pg.get_by_label("Bioquímica sérica: Creatinina", exact=True).fill("2,1")
    pg.get_by_label("Bioquímica sérica: ALT", exact=True).fill("38")
    salvar(pg, "tela-editor-laudo.png", pagina_inteira=True)

    # Solicitação concluída com o laudo estruturado e o histórico
    pg.goto(f"/solicitacoes/{ids['rex']}")
    pg.locator(".laudo-emitido").wait_for()
    salvar(pg, "tela-detalhe-concluido.png", pagina_inteira=True)

    # PDF do hemograma da Mel (primeira página)
    pg.goto(f"/solicitacoes/{ids['mel']}")
    with pg.expect_download() as d:
        botao(pg, "Baixar PDF").click()
    d.value.save_as(FIGURAS / "laudo-pdf.pdf")  # convertido em laudo-pdf.png no acabamento
    print("figura: laudo-pdf.pdf")

    # Recusa de amostra (aviso e histórico)
    pg.goto(f"/solicitacoes/{ids['fred']}")
    pg.locator(".aviso-status").wait_for()
    salvar(pg, "tela-recusa-amostra.png")
    ctx.close()


# ── Figuras complementares (telas que mudaram com as melhorias da validação) ─
# Uso: .\.venv\Scripts\python -m pytest figuras_tg.py -k complementares -s -p no:cacheprovider

VET_EMAIL = "bruno.lima@vet.com"
BETA_EMAIL = "contato@betadiagnostico.com"

# Valores devolvidos pelo Gemini na medição da seção 3.2.2 (Quadro 11), para a guia-exemplo.png
GUIA_FOTO = {
    "vetNome": "Dr. Rafael Moura", "vetCrmvNumero": "23456", "vetCrmvEstado": "SP",
    "vetEmail": "rafael.moura@bemestar.vet", "vetTelefone": "(19) 98877-6655",
    "tutorNome": "Mariana Lopes", "tutorTelefone": "(19) 99123-4567", "tutorEmail": None,
    "pacienteNome": "Thor", "especie": "Cão", "raca": "Labrador", "sexo": "Macho", "idade": "7 anos",
    "peso": "32,5", "tipoExame": "Hemograma completo",
    "descricaoClinica": "Apatia há 3 dias, mucosas hipocoradas e inapetência.",
}


def cnpj_valido(base12: str) -> str:
    def dv(numeros, pesos):
        resto = sum(int(n) * p for n, p in zip(numeros, pesos)) % 11
        return "0" if resto < 2 else str(11 - resto)
    d1 = dv(base12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
    d2 = dv(base12 + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
    return base12 + d1 + d2


def montar_extras(ids):
    admin = Api(ADMIN_EMAIL, ADMIN_SENHA)
    lab = Api(LAB_EMAIL, SENHA)

    # Insumos do hemograma (diálogo de insumos consumidos)
    corante = lab.enviar("POST", "/insumos", {"nome": "Corante panótico rápido", "unidadeMedida": "mL",
                                              "quantidadeMinima": 100})
    lab.enviar("PATCH", f"/insumos/{corante['id']}/quantidade", {"novaQuantidade": 418})
    insumos = {i["nome"]: i["id"] for i in lab.get("/insumos")}
    hemograma = next(t["id"] for t in lab.get("/tipos-exame") if t["nome"] == "Hemograma")
    for nome, qtd in (("Lâmina de vidro", 1), ("Corante panótico rápido", 2)):
        lab.enviar("POST", f"/tipos-exame/{hemograma}/insumos", {"insumoId": insumos[nome], "quantidadeConsumida": qtd})

    # Segundo laboratório
    convite = admin.enviar("POST", "/admin/convites", {"descricao": "Laboratório Beta (Campinas)", "validadeDias": 7})
    requests.post(f"{API_URL}/api/auth/registrar-laboratorio", timeout=60, json={
        "token": convite["token"], "nome": "Laboratório Beta Diagnóstico Animal", "cnpj": cnpj_valido("223334440001"),
        "endereco": "Av. Brasil, 2000, Jardim Guanabara", "cidade": "Campinas", "uf": "SP",
        "telefone": "(19) 3222-1010", "email": BETA_EMAIL, "senha": SENHA,
        "responsavelTecnicoNome": "Dr. Carlos Nunes", "responsavelTecnicoCrmvNumero": "45678",
        "responsavelTecnicoCrmvEstado": "SP"}).raise_for_status()
    beta = Api(BETA_EMAIL, SENHA)

    # Conta do veterinário (mesmo CRMV do solicitante das solicitações do Alfa) e vínculos aprovados
    requests.post(f"{API_URL}/api/auth/registrar", timeout=60, json={
        "nome": "Dr. Bruno Lima", "email": VET_EMAIL, "senha": SENHA, "crmvNumero": "12345", "crmvEstado": "SP",
        "telefone": "(19) 99777-1212"}).raise_for_status()
    vet = Api(VET_EMAIL, SENHA)
    labs = {l["nome"]: l["id"] for l in vet.get("/laboratorios")}
    for nome in labs:
        vet.enviar("POST", "/vinculos", {"laboratorioId": labs[nome]})
    # Outros veterinários do Alfa: um vínculo aprovado e um pedido pendente (tela de veterinários)
    for nome, email, crmv, uf in (("Dra. Carla Mendes", "carla.mendes@vet.com", "23456", "SP"),
                                  ("Dr. Diego Rocha", "diego.rocha@vet.com", "34567", "MG")):
        requests.post(f"{API_URL}/api/auth/registrar", timeout=60, json={
            "nome": nome, "email": email, "senha": SENHA, "crmvNumero": crmv, "crmvEstado": uf,
            "telefone": "(35) 99876-1234" if uf == "MG" else None}).raise_for_status()
        outro = Api(email, SENHA)
        alfa_id = next(l["id"] for l in outro.get("/laboratorios") if l["nome"].startswith("Laboratório Alfa"))
        outro.enviar("POST", "/vinculos", {"laboratorioId": alfa_id})
    for api in (lab, beta):
        for v in api.get("/veterinarios"):
            if v["nome"] != "Dr. Diego Rocha":
                api.enviar("PUT", f"/veterinarios/{v['id']}/aprovar", None)

    # Solicitações enviadas pelo veterinário ao Beta
    beta_id = labs["Laboratório Beta Diagnóstico Animal"]
    tipos_beta = {t["nome"]: t["id"] for t in vet.get(f"/tipos-exame?laboratorioId={beta_id}")}
    for exame, paciente, especie, raca, sexo, anos, peso, tutor, fone, descricao in (
            ("Hemograma", "Pipoca", "Cão", "Shih-tzu", "Femea", 4, 5.8, "Sofia Castro", "(19) 99321-0000",
             "Prostração e febre há 2 dias."),
            ("Urinálise", "Max", "Gato", "Persa", "Macho", 8, 4.6, "Eduardo Prado", "(19) 99555-2020",
             "Hematúria.")):
        s = vet.enviar("POST", "/solicitacoes", {
            "vetSolicitante": None, "tutor": {"nome": tutor, "telefone": fone, "email": None},
            "paciente": {"nome": paciente, "especie": especie, "raca": raca, "sexo": sexo, "idadeAnos": anos,
                         "idadeMeses": None, "pesoKg": peso},
            "tipoExameId": tipos_beta[exame], "descricaoClinica": descricao, "metodoEntrada": "Manual",
            "laboratorioId": beta_id})
        if paciente == "Max":
            beta.enviar("PUT", f"/solicitacoes/{s['id']}/status", {"novoStatus": "AguardandoAmostra"})
        sql(f"UPDATE Solicitacoes SET CriadoEm = '{utc(-1 if paciente == 'Max' else 0, 9)}' WHERE Id = {s['id']}")
    return lab.get(f"/solicitacoes/{ids['thor']}")["codigoPublico"]


def test_figuras_complementares(servidores, browser):
    ids = montar_cenario()
    codigo_thor = montar_extras(ids)
    opcoes = dict(base_url=FRONT_URL, viewport={"width": 1283, "height": 803}, device_scale_factor=2,
                  locale="pt-BR", timezone_id="America/Sao_Paulo")

    # Laboratório: insumos consumidos pelo hemograma
    ctx = browser.new_context(**opcoes)
    pg = ctx.new_page()
    pg.goto("/login")
    entrar(pg, LAB_EMAIL, SENHA)
    menu(pg, "Tipos de Exame")
    botao_icone(linha(pg, "Hemograma"), "inventory_2").click()
    pg.locator("mat-dialog-container").get_by_text("Corante panótico rápido").wait_for()
    salvar(pg, "tela-insumos-consumidos.png")
    pg.keyboard.press("Escape")
    menu(pg, "Estoque")
    pg.get_by_text("Tira reagente para urinálise").wait_for()
    salvar(pg, "tela-estoque.png")
    menu(pg, "Veterinários")
    pg.get_by_text("Dr. Diego Rocha").wait_for()
    salvar(pg, "tela-veterinarios.png")
    ctx.close()

    # Administrador: convite recém-gerado (link exibido uma única vez) e lista de convites
    ctx = browser.new_context(**opcoes)
    pg = ctx.new_page()
    pg.goto("/login")
    entrar(pg, ADMIN_EMAIL, ADMIN_SENHA)
    pg.goto("/admin/convites")
    campo(pg, "Para quem é? (opcional)").fill("Laboratório Delta (Jundiaí)")
    botao(pg, "Gerar convite").click()
    pg.get_by_text("Copie o link agora").wait_for()
    salvar(pg, "tela-admin-convites.png", pagina_inteira=True)
    ctx.close()

    # Página inicial e consulta pública (janela estreita)
    ctx = browser.new_context(base_url=FRONT_URL, viewport={"width": 530, "height": 550}, device_scale_factor=2,
                              locale="pt-BR", timezone_id="America/Sao_Paulo")
    pg = ctx.new_page()
    pg.goto("/")
    pg.get_by_text("Consultar exame").first.wait_for()
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(FIGURAS / "tela-home.png"), full_page=True)
    pg.goto(f"/consulta/{codigo_thor}")
    pg.get_by_text("Thor").first.wait_for()
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(FIGURAS / "tela-consulta-publica.png"), full_page=True)
    print("figura: tela-home.png, tela-consulta-publica.png")
    ctx.close()

    # Cadastro de um laboratório pelo link do convite (preenchido, antes de enviar)
    convite = Api(ADMIN_EMAIL, ADMIN_SENHA).enviar("POST", "/admin/convites",
                                                   {"descricao": "Laboratório Gama (Sorocaba)", "validadeDias": 7})
    ctx = browser.new_context(**opcoes)
    pg = ctx.new_page()
    pg.goto(f"/cadastro-laboratorio?convite={convite['token']}")
    pg.locator("mat-card-title").filter(has_text="Cadastro do laboratório").wait_for()
    cnpj = cnpj_valido("334445550001")
    preencher(pg, {"Nome do laboratório": "Laboratório Gama de Diagnóstico Veterinário",
                   "CNPJ": f"{cnpj[:2]}.{cnpj[2:5]}.{cnpj[5:8]}/{cnpj[8:12]}-{cnpj[12:]}",
                   "Telefone": "(15) 3221-4040", "Endereço (rua, número e bairro)": "Rua XV de Novembro, 410, Centro",
                   "Cidade": "Sorocaba", "Nome completo": "Dra. Marina Costa", "Nº do CRMV": "76543",
                   "E-mail": "contato@gamadiagnostico.com", "Senha": SENHA, "Confirmar senha": SENHA})
    selecionar(pg, "UF", "SP")
    selecionar(pg, "UF do CRMV", "SP")
    pg.locator("mat-card-title").click()
    salvar(pg, "tela-cadastro-laboratorio.png", pagina_inteira=True)
    ctx.close()

    # Veterinário: solicitações nos dois laboratórios e formulário preenchido pela IA
    ctx = browser.new_context(**opcoes)
    ctx.route("**/api/gemini/extrair", lambda r: r.fulfill(status=200, content_type="application/json",
                                                            body=__import__("json").dumps(GUIA_FOTO)))
    pg = ctx.new_page()
    pg.goto("/login")
    entrar(pg, VET_EMAIL, SENHA)
    menu(pg, "Solicitações")
    pg.get_by_text("Pipoca").wait_for()
    salvar(pg, "tela-solicitacoes-veterinario.png")
    menu(pg, "Meus Laboratórios")
    pg.get_by_text("Encontrar laboratório").wait_for()
    salvar(pg, "tela-meus-laboratorios.png")
    pg.goto("/solicitacoes/nova")
    campo(pg, "Laboratório").press("Enter")
    pg.locator("mat-option").filter(has_text="Laboratório Alfa").click()
    pg.locator("mat-button-toggle").filter(has_text="Foto da guia").click()
    pg.locator("input[type=file]").set_input_files(str(RAIZ / "material-de-teste" / "guia-exemplo.png"))
    botao(pg, "Extrair com IA").click()
    pg.locator("mat-snack-bar-container").get_by_text("Dados extraídos").wait_for()
    pg.mouse.click(5, 790)
    salvar(pg, "tela-nova-solicitacao-ia.png", pagina_inteira=True)
    ctx.close()

    # Celular: consulta pública, lista de solicitações do laboratório e menu aberto
    cel = dict(base_url=FRONT_URL, viewport={"width": 390, "height": 844}, device_scale_factor=3,
               locale="pt-BR", timezone_id="America/Sao_Paulo")
    ctx = browser.new_context(**cel)
    pg = ctx.new_page()
    pg.goto(f"/consulta/{codigo_thor}")
    pg.get_by_text("Thor").first.wait_for()
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(FIGURAS / "_celular-1.png"))
    pg.goto("/login")
    entrar(pg, LAB_EMAIL, SENHA)
    pg.goto("/solicitacoes")
    pg.get_by_text("Mel").first.wait_for()
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(FIGURAS / "_celular-2.png"))
    pg.get_by_role("button", name="Abrir menu").click()
    pg.wait_for_timeout(800)
    pg.screenshot(path=str(FIGURAS / "_celular-3.png"))
    print("figura: tela-celular (partes)")
    ctx.close()
