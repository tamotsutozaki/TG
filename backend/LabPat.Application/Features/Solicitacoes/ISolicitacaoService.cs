namespace LabPat.Application.Features.Solicitacoes;

public interface ISolicitacaoService
{
    Task<IEnumerable<SolicitacaoDto>> GetAllAsync();
    Task<SolicitacaoDetalhadaDto?> GetByIdAsync(int id);
    Task<SolicitacaoDto> CreateAsync(CreateSolicitacaoInput input);
    Task<SolicitacaoDetalhadaDto?> UpdateStatusAsync(int id, UpdateStatusInput input);
    Task<SolicitacaoDetalhadaDto?> UpdateAsync(int id, UpdateSolicitacaoInput input);
    Task<SolicitacaoDetalhadaDto?> RecusarAmostraAsync(int id, MotivoInput input);
    Task<SolicitacaoDetalhadaDto?> CancelarAsync(int id, MotivoInput input);
    Task<SolicitacaoDetalhadaDto?> ReabrirAsync(int id, MotivoInput input);
    Task<ConsultaPublicaDto?> GetByCodigoPublicoAsync(string codigo);
}
