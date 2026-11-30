import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SolicitacaoService } from '../../../core/services/solicitacao.service';
import { AuthService } from '../../../core/services/auth.service';
import { SolicitacaoDto } from '../../../core/models/solicitacao.model';
import { emAndamento, prazoVencido, prontaParaLaudo, venceHoje } from '../../../shared/prazos';

@Component({
  selector: 'app-solicitacoes-list',
  standalone: true,
  imports: [
    CommonModule, RouterLink,
    MatTableModule, MatButtonModule, MatIconModule,
    MatCardModule, MatProgressSpinnerModule, MatTooltipModule, MatFormFieldModule, MatSelectModule
  ],
  templateUrl: './solicitacoes-list.component.html',
  styleUrl: './solicitacoes-list.component.scss'
})
export class SolicitacoesListComponent implements OnInit {
  solicitacoes: SolicitacaoDto[] = [];
  filtradas: SolicitacaoDto[] = [];
  // Filtro da lista (vem do dashboard pela URL: ?filtro=andamento, vencidos ou um status)
  filtro = '';
  filtros = [
    { valor: '', rotulo: 'Todas' },
    { valor: 'andamento', rotulo: 'Em andamento' },
    { valor: 'vencidos', rotulo: 'Prazo vencido' },
    { valor: 'hoje', rotulo: 'Vence hoje' },
    { valor: 'laudo', rotulo: 'Prontas para laudo' },
    { valor: 'Solicitado', rotulo: 'Solicitado' },
    { valor: 'AguardandoAmostra', rotulo: 'Aguardando Amostra' },
    { valor: 'AmostraRecebida', rotulo: 'Amostra Recebida' },
    { valor: 'EmAnalise', rotulo: 'Em Análise' },
    { valor: 'Concluido', rotulo: 'Concluído' },
    { valor: 'Cancelado', rotulo: 'Cancelado' }
  ];
  loading = true;
  auth = inject(AuthService);

  // O veterinário vê de qual laboratório é cada solicitação; o laboratório vê quem pediu
  colunas = this.auth.isVeterinario()
    ? ['codigoPublico', 'tipoExame', 'paciente', 'laboratorio', 'status', 'data', 'acoes']
    : ['codigoPublico', 'tipoExame', 'paciente', 'vet', 'status', 'data', 'acoes'];

  statusLabels: Record<string, string> = {
    Solicitado: 'Solicitado',
    AguardandoAmostra: 'Aguardando Amostra',
    AmostraRecebida: 'Amostra Recebida',
    EmAnalise: 'Em Análise',
    Concluido: 'Concluído',
    Cancelado: 'Cancelado'
  };

  constructor(private service: SolicitacaoService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit() {
    this.route.queryParamMap.subscribe(q => {
      const f = q.get('filtro') ?? '';
      this.filtro = this.filtros.some(x => x.valor === f) ? f : '';
      this.aplicarFiltro();
    });
    this.service.getAll().subscribe({
      next: data => { this.solicitacoes = data; this.aplicarFiltro(); this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  mudarFiltro(valor: string) {
    this.router.navigate([], { queryParams: { filtro: valor || null }, replaceUrl: true });
  }

  private aplicarFiltro() {
    // Mesmas regras do dashboard (shared/prazos)
    const regra: Record<string, (s: SolicitacaoDto) => boolean> = {
      '': () => true,
      andamento: emAndamento,
      vencidos: prazoVencido,
      hoje: venceHoje,
      laudo: prontaParaLaudo
    };
    const passa = regra[this.filtro] ?? ((s: SolicitacaoDto) => s.status === this.filtro);
    this.filtradas = this.solicitacoes.filter(passa);
  }

  nova() { this.router.navigate(['/solicitacoes/nova']); }
  abrir(id: number) { this.router.navigate(['/solicitacoes', id]); }
  statusLabel(s: string) { return this.statusLabels[s] ?? s; }
}
