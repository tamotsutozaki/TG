namespace LabPat.Application.Features.TiposExame;

// Padrao: exame do catálogo, com campos fixos e laudo estruturado
public record TipoExameDto(int Id, string Nome, string? Descricao, int PrazoEstimadoDias, bool Ativo, bool Padrao);

public record TipoExameDetalhadoDto(
    int Id,
    string Nome,
    string? Descricao,
    int PrazoEstimadoDias,
    bool Ativo,
    bool Padrao,
    IEnumerable<TemplateLaudoDto> Templates,
    IEnumerable<ExameInsumoDto> Insumos);
