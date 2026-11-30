import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  SolicitacaoDto, SolicitacaoDetalhadaDto,
  UpdateStatusInput, ConsultaPublicaDto
} from '../models/solicitacao.model';

@Injectable({ providedIn: 'root' })
export class SolicitacaoService {
  private url = `${environment.apiUrl}/solicitacoes`;

  constructor(private http: HttpClient) {}

  getAll() {
    return this.http.get<SolicitacaoDto[]>(this.url);
  }

  getById(id: number) {
    return this.http.get<SolicitacaoDetalhadaDto>(`${this.url}/${id}`);
  }

  create(input: any) {
    return this.http.post<SolicitacaoDto>(this.url, input);
  }

  updateStatus(id: number, input: UpdateStatusInput) {
    return this.http.put<SolicitacaoDetalhadaDto>(`${this.url}/${id}/status`, input);
  }

  // Laboratório corrige os dados (exame, descrição clínica, paciente e tutor) antes do laudo
  update(id: number, input: any) {
    return this.http.put<SolicitacaoDetalhadaDto>(`${this.url}/${id}`, input);
  }

  // Amostra imprópria: volta a aguardar nova amostra (motivo no histórico)
  recusarAmostra(id: number, motivo: string) {
    return this.http.post<SolicitacaoDetalhadaDto>(`${this.url}/${id}/recusar-amostra`, { motivo });
  }

  cancelar(id: number, motivo: string) {
    return this.http.post<SolicitacaoDetalhadaDto>(`${this.url}/${id}/cancelar`, { motivo });
  }

  // Desfaz o cancelamento: volta ao status anterior (motivo no histórico)
  reabrir(id: number, motivo: string) {
    return this.http.post<SolicitacaoDetalhadaDto>(`${this.url}/${id}/reabrir`, { motivo });
  }

  consultaPublica(codigo: string) {
    return this.http.get<ConsultaPublicaDto>(`${this.url}/consulta/${codigo}`);
  }
}
