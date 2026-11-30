using LabPat.Application.Common;

namespace LabPat.Application.Features.TiposExame;

// Estrutura: só nos exames padrão (laudo estruturado); Conteudo: modelo em texto livre
public record TemplateLaudoDto(int Id, string Conteudo, int Versao, DateTime CriadoEm, EstruturaLaudo? Estrutura);
