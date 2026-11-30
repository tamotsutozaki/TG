import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EstruturaLaudo } from '../models/laudo-estruturado.model';

export interface LaudoDto {
  id: number;
  solicitacaoId: number;
  codigoSolicitacao: string;
  tipoExame: string;
  pacienteNome: string;
  conteudo: string;
  responsavelTecnicoNome: string;
  responsavelTecnicoCrmv: string;
  emitidoEm: string;
  // Laudo estruturado (exame padrão); nulo no laudo em texto livre
  estrutura: EstruturaLaudo | null;
  // Só na emissão: insumos que não tinham a quantidade necessária em estoque
  insumosSemEstoque?: string[];
}

@Injectable({ providedIn: 'root' })
export class LaudoService {
  private url = `${environment.apiUrl}/laudos`;

  constructor(private http: HttpClient) {}

  create(solicitacaoId: number, laudo: { conteudo?: string; estrutura?: EstruturaLaudo }) {
    return this.http.post<LaudoDto>(this.url, { solicitacaoId, ...laudo });
  }

  getById(id: number) {
    return this.http.get<LaudoDto>(`${this.url}/${id}`);
  }

  getBySolicitacao(solicitacaoId: number) {
    return this.http.get<LaudoDto>(`${this.url}/solicitacao/${solicitacaoId}`);
  }

  downloadPdf(id: number) {
    return this.http.get(`${this.url}/${id}/pdf`, { responseType: 'blob' });
  }
}
