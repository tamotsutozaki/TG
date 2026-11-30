import { EstruturaLaudo } from './laudo-estruturado.model';

export interface TipoExameDto {
  id: number;
  nome: string;
  descricao: string | null;
  prazoEstimadoDias: number;
  ativo: boolean;
  /** Exame do catálogo: campos fixos e laudo estruturado */
  padrao: boolean;
}

export interface TipoExameDetalhadoDto extends TipoExameDto {
  templates: TemplateLaudoDto[];
  insumos: ExameInsumoDto[];
}

export interface TemplateLaudoDto {
  id: number;
  conteudo: string;
  versao: number;
  criadoEm: string;
  /** Só nos exames padrão */
  estrutura: EstruturaLaudo | null;
}

export interface ExameInsumoDto {
  insumoId: number;
  insumoNome: string;
  unidadeMedida: string;
  quantidadeConsumida: number;
  insumoAtivo: boolean;
}

export interface CreateTipoExameInput {
  nome: string;
  descricao?: string;
  prazoEstimadoDias: number;
}
