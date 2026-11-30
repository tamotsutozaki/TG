import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EstruturaLaudo, LIMITE_LAUDO, SecaoLaudo } from '../core/models/laudo-estruturado.model';

/**
 * Laudo estruturado em três modos:
 * - ver: laudo emitido, só leitura;
 * - preencher: emissão do laudo, o patologista digita os resultados (o resto é fixo);
 * - modelo: o laboratório ajusta referências, unidades e textos fixos (seções e campos não mudam).
 * Edita o objeto recebido diretamente; quem usa envia esse objeto à API.
 */
@Component({
  selector: 'app-laudo-estruturado',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (estrutura.informacoes.length) {
      <div class="informacoes">
        @for (info of estrutura.informacoes; track $index) {
          @if (modo === 'modelo' || (modo === 'preencher' && info.variavel)) {
            <label class="info-editavel">
              <span class="info-rotulo">{{ info.rotulo }}@if (modo === 'modelo' && info.variavel) { <small>(sugestão; muda em cada laudo)</small> }</span>
              <input class="entrada" [(ngModel)]="info.texto" [attr.aria-label]="info.rotulo"
                [maxlength]="limite.textoFixo">
            </label>
          } @else if (info.texto) {
            <p class="info"><span class="info-rotulo">{{ info.rotulo }}:</span> {{ info.texto }}</p>
          }
        }
      </div>
    }

    @for (secao of estrutura.secoes; track $index) {
      <!-- No laudo emitido, seção de texto vazia (ex.: observação não preenchida) não aparece -->
      @if (modo !== 'ver' || secao.tipo !== 'Texto' || secao.texto?.trim()) {
      <section class="secao">
        <h4>{{ secao.titulo }}</h4>

        @if (secao.tipo === 'Texto') {
          @if (modo === 'ver') {
            <p class="texto-livre">{{ secao.texto }}</p>
          } @else {
            <textarea class="entrada" rows="3" [(ngModel)]="secao.texto" [maxlength]="limite.textoSecao"
              [attr.aria-label]="secao.titulo"
              [placeholder]="modo === 'modelo' ? 'Texto padrão (opcional)' : ''"></textarea>
          }
        } @else {
          <div class="tabela" role="table" [attr.aria-label]="secao.titulo" [style.grid-template-columns]="colunasGrid(secao)">
            <div class="linha cabecalho" role="row">
              <span role="columnheader">Exame</span>
              @if (modo !== 'modelo') {
                @for (c of secao.colunas; track $index) { <span role="columnheader">{{ c }}</span> }
              }
              @if (temReferencia(secao)) {
                @for (r of secao.colunasReferencia; track $index) { <span role="columnheader">{{ r }}</span> }
              }
              @if (temUnidade(secao)) { <span role="columnheader">Unidade</span> }
            </div>

            @for (campo of secao.campos; track $index) {
              <div class="linha" role="row">
                <span class="rotulo" role="cell">{{ campo.rotulo }}</span>

                @if (modo !== 'modelo') {
                  @for (c of secao.colunas; track $index; let k = $index) {
                    <span class="valor" role="cell" [attr.data-legenda]="c">
                      @if (modo === 'preencher') {
                        <input class="entrada" [(ngModel)]="campo.valores[k]" [maxlength]="limite.valor"
                          [attr.aria-label]="rotuloValor(secao, campo.rotulo, k)">
                      } @else {
                        <strong>{{ campo.valores[k] || '-' }}</strong>
                      }
                    </span>
                  }
                }

                @if (temReferencia(secao)) {
                  @for (r of secao.colunasReferencia; track $index; let k = $index) {
                    <span class="referencia" role="cell" [attr.data-legenda]="r">
                      @if (modo === 'modelo') {
                        <input class="entrada" [(ngModel)]="campo.referencias[k]" [maxlength]="limite.referencia"
                          [attr.aria-label]="'Referência de ' + rotuloValor(secao, campo.rotulo, k)">
                      } @else {
                        {{ campo.referencias[k] }}
                      }
                    </span>
                  }
                }

                @if (temUnidade(secao)) {
                  <span class="unidade" role="cell" data-legenda="Unidade">
                    @if (modo === 'modelo') {
                      <input class="entrada" [(ngModel)]="campo.unidade" [maxlength]="limite.unidade"
                        [attr.aria-label]="'Unidade de ' + campo.rotulo">
                    } @else {
                      {{ campo.unidade }}
                    }
                  </span>
                }
              </div>
            }
          </div>
        }
      </section>
      }
    }

    @for (nota of estrutura.notas; track $index) {
      @if (modo === 'modelo') {
        <label class="info-editavel nota">
          <span class="info-rotulo">{{ nota.rotulo }}</span>
          <textarea class="entrada" rows="2" [(ngModel)]="nota.texto" [maxlength]="limite.textoFixo"
            [attr.aria-label]="nota.rotulo"></textarea>
        </label>
      } @else if (nota.texto) {
        <p class="info nota"><span class="info-rotulo">{{ nota.rotulo }}:</span> {{ nota.texto }}</p>
      }
    }
  `,
  styles: [`
    :host { display: block; }
    .informacoes { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
    .info { margin: 0; font-size: 14px; }
    .info-rotulo { font-weight: 600; }
    .info-rotulo small { font-weight: 400; color: #757575; margin-left: 4px; }
    .info-editavel { display: flex; flex-direction: column; gap: 4px; font-size: 13px; margin-bottom: 8px; }
    .nota { margin-top: 12px; }

    .secao { margin-top: 16px; }
    h4 {
      margin: 0 0 6px; padding: 4px 8px; font-size: 13px; font-weight: 600; letter-spacing: .4px;
      text-transform: uppercase; background: #eef0f8; color: #303f9f; border-radius: 4px;
    }
    .texto-livre { white-space: pre-wrap; margin: 4px 8px; font-size: 14px; }

    .tabela { display: grid; column-gap: 12px; font-size: 14px; }
    .linha { display: contents; }
    .linha > span { padding: 5px 0; border-bottom: 1px solid #eee; display: flex; align-items: center; min-width: 0; }
    /* sem caixa alta: o µ viraria M */
    .cabecalho > span { font-size: 12px; font-weight: 500; color: #757575; border-bottom-color: #ccc; }
    .rotulo { font-weight: 500; }
    .referencia, .unidade { color: #616161; font-size: 13px; }

    .entrada {
      width: 100%; box-sizing: border-box; font: inherit; font-size: 14px; padding: 6px 8px;
      border: 1px solid #c5c8d4; border-radius: 6px; background: #fff; color: inherit;
    }
    .entrada:focus { outline: 2px solid #3f51b5; outline-offset: -1px; border-color: #3f51b5; }
    textarea.entrada { resize: vertical; }

    /* Celular: cada campo vira um bloco, com a legenda da coluna antes do valor */
    @media (max-width: 600px) {
      .tabela { display: block; }
      .linha.cabecalho { display: none; }
      .linha { display: block; padding: 8px 0; border-bottom: 1px solid #eee; }
      .linha > span { border: 0; padding: 2px 0; }
      .linha > span[data-legenda]::before {
        content: attr(data-legenda); flex: 0 0 42%; font-size: 12px; color: #757575;
      }
    }
  `]
})
export class LaudoEstruturadoComponent {
  @Input({ required: true }) estrutura!: EstruturaLaudo;
  @Input() modo: 'ver' | 'preencher' | 'modelo' = 'ver';
  limite = LIMITE_LAUDO;

  temReferencia(s: SecaoLaudo): boolean {
    return this.modo === 'modelo' || s.campos.some(c => c.referencias.some(r => !!r));
  }

  temUnidade(s: SecaoLaudo): boolean {
    return this.modo === 'modelo' || s.campos.some(c => !!c.unidade);
  }

  colunasGrid(s: SecaoLaudo): string {
    const partes = ['minmax(120px, 1.5fr)'];
    if (this.modo !== 'modelo') partes.push(...s.colunas.map(() => 'minmax(80px, 1fr)'));
    if (this.temReferencia(s)) partes.push(...s.colunasReferencia.map(() => 'minmax(90px, 1.2fr)'));
    if (this.temUnidade(s)) partes.push('minmax(60px, .8fr)');
    return partes.join(' ');
  }

  /** Rótulo acessível de cada entrada: "Eritrograma: Eritrócitos" ou "Contagem diferencial: Segmentados (Relativo (%))" */
  rotuloValor(s: SecaoLaudo, campo: string, coluna: number): string {
    const base = `${s.titulo}: ${campo}`;
    return s.colunas.length > 1 ? `${base} (${s.colunas[coluna]})` : base;
  }
}
