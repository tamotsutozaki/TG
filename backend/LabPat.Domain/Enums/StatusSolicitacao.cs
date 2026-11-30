namespace LabPat.Domain.Enums;

public enum StatusSolicitacao
{
    Solicitado,
    AguardandoAmostra,
    AmostraRecebida,
    EmAnalise,
    Concluido,
    // Encerrada pelo laboratório antes do laudo (fora do fluxo normal; motivo no histórico)
    Cancelado
}
