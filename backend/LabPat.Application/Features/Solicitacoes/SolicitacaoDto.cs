using LabPat.Domain.Enums;

namespace LabPat.Application.Features.Solicitacoes;

public record SolicitacaoDto(
    int Id,
    string CodigoPublico,
    StatusSolicitacao Status,
    string TipoExameNome,
    string PacienteNome,
    string VetSolicitanteNome,
    string LaboratorioNome,
    DateTime DataCriacao,
    DateTime? DataEstimadaConclusao,
    // Para o dashboard: espécie, conclusão, laudo (PDF) e desde quando está no status atual
    string PacienteEspecie = "",
    DateTime? DataConclusao = null,
    int? LaudoId = null,
    DateTime? StatusDesde = null);

public record SolicitacaoDetalhadaDto(
    int Id,
    string CodigoPublico,
    StatusSolicitacao Status,
    MetodoEntrada MetodoEntrada,
    string? DescricaoClinica,
    string? ObservacoesInternas,
    string? ArquivoEntradaUrl,
    DateTime DataCriacao,
    DateTime? DataEstimadaConclusao,
    DateTime? DataConclusao,
    string LaboratorioNome,
    TipoExameResumoDto TipoExame,
    PacienteResumoDto Paciente,
    TutorResumoDto Tutor,
    VetSolicitanteResumoDto VetSolicitante,
    IEnumerable<HistoricoStatusDto> Historico);

public record TipoExameResumoDto(int Id, string Nome, int PrazoEstimadoDias);

public record PacienteResumoDto(
    int Id, string Nome, string Especie, string? Raca,
    SexoPaciente Sexo, int? IdadeAnos, int? IdadeMeses, decimal? PesoKg);

public record TutorResumoDto(int Id, string Nome, string Telefone, string? Email);

public record VetSolicitanteResumoDto(
    int Id, string Nome, string CrmvNumero, string CrmvEstado,
    string? Email, string? Telefone);

public record HistoricoStatusDto(
    StatusSolicitacao StatusAnterior,
    StatusSolicitacao StatusNovo,
    DateTime AlteradoEm,
    string? Observacao);

public record ConsultaPublicaDto(
    string CodigoPublico,
    string LaboratorioNome,
    string Status,
    string TipoExame,
    string PacienteNome,
    DateTime DataCriacao,
    DateTime? DataEstimadaConclusao);
