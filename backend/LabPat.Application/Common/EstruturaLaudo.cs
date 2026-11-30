using System.Text;
using System.Text.Json;

namespace LabPat.Application.Common;

/// <summary>
/// Laudo estruturado: o modelo do exame define as seções, os campos, as unidades e os valores
/// de referência (parte fixa); na emissão, o patologista só preenche os resultados (parte variável).
/// No modelo, os valores ficam vazios; no laudo emitido, a estrutura é gravada já preenchida,
/// de modo que uma mudança posterior de referência não altera laudos antigos.
/// </summary>
public class EstruturaLaudo
{
    /// <summary>Informações do cabeçalho (ex.: material, metodologia, método de coleta).</summary>
    public List<InformacaoLaudo> Informacoes { get; set; } = [];
    public List<SecaoLaudo> Secoes { get; set; } = [];
    /// <summary>Textos fixos ao final do laudo (ex.: nota sobre exames pareados).</summary>
    public List<InformacaoLaudo> Notas { get; set; } = [];
}

public class InformacaoLaudo
{
    public string Rotulo { get; set; } = string.Empty;
    public string Texto { get; set; } = string.Empty;
    /// <summary>
    /// Fixa (false): definida no modelo pelo laboratório. Variável (true): o texto do modelo é só
    /// a sugestão e o patologista confirma ou muda em cada laudo (ex.: método de coleta).
    /// </summary>
    public bool Variavel { get; set; }
}

public static class TipoSecao
{
    /// <summary>Linhas com resultado, referência e unidade.</summary>
    public const string Tabela = "Tabela";
    /// <summary>Título fixo com texto livre (ex.: descrição e interpretação da citologia).</summary>
    public const string Texto = "Texto";
}

public class SecaoLaudo
{
    public string Titulo { get; set; } = string.Empty;
    public string Tipo { get; set; } = TipoSecao.Tabela;

    /// <summary>Títulos das colunas de resultado (ex.: "Relativo (%)" e "Absoluto (/µL)").</summary>
    public List<string> Colunas { get; set; } = ["Resultado"];
    /// <summary>Títulos das colunas de referência, uma para cada coluna de resultado.</summary>
    public List<string> ColunasReferencia { get; set; } = ["Referência"];
    public List<CampoLaudo> Campos { get; set; } = [];

    /// <summary>Seção de texto: texto padrão no modelo; texto preenchido no laudo.</summary>
    public string? Texto { get; set; }
}

public class CampoLaudo
{
    public string Rotulo { get; set; } = string.Empty;
    public string? Unidade { get; set; }
    /// <summary>Uma referência por coluna de resultado (vazia quando não há).</summary>
    public List<string> Referencias { get; set; } = [];
    /// <summary>Um valor por coluna de resultado (vazio no modelo).</summary>
    public List<string> Valores { get; set; } = [];
}

public static class EstruturaLaudoRegras
{
    public const int TamanhoValor = 100;
    public const int TamanhoReferencia = 100;
    public const int TamanhoUnidade = 30;
    public const int TamanhoTextoFixo = 1000;
    public const int TamanhoTextoSecao = 5000;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static string Serializar(EstruturaLaudo estrutura) => JsonSerializer.Serialize(estrutura, Json);

    public static EstruturaLaudo? Desserializar(string? json) =>
        string.IsNullOrWhiteSpace(json) ? null : JsonSerializer.Deserialize<EstruturaLaudo>(json, Json);

    /// <summary>
    /// Nova versão do modelo: parte da versão atual e aceita só o que o laboratório pode mudar
    /// (textos fixos, texto padrão das seções, referências e unidades). Seções e campos não mudam.
    /// </summary>
    public static EstruturaLaudo AplicarEdicaoDoModelo(EstruturaLaudo atual, EstruturaLaudo editada)
    {
        var nova = Copiar(atual);
        ExigirMesmaForma(nova, editada);

        for (var i = 0; i < nova.Informacoes.Count; i++)
            nova.Informacoes[i].Texto = Texto(editada.Informacoes[i].Texto, TamanhoTextoFixo, nova.Informacoes[i].Rotulo);
        for (var i = 0; i < nova.Notas.Count; i++)
            nova.Notas[i].Texto = Texto(editada.Notas[i].Texto, TamanhoTextoFixo, nova.Notas[i].Rotulo);

        for (var s = 0; s < nova.Secoes.Count; s++)
        {
            var secao = nova.Secoes[s];
            var origem = editada.Secoes[s];
            if (secao.Tipo == TipoSecao.Texto)
            {
                secao.Texto = Texto(origem.Texto, TamanhoTextoSecao, secao.Titulo);
                continue;
            }
            for (var c = 0; c < secao.Campos.Count; c++)
            {
                var campo = secao.Campos[c];
                var editado = origem.Campos[c];
                campo.Unidade = Texto(editado.Unidade, TamanhoUnidade, $"Unidade de {campo.Rotulo}");
                campo.Referencias = Enumerable.Range(0, secao.Colunas.Count)
                    .Select(k => Texto(editado.Referencias.ElementAtOrDefault(k), TamanhoReferencia,
                        $"Referência de {campo.Rotulo}"))
                    .ToList();
            }
        }
        return nova;
    }

