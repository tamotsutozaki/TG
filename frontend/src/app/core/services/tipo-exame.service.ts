import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { TipoExameDto, TipoExameDetalhadoDto, CreateTipoExameInput, TemplateLaudoDto } from '../models/tipo-exame.model';
import { EstruturaLaudo } from '../models/laudo-estruturado.model';

@Injectable({ providedIn: 'root' })
export class TipoExameService {
  private url = `${environment.apiUrl}/tipos-exame`;

  constructor(private http: HttpClient) {}

  // laboratorioId: usado pelo veterinário (laboratório com vínculo aprovado)
  // incluirInativos: usado na tela de tipos de exame, para o laboratório poder reativar
  getAll(laboratorioId?: number, incluirInativos = false) {
    let params = new HttpParams();
    if (laboratorioId) params = params.set('laboratorioId', laboratorioId);
    if (incluirInativos) params = params.set('incluirInativos', true);
    return this.http.get<TipoExameDto[]>(this.url, { params });
  }

  getById(id: number) {
    return this.http.get<TipoExameDetalhadoDto>(`${this.url}/${id}`);
  }

  create(input: CreateTipoExameInput) {
    return this.http.post<TipoExameDto>(this.url, input);
  }

  update(id: number, input: any) {
    return this.http.put<TipoExameDto>(`${this.url}/${id}`, input);
  }

  delete(id: number) {
    return this.http.delete(`${this.url}/${id}`);
  }

  // Exame padrão envia a estrutura (referências, unidades e textos); os demais, o texto do modelo
  addTemplate(id: number, modelo: { conteudo?: string; estrutura?: EstruturaLaudo }) {
    return this.http.post<TemplateLaudoDto>(`${this.url}/${id}/templates`, modelo);
  }

  vincularInsumo(id: number, insumoId: number, quantidadeConsumida: number) {
    return this.http.post(`${this.url}/${id}/insumos`, { insumoId, quantidadeConsumida });
  }

  desvincularInsumo(id: number, insumoId: number) {
    return this.http.delete(`${this.url}/${id}/insumos/${insumoId}`);
  }
}
