/**
 * Laudo estruturado (exames padrão): o modelo traz seções, campos, referências e unidades;
 * na emissão, o patologista preenche só os resultados. Igual ao EstruturaLaudo do backend.
 */
export interface EstruturaLaudo {
  informacoes: InformacaoLaudo[];
  secoes: SecaoLaudo[];
  notas: InformacaoLaudo[];
}

export interface InformacaoLaudo {
  rotulo: string;
  texto: string;
  /** true: o patologista confirma ou muda em cada laudo (ex.: método de coleta) */
  variavel: boolean;
}

export interface SecaoLaudo {
  titulo: string;
  tipo: 'Tabela' | 'Texto';
  colunas: string[];
  colunasReferencia: string[];
  campos: CampoLaudo[];
  texto: string | null;
}

export interface CampoLaudo {
  rotulo: string;
  unidade: string | null;
  referencias: string[];
  valores: string[];
}

/** Limites iguais aos do backend (EstruturaLaudoRegras). */
export const LIMITE_LAUDO = {
  valor: 100,
  referencia: 100,
  unidade: 30,
  textoFixo: 1000,
  textoSecao: 5000
} as const;

export function copiarEstrutura(e: EstruturaLaudo): EstruturaLaudo {
  return JSON.parse(JSON.stringify(e));
}

/** Algum resultado preenchido (o backend exige pelo menos um). */
export function temResultado(e: EstruturaLaudo): boolean {
  return e.secoes.some(s => s.tipo === 'Texto'
    ? !!s.texto?.trim()
    : s.campos.some(c => c.valores.some(v => !!v?.trim())));
}
