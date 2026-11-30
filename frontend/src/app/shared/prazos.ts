import { SolicitacaoDto } from '../core/models/solicitacao.model';

/** Dias de calendário entre hoje e a data (negativo: já passou). */
export function diasAte(data: string | Date): number {
  const alvo = new Date(data);
  alvo.setHours(0, 0, 0, 0);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((alvo.getTime() - hoje.getTime()) / 86_400_000);
}

/** Nem concluída nem cancelada. */
export const emAndamento = (s: SolicitacaoDto) => s.status !== 'Concluido' && s.status !== 'Cancelado';

/** Não concluída e com previsão antes de hoje. */
export const prazoVencido = (s: SolicitacaoDto) =>
  emAndamento(s) && s.dataEstimadaConclusao != null && diasAte(s.dataEstimadaConclusao) < 0;

/** Não concluída e com previsão para hoje. */
export const venceHoje = (s: SolicitacaoDto) =>
  emAndamento(s) && s.dataEstimadaConclusao != null && diasAte(s.dataEstimadaConclusao) === 0;

/** Amostra recebida ou em análise: o próximo passo é o laudo. */
export const prontaParaLaudo = (s: SolicitacaoDto) => s.status === 'AmostraRecebida' || s.status === 'EmAnalise';