    /// <summary>
    /// Laudo emitido: copia o modelo em uso e grava só os resultados enviados
    /// (rótulos, referências e unidades vêm sempre do modelo, nunca da requisição).
    /// </summary>
    public static EstruturaLaudo PreencherResultados(EstruturaLaudo modelo, EstruturaLaudo enviada)
    {
        var laudo = Copiar(modelo);
        ExigirMesmaForma(laudo, enviada);
        var algumResultado = false;

        for (var i = 0; i < laudo.Informacoes.Count; i++)
            if (laudo.Informacoes[i].Variavel)
                laudo.Informacoes[i].Texto = Texto(enviada.Informacoes[i].Texto, TamanhoTextoFixo, laudo.Informacoes[i].Rotulo);

        for (var s = 0; s < laudo.Secoes.Count; s++)
        {
            var secao = laudo.Secoes[s];
            var origem = enviada.Secoes[s];
            if (secao.Tipo == TipoSecao.Texto)
            {
                secao.Texto = Texto(origem.Texto, TamanhoTextoSecao, secao.Titulo);
                algumResultado |= secao.Texto.Length > 0;
                continue;
            }
            for (var c = 0; c < secao.Campos.Count; c++)
            {
                var campo = secao.Campos[c];
                campo.Valores = Enumerable.Range(0, secao.Colunas.Count)
                    .Select(k => Texto(origem.Campos[c].Valores.ElementAtOrDefault(k), TamanhoValor, campo.Rotulo))
                    .ToList();
                algumResultado |= campo.Valores.Any(v => v.Length > 0);
            }
        }

        if (!algumResultado)
            throw new RegraNegocioException("Preencha ao menos um resultado do laudo.");
        return laudo;
    }

    /// <summary>Versão em texto do laudo estruturado (exibição simples e busca).</summary>
    public static string ComoTexto(EstruturaLaudo e)
    {
        var sb = new StringBuilder();
        foreach (var info in e.Informacoes.Where(i => i.Texto.Length > 0))
            sb.AppendLine($"{info.Rotulo}: {info.Texto}");

        foreach (var secao in e.Secoes)
        {
            if (sb.Length > 0) sb.AppendLine();
            sb.AppendLine(secao.Titulo.ToUpperInvariant());
            if (secao.Tipo == TipoSecao.Texto)
            {
                sb.AppendLine(string.IsNullOrWhiteSpace(secao.Texto) ? "-" : secao.Texto);
                continue;
            }
            foreach (var campo in secao.Campos)
            {
                var valores = string.Join(" | ", campo.Valores.Select(v => v.Length > 0 ? v : "-"));
                var unidade = string.IsNullOrEmpty(campo.Unidade) ? "" : $" {campo.Unidade}";
                var refs = campo.Referencias.Where(r => r.Length > 0).ToList();
                var referencia = refs.Count > 0 ? $" (ref.: {string.Join(" | ", refs)})" : "";
                sb.AppendLine($"{campo.Rotulo}: {valores}{unidade}{referencia}");
            }
        }

        foreach (var nota in e.Notas.Where(n => n.Texto.Length > 0))
            sb.AppendLine().AppendLine($"{nota.Rotulo}: {nota.Texto}");
        return sb.ToString().TrimEnd();
    }

    private static EstruturaLaudo Copiar(EstruturaLaudo e) => Desserializar(Serializar(e))!;

    private static void ExigirMesmaForma(EstruturaLaudo esperada, EstruturaLaudo recebida)
    {
        var igual = recebida.Informacoes.Count == esperada.Informacoes.Count
            && recebida.Notas.Count == esperada.Notas.Count
            && recebida.Secoes.Count == esperada.Secoes.Count
            && esperada.Secoes.Zip(recebida.Secoes).All(p => p.First.Campos.Count == p.Second.Campos.Count);
        if (!igual)
            throw new RegraNegocioException("Os campos do laudo não correspondem ao modelo do exame. Recarregue a página.");
    }

    private static string Texto(string? valor, int maximo, string campo)
    {
        var texto = valor?.Trim() ?? string.Empty;
        if (texto.Length > maximo)
            throw new RegraNegocioException($"{campo}: no máximo {maximo} caracteres.");
        return texto;
    }
}
