using LabPat.Application.Common;
using LabPat.Domain.Entities;

namespace LabPat.Application.Features.TiposExame;

/// <summary>
/// Exames mais usados, já cadastrados para todo laboratório (sugestão da patologista colaboradora).
/// Os campos e as seções são fixos; o laboratório pode ajustar referências, unidades e textos fixos,
/// o que gera uma nova versão do modelo. Valores de referência iguais para todas as espécies.
/// </summary>
public static class CatalogoExames
{
    public sealed record ExamePadrao(string Codigo, string Nome, string Descricao, int PrazoDias, Func<EstruturaLaudo> Estrutura);

    public static readonly IReadOnlyList<ExamePadrao> Exames =
    [
        new("hemograma", "Hemograma", "Eritrograma, leucograma com contagem diferencial e plaquetas.", 1, Hemograma),
        new("bioquimico", "Bioquímico", "Ureia, creatinina, ALT e fosfatase alcalina.", 1, Bioquimico),
        new("urinalise", "Urinálise", "Exame físico, químico e do sedimento urinário.", 1, Urinalise),
        new("coproparasitologico", "Coproparasitológico", "Pesquisa de ovos, cistos e oocistos nas fezes.", 1, Coproparasitologico),
        new("citologia", "Citologia aspirativa", "Avaliação citológica de material coletado por punção aspirativa.", 3, Citologia)
    ];

    /// <summary>Cria os exames padrão que ainda faltam no laboratório (com o modelo na versão 1).</summary>
    public static List<TipoExame> CriarFaltantes(int laboratorioId, IReadOnlyCollection<string> codigosExistentes) =>
        Exames
            .Where(e => !codigosExistentes.Contains(e.Codigo))
            .Select(e => new TipoExame
            {
                LaboratorioId = laboratorioId,
                CodigoPadrao = e.Codigo,
                Nome = e.Nome,
                Descricao = e.Descricao,
                PrazoEstimadoDias = e.PrazoDias,
                Templates =
                [
                    new TemplateLaudo
                    {
                        Versao = 1,
                        Conteudo = string.Empty,
                        Estrutura = EstruturaLaudoRegras.Serializar(e.Estrutura())
                    }
                ]
            })
            .ToList();

    // ── Montagem ────────────────────────────────────────────────────────────

    private static InformacaoLaudo Fixa(string rotulo, string texto) => new() { Rotulo = rotulo, Texto = texto };
    private static InformacaoLaudo Variavel(string rotulo, string sugestao = "") => new() { Rotulo = rotulo, Texto = sugestao, Variavel = true };

    private static CampoLaudo Campo(string rotulo, string referencia = "", string? unidade = null) =>
        new() { Rotulo = rotulo, Unidade = unidade, Referencias = [referencia], Valores = [""] };

    private static SecaoLaudo Tabela(string titulo, params CampoLaudo[] campos) =>
        new() { Titulo = titulo, Tipo = TipoSecao.Tabela, Campos = [.. campos] };

    private static SecaoLaudo Texto(string titulo, string padrao = "") =>
        new() { Titulo = titulo, Tipo = TipoSecao.Texto, Colunas = [], ColunasReferencia = [], Texto = padrao };

    // ── Exames ──────────────────────────────────────────────────────────────

