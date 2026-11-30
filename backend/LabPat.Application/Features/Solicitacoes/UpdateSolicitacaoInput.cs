namespace LabPat.Application.Features.Solicitacoes;

// Correção dos dados pelo laboratório (antes da emissão do laudo); o veterinário solicitante não muda
public record UpdateSolicitacaoInput(
    int TipoExameId,
    string? DescricaoClinica,
    TutorInput Tutor,
    PacienteInput Paciente);
