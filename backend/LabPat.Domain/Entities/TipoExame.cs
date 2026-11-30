namespace LabPat.Domain.Entities;

public class TipoExame : EntityBase, ITenantEntity
{
    public string Nome { get; set; } = string.Empty;
    public string? Descricao { get; set; }
    public int PrazoEstimadoDias { get; set; }
    public bool Ativo { get; set; } = true;

    // Exame do catálogo padrão (ex.: "hemograma"): campos fixos, laudo estruturado.
    // Nulo nos exames criados pelo laboratório, que usam modelo de laudo em texto livre.
    public string? CodigoPadrao { get; set; }

    public int LaboratorioId { get; set; }
    public Laboratorio Laboratorio { get; set; } = null!;

    public ICollection<TemplateLaudo> Templates { get; set; } = [];
    public ICollection<ExameInsumo> ExameInsumos { get; set; } = [];
    public ICollection<Solicitacao> Solicitacoes { get; set; } = [];
}
