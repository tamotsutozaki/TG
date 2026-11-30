using LabPat.Application.Common;

namespace LabPat.Application.Features.Laudos;

// Exame padrão: Estrutura com os resultados preenchidos; demais exames: Conteudo em texto livre
public record CreateLaudoInput(int SolicitacaoId, string? Conteudo, EstruturaLaudo? Estrutura = null);
