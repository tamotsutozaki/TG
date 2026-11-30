import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SolicitacaoService } from '../../core/services/solicitacao.service';
import { InsumoService } from '../../core/services/insumo.service';
import { VeterinarioService } from '../../core/services/veterinario.service';
import { LaudoService } from '../../core/services/laudo.service';
import { SolicitacaoDto } from '../../core/models/solicitacao.model';
import { InsumoDto } from '../../core/models/insumo.model';
import { VinculoVeterinario } from '../../core/models/veterinario.model';
import { diasAte, prazoVencido, prontaParaLaudo, venceHoje } from '../../shared/prazos';

/** Grupo da fila de trabalho: solicitações com a mesma próxima ação. */
interface GrupoFila {
  titulo: string;
  ajuda: string;
  icone: string;
  filtro: string;
  acao: string;
  itens: SolicitacaoDto[];
}

/**
 * Painel do laboratório: o que precisa ser feito agora (fila de trabalho e alertas),
 * o que foi feito (concluídos recentes) e como está o ritmo (indicadores dos últimos 30 dias).
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, RouterLink,
    MatCardModule, MatIconModule, MatButtonModule,
    MatProgressSpinnerModule, MatTooltipModule, MatSnackBarModule
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private solicitacaoService = inject(SolicitacaoService);
  private insumoService = inject(InsumoService);
  private veterinarioService = inject(VeterinarioService);
  private laudoService = inject(LaudoService);
  private router = inject(Router);
  private snack = inject(MatSnackBar);

  readonly limiteGrupo = 5;
  readonly diasIndicadores = 30;
  hoje = new Date();
  loading = true;

  // Alertas
  vencidas: SolicitacaoDto[] = [];
  vencemHoje: SolicitacaoDto[] = [];
  estoqueBaixo: InsumoDto[] = [];
  vinculosPendentes: VinculoVeterinario[] = [];

  // Fila de trabalho e concluídos
  fila: GrupoFila[] = [];
  emAndamento = 0;
  concluidasRecentes: SolicitacaoDto[] = [];
  totalSolicitacoes = 0;
  baixandoLaudo: number | null = null;

  // Indicadores do período
  recebidas = 0;
  concluidas = 0;
  tempoMedioDias: number | null = null;
  percentualNoPrazo: number | null = null;

  ngOnInit() {
    forkJoin({
      solicitacoes: this.solicitacaoService.getAll(),
      insumos: this.insumoService.getAll(),
      // Se os vínculos falharem, o painel abre do mesmo jeito (só sem esse alerta)
      vinculos: this.veterinarioService.listar().pipe(catchError(() => of([] as VinculoVeterinario[])))
    }).subscribe({
      next: ({ solicitacoes, insumos, vinculos }) => {
        this.processar(solicitacoes, insumos, vinculos);
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

  get temAlertas(): boolean {
    return this.vencidas.length + this.vencemHoje.length + this.estoqueBaixo.length + this.vinculosPendentes.length > 0;
  }

  private processar(solicitacoes: SolicitacaoDto[], insumos: InsumoDto[], vinculos: VinculoVeterinario[]) {
    this.totalSolicitacoes = solicitacoes.length;
    this.vencidas = solicitacoes.filter(prazoVencido);
    this.vencemHoje = solicitacoes.filter(venceHoje);
    this.estoqueBaixo = insumos.filter(i => i.ativo !== false && i.emEstoqueBaixo);
    this.vinculosPendentes = vinculos.filter(v => v.status === 'Pendente');

    // Fila: mais urgente primeiro (previsão mais antiga; sem previsão vai para o fim)
    const porPrazo = (a: SolicitacaoDto, b: SolicitacaoDto) =>
      (a.dataEstimadaConclusao ? +new Date(a.dataEstimadaConclusao) : Infinity)
      - (b.dataEstimadaConclusao ? +new Date(b.dataEstimadaConclusao) : Infinity);
    const andamento = solicitacoes.filter(s => s.status !== 'Concluido').sort(porPrazo);
    this.emAndamento = andamento.length;
    this.fila = [
      {
        titulo: 'Prontas para laudo', ajuda: 'Amostra recebida ou em análise', icone: 'biotech',
        filtro: 'laudo', acao: 'Emitir laudo', itens: andamento.filter(prontaParaLaudo)
      },
      {
        titulo: 'Novas solicitações', ajuda: 'Avise o veterinário para enviar a amostra', icone: 'inbox',
        filtro: 'Solicitado', acao: 'Abrir', itens: andamento.filter(s => s.status === 'Solicitado')
      },
      {
        titulo: 'Aguardando amostra', ajuda: 'Amostra pedida ao veterinário', icone: 'hourglass_empty',
        filtro: 'AguardandoAmostra', acao: 'Abrir', itens: andamento.filter(s => s.status === 'AguardandoAmostra')
      }
    ].filter(g => g.itens.length > 0);

    const concluidas = solicitacoes
      .filter(s => s.status === 'Concluido' && s.dataConclusao)
      .sort((a, b) => +new Date(b.dataConclusao!) - +new Date(a.dataConclusao!));
    this.concluidasRecentes = concluidas.slice(0, 5);

    // Indicadores dos últimos 30 dias
    const desde = new Date();
    desde.setHours(0, 0, 0, 0);
    desde.setDate(desde.getDate() - this.diasIndicadores);
    const noPeriodo = (d: string | null) => !!d && new Date(d) >= desde;
    this.recebidas = solicitacoes.filter(s => noPeriodo(s.dataCriacao)).length;
    const concluidasPeriodo = concluidas.filter(s => noPeriodo(s.dataConclusao));
    this.concluidas = concluidasPeriodo.length;
    if (concluidasPeriodo.length) {
      const dias = concluidasPeriodo.map(s => (+new Date(s.dataConclusao!) - +new Date(s.dataCriacao)) / 86_400_000);
      this.tempoMedioDias = dias.reduce((a, b) => a + b, 0) / dias.length;
      // No prazo: concluída até o fim do dia previsto
      const comPrevisao = concluidasPeriodo.filter(s => s.dataEstimadaConclusao);
      this.percentualNoPrazo = comPrevisao.length
        ? Math.round(100 * comPrevisao.filter(s => diasAte(s.dataEstimadaConclusao!) >= diasAte(s.dataConclusao!)).length / comPrevisao.length)
        : null;
    } else {
      this.tempoMedioDias = null;
      this.percentualNoPrazo = null;
    }
  }

  /** "atrasada 2 dias", "vence hoje", "vence amanhã", "em 3 dias" */
  prazo(s: SolicitacaoDto): { texto: string; classe: string } | null {
    if (!s.dataEstimadaConclusao) return null;
    const d = diasAte(s.dataEstimadaConclusao);
    if (d < 0) return { texto: `atrasada ${-d} ${-d === 1 ? 'dia' : 'dias'}`, classe: 'atrasada' };
    if (d === 0) return { texto: 'vence hoje', classe: 'hoje' };
    if (d === 1) return { texto: 'vence amanhã', classe: 'proxima' };
    return { texto: `em ${d} dias`, classe: 'folga' };
  }

  /** Há quanto tempo está no status atual (ex.: aguardando amostra há 3 dias). */
  desde(s: SolicitacaoDto): string {
    if (!s.statusDesde) return '';
    const d = -diasAte(s.statusDesde);
    return d <= 0 ? 'desde hoje' : d === 1 ? 'desde ontem' : `há ${d} dias`;
  }

  tempoMedio(): string {
    if (this.tempoMedioDias === null) return '—';
    if (this.tempoMedioDias < 1) return `${Math.max(1, Math.round(this.tempoMedioDias * 24))} h`;
    const dias = this.tempoMedioDias.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    return `${dias} ${this.tempoMedioDias < 1.05 ? 'dia' : 'dias'}`;
  }

  nomesEstoque(): string {
    return this.estoqueBaixo.map(i => i.nome).join(', ');
  }

  verSolicitacoes(filtro: string) {
    this.router.navigate(['/solicitacoes'], { queryParams: filtro ? { filtro } : {} });
  }

  irPara(rota: string) {
    this.router.navigate([rota]);
  }

  abrirSolicitacao(id: number) {
    this.router.navigate(['/solicitacoes', id]);
  }

  baixarLaudo(s: SolicitacaoDto, ev: Event) {
    ev.stopPropagation();
    if (!s.laudoId) return;
    this.baixandoLaudo = s.laudoId;
    this.laudoService.downloadPdf(s.laudoId).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `laudo-${s.codigoPublico}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        this.baixandoLaudo = null;
      },
      error: () => {
        this.baixandoLaudo = null;
        this.snack.open('Não foi possível baixar o laudo.', 'OK', { duration: 4000 });
      }
    });
  }
}
