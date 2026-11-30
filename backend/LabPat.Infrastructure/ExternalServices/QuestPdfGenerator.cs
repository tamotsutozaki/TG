using LabPat.Application.Common;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace LabPat.Infrastructure.ExternalServices;

public class QuestPdfGenerator : IPdfGenerator
{
    public byte[] GerarLaudo(LaudoPdfData data)
    {
        QuestPDF.Settings.License = LicenseType.Community;

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(2, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(10).FontFamily("Arial"));

                page.Header().Element(c => ComposeHeader(c, data));
                page.Content().Element(c => ComposeContent(c, data));
                page.Footer().Element(c => ComposeFooter(c, data));
            });
        }).GeneratePdf();
    }

    private static void ComposeHeader(IContainer container, LaudoPdfData data)
    {
        container.BorderBottom(1).BorderColor(Colors.Grey.Medium).PaddingBottom(8).Row(row =>
        {
            // Identificação do laboratório que emite o laudo
            row.RelativeItem().Column(col =>
            {
                col.Item().Text(data.LaboratorioNome)
                    .Bold().FontSize(13).FontColor(Colors.Grey.Darken3);
                col.Item().Text($"CNPJ {data.LaboratorioCnpj}")
                    .FontSize(8).FontColor(Colors.Grey.Darken1);
                col.Item().Text(data.LaboratorioEndereco)
                    .FontSize(8).FontColor(Colors.Grey.Darken1);
                col.Item().Text($"{data.LaboratorioTelefone}  |  {data.LaboratorioEmail}")
                    .FontSize(8).FontColor(Colors.Grey.Darken1);
            });

            row.ConstantItem(170).AlignRight().AlignMiddle().Text("LAUDO DE EXAME LABORATORIAL")
                .Bold().FontSize(11).FontColor(Colors.Grey.Darken3);
        });
    }

    private static void ComposeContent(IContainer container, LaudoPdfData data)
    {
        container.PaddingTop(12).Column(col =>
        {
            // Código e tipo de exame
            col.Item().Background(Colors.Grey.Lighten3).Padding(8).Row(row =>
            {
                row.RelativeItem().Column(c =>
                {
                    c.Item().Text($"Código: {data.CodigoPublico}").Bold().FontSize(11);
                    c.Item().Text($"Tipo de Exame: {data.TipoExame}").FontSize(10);
                });
                row.ConstantItem(160).Column(c =>
                {
                    c.Item().Text($"Solicitado em: {data.DataSolicitacao:dd/MM/yyyy}");
                    c.Item().Text($"Emitido em: {data.DataEmissao:dd/MM/yyyy}");
                });
            });

            col.Item().PaddingTop(12).Text("DADOS DO PACIENTE").Bold().FontSize(10).FontColor(Colors.Grey.Darken2);
            col.Item().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).PaddingBottom(6).Table(table =>
            {
                table.ColumnsDefinition(cols =>
                {
                    cols.RelativeColumn();
                    cols.RelativeColumn();
                    cols.RelativeColumn();
                });

                table.Cell().Text($"Nome: {data.PacienteNome}");
                table.Cell().Text($"Espécie: {data.Especie}");
                table.Cell().Text($"Raça: {(string.IsNullOrWhiteSpace(data.Raca) ? "Não informada" : data.Raca)}");
                table.Cell().Text($"Sexo: {data.Sexo}");
                table.Cell().Text($"Idade: {data.Idade ?? "Não informada"}");
                table.Cell().Text($"Peso: {data.Peso ?? "Não informado"}");
                table.Cell().ColumnSpan(3).Text($"Tutor: {data.TutorNome}");
            });

            col.Item().PaddingTop(12).Text("MÉDICO VETERINÁRIO SOLICITANTE").Bold().FontSize(10).FontColor(Colors.Grey.Darken2);
            col.Item().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).PaddingBottom(6).Row(row =>
            {
                row.RelativeItem().Text($"{data.VetSolicitanteNome}  |  CRMV-{data.CrmvEstado} {data.CrmvNumero}");
            });

            col.Item().PaddingTop(16).Text("RESULTADO DO EXAME").Bold().FontSize(11).FontColor(Colors.Grey.Darken3);
            if (data.Estrutura is null)
                col.Item().PaddingTop(6).Border(0.5f).BorderColor(Colors.Grey.Lighten2)
                    .Padding(10).Text(data.Conteudo).FontSize(10);
            else
                col.Item().PaddingTop(4).Element(c => ComposeEstrutura(c, data.Estrutura));
        });
    }

    // Laudo estruturado: informações do cabeçalho, uma tabela por seção (resultado, referência
    // e unidade) e os textos fixos no final
    private static void ComposeEstrutura(IContainer container, EstruturaLaudo e)
    {
        container.Column(col =>
        {
            foreach (var info in e.Informacoes.Where(i => i.Texto.Length > 0))
                col.Item().Text(t =>
                {
                    t.Span($"{info.Rotulo}: ").SemiBold();
                    t.Span(info.Texto);
                });

            // Seção de texto sem conteúdo (ex.: observação não preenchida) não é impressa
            foreach (var secao in e.Secoes.Where(s => s.Tipo != TipoSecao.Texto || !string.IsNullOrWhiteSpace(s.Texto)))
            {
                col.Item().PaddingTop(10).Background(Colors.Grey.Lighten3).PaddingVertical(3).PaddingHorizontal(6)
                    .Text(secao.Titulo.ToUpperInvariant()).Bold().FontSize(9.5f);

                if (secao.Tipo == TipoSecao.Texto)
                {
                    col.Item().PaddingTop(4).PaddingHorizontal(6).Text(secao.Texto);
                    continue;
                }

                col.Item().PaddingHorizontal(6).Element(c => ComposeTabela(c, secao));
            }

            foreach (var nota in e.Notas.Where(n => n.Texto.Length > 0))
                col.Item().PaddingTop(10).Text(t =>
                {
                    t.Span($"{nota.Rotulo}: ").SemiBold();
                    t.Span(nota.Texto);
                });
        });
    }

    private static void ComposeTabela(IContainer container, SecaoLaudo secao)
    {
        var colunas = secao.Colunas.Count;
        // Colunas de referência e unidade só aparecem quando algum campo da seção as usa
        var temReferencia = secao.Campos.Any(c => c.Referencias.Any(r => r.Length > 0));
        var temUnidade = secao.Campos.Any(c => !string.IsNullOrEmpty(c.Unidade));

        container.Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.RelativeColumn(3);
                for (var i = 0; i < colunas; i++) cols.RelativeColumn(2);
                if (temReferencia) for (var i = 0; i < colunas; i++) cols.RelativeColumn(colunas > 1 ? 2 : 3);
                if (temUnidade) cols.RelativeColumn(1.6f);
            });

            table.Header(h =>
            {
                static IContainer Cabecalho(IContainer c) =>
                    c.BorderBottom(0.5f).BorderColor(Colors.Grey.Medium).PaddingVertical(3);

                h.Cell().Element(Cabecalho).Text("Exame").FontSize(8).SemiBold().FontColor(Colors.Grey.Darken2);
                foreach (var titulo in secao.Colunas)
                    h.Cell().Element(Cabecalho).Text(titulo).FontSize(8).SemiBold().FontColor(Colors.Grey.Darken2);
                if (temReferencia)
                    for (var i = 0; i < colunas; i++)
                        h.Cell().Element(Cabecalho).Text(secao.ColunasReferencia.ElementAtOrDefault(i) ?? "Referência")
                            .FontSize(8).SemiBold().FontColor(Colors.Grey.Darken2);
                if (temUnidade)
                    h.Cell().Element(Cabecalho).Text("Unidade").FontSize(8).SemiBold().FontColor(Colors.Grey.Darken2);
            });

            foreach (var campo in secao.Campos)
            {
                static IContainer Celula(IContainer c) =>
                    c.BorderBottom(0.25f).BorderColor(Colors.Grey.Lighten2).PaddingVertical(2.5f);

                table.Cell().Element(Celula).Text(campo.Rotulo);
                for (var i = 0; i < colunas; i++)
                {
                    var valor = campo.Valores.ElementAtOrDefault(i);
                    table.Cell().Element(Celula).Text(string.IsNullOrEmpty(valor) ? "-" : valor).SemiBold();
                }
                if (temReferencia)
                    for (var i = 0; i < colunas; i++)
                        table.Cell().Element(Celula).Text(campo.Referencias.ElementAtOrDefault(i) ?? "")
                            .FontSize(9).FontColor(Colors.Grey.Darken2);
                if (temUnidade)
                    table.Cell().Element(Celula).Text(campo.Unidade ?? "").FontSize(9).FontColor(Colors.Grey.Darken2);
            }
        });
    }

    private static void ComposeFooter(IContainer container, LaudoPdfData data)
    {
        container.PaddingTop(8).Column(col =>
        {
            // Assinatura do responsável técnico
            col.Item().AlignCenter().Width(240).BorderTop(0.75f).BorderColor(Colors.Grey.Darken1)
                .PaddingTop(4).AlignCenter().Text(data.ResponsavelTecnicoNome).Bold();
            col.Item().AlignCenter().Text($"Médico(a) Veterinário(a) - Responsável Técnico(a) - {data.ResponsavelTecnicoCrmv}")
                .FontSize(9);
            col.Item().AlignCenter().Text($"Emitido em {data.DataEmissao:dd/MM/yyyy HH:mm} (horário de Brasília)")
                .FontSize(8).FontColor(Colors.Grey.Medium);
        });
    }
}
