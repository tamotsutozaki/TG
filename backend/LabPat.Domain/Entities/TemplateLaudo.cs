namespace LabPat.Domain.Entities;

public class TemplateLaudo : EntityBase
{
    public string Conteudo { get; set; } = string.Empty;
    public int Versao { get; set; } = 1;

    // Modelo estruturado (JSON com seções, campos, referências e unidades); nulo no modelo em texto livre
    public string? Estrutura { get; set; }

    public int TipoExameId { get; set; }
    public TipoExame TipoExame { get; set; } = null!;
}