    private static EstruturaLaudo Hemograma()
    {
        // Contagem diferencial: resultado relativo (%) e absoluto (/µL), cada um com sua referência
        static CampoLaudo Diferencial(string rotulo, string relativo, string absoluto) =>
            new() { Rotulo = rotulo, Referencias = [relativo, absoluto], Valores = ["", ""] };

        return new EstruturaLaudo
        {
            Informacoes =
            [
                Fixa("Material", "Sangue com EDTA"),
                Fixa("Metodologia", "Contagem automatizada; contagem diferencial e avaliação morfológica em microscopia óptica")
            ],
            Secoes =
            [
                Tabela("Eritrograma",
                    Campo("Eritrócitos", "5,50 – 8,50", "milhões/µL"),
                    Campo("Hemoglobina", "12,00 – 18,00", "g/dL"),
                    Campo("Hematócrito", "37,00 – 55,00", "%"),
                    Campo("VCM", "60,00 – 72,00", "fL"),
                    Campo("HCM", "19,00 – 23,00", "pg"),
                    Campo("CHCM", "31,00 – 37,00", "g/dL"),
                    Campo("RDW-CV", "12,00 – 15,00", "%"),
                    Campo("Eritrócitos nucleados", "Observado durante a contagem diferencial")),
                Texto("Observação da série vermelha"),
                Tabela("Leucograma",
                    Campo("Células nucleadas", "5,5 a 16,5 mil/µL", "/µL"),
                    Campo("Leucócitos corrigidos", "5,5 a 16,5 mil/µL", "/µL")),
                new SecaoLaudo
                {
                    Titulo = "Contagem diferencial",
                    Tipo = TipoSecao.Tabela,
                    Colunas = ["Relativo (%)", "Absoluto (/µL)"],
                    ColunasReferencia = ["Ref. relativo (%)", "Ref. absoluto (/µL)"],
                    Campos =
                    [
                        Diferencial("Mielócitos", "0", "0"),
                        Diferencial("Metamielócitos", "0 – 1", "0 – 165"),
                        Diferencial("Bastonetes", "0 – 3", "0 – 495"),
                        Diferencial("Segmentados", "60 – 77", "3.300 – 12.705"),
                        Diferencial("Eosinófilos", "0 – 10", "0 – 1.650"),
                        Diferencial("Basófilos", "0 – 3", "0 – 495"),
                        Diferencial("Linfócitos típicos", "12 – 30", "660 – 4.950"),
                        Diferencial("Linfócitos atípicos", "0", "0"),
                        Diferencial("Monócitos", "0 – 10", "0 – 1.650"),
                        Diferencial("Outros", "", "")
                    ]
                },
                Texto("Observação da série branca"),
                Tabela("Plaquetas",
                    Campo("Contagem plaquetária", "200 a 500 mil/µL", "/µL"),
                    Campo("Avaliação plaquetária"))
            ]
        };
    }

    private static EstruturaLaudo Bioquimico() => new()
    {
        Secoes =
        [
            Tabela("Bioquímica sérica",
                Campo("Ureia", "15 – 40", "mg/dL"),
                Campo("Creatinina", "0,5 – 1,5", "mg/dL"),
                Campo("ALT", "10 – 88", "U/L"),
                Campo("Fosfatase alcalina", "10 – 92", "U/L"))
        ]
    };

    private static EstruturaLaudo Urinalise() => new()
    {
        Informacoes =
        [
            Fixa("Material", "Urina"),
            Variavel("Método de coleta", "Micção espontânea")
        ],
        Secoes =
        [
            Tabela("Exame físico",
                Campo("Volume", "", "mL"),
                Campo("Coloração", "Amarelo citrino"),
                Campo("Aspecto", "Cristalino"),
                Campo("Odor", "Característico"),
                Campo("Densidade", "1,035 – 1,045")),
            Tabela("Exame químico",
                Campo("pH", "6,0 – 7,0"),
                Campo("Glicose", "Negativo"),
                Campo("Corpos cetônicos", "Negativo"),
                Campo("Proteínas", "Negativo"),
                Campo("Bilirrubina / Urobilinogênio", "Normal"),
                Campo("Eritrócitos", "Negativo"),
                Campo("Nitrito", "Negativo")),
            Tabela("Sedimento",
                Campo("Leucócitos", "Até 15.000"),
                Campo("Eritrócitos", "Até 5.000"),
                Campo("Células", "Raras"),
                Campo("Bactérias", "Negativo"),
                Campo("Cilindros", "Negativo"))
        ]
    };

    private static EstruturaLaudo Coproparasitologico() => new()
    {
        Informacoes =
        [
            Fixa("Metodologia", "Sheather"),
            Fixa("Material", "Fezes"),
            Variavel("Data da coleta")
        ],
        Secoes =
        [
            Tabela("Análise macroscópica",
                Campo("Aspecto"),
                Campo("Odor"),
                Campo("Coloração")),
            Texto("Resultado"),
            Texto("Observações")
        ],
        Notas =
        [
            Fixa("Nota", "Em caso de resultado negativo, sugere-se repetir o exame com amostras pareadas, em intervalo de 2 a 3 dias.")
        ]
    };

    private static EstruturaLaudo Citologia() => new()
    {
        Secoes =
        [
            Texto("Resultado"),
            Texto("Descrição"),
            Texto("Interpretação"),
            Texto("Comentários",
                "O resultado citopatológico expressa uma probabilidade diagnóstica e pode apresentar falso-positivos ou falso-negativos. " +
                "A análise histopatológica é necessária para a confirmação diagnóstica e a graduação de lesões malignas.")
        ]
    };
}
