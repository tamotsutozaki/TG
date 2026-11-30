import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatStepperModule } from '@angular/material/stepper';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { EditarSolicitacaoDialogComponent } from './editar-solicitacao-dialog.component';
import { pedirMotivo } from '../../../shared/motivo-dialog.component';
import { SolicitacaoService } from '../../../core/services/solicitacao.service';
import { LaudoService, LaudoDto } from '../../../core/services/laudo.service';
import { TipoExameService } from '../../../core/services/tipo-exame.service';
import { AuthService } from '../../../core/services/auth.service';
import { TemplateLaudoDto } from '../../../core/models/tipo-exame.model';
import { HistoricoStatusDto, SolicitacaoDetalhadaDto, StatusSolicitacao } from '../../../core/models/solicitacao.model';
import { METODO_ENTRADA_LABEL, SEXO_LABEL } from '../../../shared/formatadores';

import { mensagemErro } from '../../../shared/erros';
import { LIMITE, erroCampo, semSoEspacos } from '../../../shared/validacao';
import { LaudoEstruturadoComponent } from '../../../shared/laudo-estruturado.component';
import { EstruturaLaudo, copiarEstrutura, temResultado } from '../../../core/models/laudo-estruturado.model';
@Component({
  selector: 'app-solicitacao-detalhe',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatCardModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule,
    MatSelectModule, MatFormFieldModule, MatInputModule,
    MatDividerModule, MatSnackBarModule, MatStepperModule, LaudoEstruturadoComponent, MatDialogModule
  ],
  templateUrl: './solicitacao-detalhe.component.html',
  styleUrl: './solicitacao-detalhe.component.scss'
})
export class SolicitacaoDetalheComponent implements OnInit {
  solicitacao: SolicitacaoDetalhadaDto | null = null;
  laudo: LaudoDto | null = null;
  loading = true;

  naoEncontrada = false;
  // Sem validação de obrigatório: o botão já fica desabilitado sem escolha, e o campo ficava vermelho à toa
  novoStatus = new FormControl<StatusSolicitacao | null>(null);
  observacao = new FormControl('', Validators.maxLength(LIMITE.observacao));
  laudoConteudo = new FormControl('', [Validators.required, semSoEspacos, Validators.maxLength(LIMITE.laudo)]);
  limite = LIMITE;
  erro = erroCampo;

  atualizandoStatus = false;
  emitindoLaudo = false;
  baixandoPdf = false;
  mostrarFormLaudo = false;
  carregandoTemplate = false;
  temTemplate = false;
  // Exame padrão: resultados preenchidos nos campos do modelo (no lugar do texto livre)
  estruturaLaudo: EstruturaLaudo | null = null;

  statusOrdem: StatusSolicitacao[] = [
    'Solicitado', 'AguardandoAmostra', 'AmostraRecebida', 'EmAnalise', 'Concluido'
  ];

  statusLabels: Record<string, string> = {
    Solicitado: 'Solicitado',
    AguardandoAmostra: 'Aguardando Amostra',
    AmostraRecebida: 'Amostra Recebida',
    EmAnalise: 'Em Análise',
    Concluido: 'Concluído',
    Cancelado: 'Cancelado'
  };

  proximos: StatusSolicitacao[] = [];

  sexoLabel = SEXO_LABEL;
  metodoLabel = METODO_ENTRADA_LABEL;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private solicitacaoService: SolicitacaoService,
    private laudoService: LaudoService,
    private tipoExameService: TipoExameService,
    private auth: AuthService,
    private snack: MatSnackBar,
    private dialog: MatDialog
  ) {}

  get isPatologista() {
    return this.auth.isPatologista();
  }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.carregar(id);
  }

  carregar(id: number) {
    this.loading = true;
    this.solicitacaoService.getById(id).subscribe({
      next: s => {
        this.solicitacao = s;
        this.loading = false;
        this.calcularProximos();
        if (s.status === 'Concluido') this.carregarLaudo(s.id);
      },
      error: () => { this.loading = false; this.naoEncontrada = true; }
    });
  }

  carregarLaudo(sid: number) {
    this.laudoService.getBySolicitacao(sid).subscribe({
      next: l => this.laudo = l,
      error: () => {}
    });
  }

  calcularProximos() {
    if (!this.solicitacao) return;
    if (this.solicitacao.status === 'Cancelado') { this.proximos = []; return; }
    const idx = this.statusOrdem.indexOf(this.solicitacao.status);
    // "Concluído" não é escolhido aqui: a solicitação é concluída ao emitir o laudo
    this.proximos = this.statusOrdem.slice(idx + 1).filter(s => s !== 'Concluido');
  }

  get statusAtualIndex(): number {
    if (!this.solicitacao) return 0;
    // Cancelada: a linha do tempo mostra até onde chegou antes do cancelamento
    const status = this.cancelamento?.statusAnterior ?? this.solicitacao.status;
    return this.statusOrdem.indexOf(status);
  }

  private get ultimoHistorico(): HistoricoStatusDto | undefined {
    const h = this.solicitacao?.historico ?? [];
    return h[h.length - 1];
  }

  /** Registro do cancelamento (status Cancelado). */
  get cancelamento(): HistoricoStatusDto | undefined {
    return this.solicitacao?.status === 'Cancelado' ? this.ultimoHistorico : undefined;
  }

  /** Motivo da última recusa, enquanto a solicitação espera a nova amostra. */
  get motivoRecusa(): string | null {
    const h = this.ultimoHistorico;
    return this.solicitacao?.status === 'AguardandoAmostra' && h?.observacao?.startsWith('Amostra recusada:')
      ? h.observacao.replace('Amostra recusada:', '').trim() : null;
  }

  motivoCancelamento(): string {
    return this.cancelamento?.observacao?.replace(/^Cancelada:\s*/, '') ?? '';
  }

  get podeRecusarAmostra(): boolean {
    return this.isPatologista && (this.solicitacao?.status === 'AmostraRecebida' || this.solicitacao?.status === 'EmAnalise');
  }

  get podeCancelar(): boolean {
    const s = this.solicitacao?.status;
    return this.isPatologista && !!s && s !== 'Concluido' && s !== 'Cancelado';
  }

  recusarAmostra() {
    if (!this.solicitacao) return;
    pedirMotivo(this.dialog, {
      titulo: 'Recusar amostra',
      mensagem: 'A solicitação volta para "Aguardando amostra" e o veterinário vê o motivo no histórico.',
      rotulo: 'Motivo da recusa (ex.: amostra hemolisada)',
      confirmar: 'Recusar amostra',
      perigoso: true
    }).subscribe(motivo => {
      if (!motivo || !this.solicitacao) return;
      this.solicitacaoService.recusarAmostra(this.solicitacao.id, motivo).subscribe({
        next: s => this.aposMudarStatus(s, 'Amostra recusada. Aguardando nova amostra.'),
        error: e => this.snack.open(mensagemErro(e, 'Não foi possível recusar a amostra.'), 'OK', { duration: 5000 })
      });
    });
  }

  cancelar() {
    if (!this.solicitacao) return;
    pedirMotivo(this.dialog, {
      titulo: 'Cancelar solicitação',
      mensagem: 'A solicitação é encerrada sem laudo. Essa ação não pode ser desfeita.',
      rotulo: 'Motivo do cancelamento',
      confirmar: 'Cancelar solicitação',
      perigoso: true
    }).subscribe(motivo => {
      if (!motivo || !this.solicitacao) return;
      this.solicitacaoService.cancelar(this.solicitacao.id, motivo).subscribe({
        next: s => this.aposMudarStatus(s, 'Solicitação cancelada.'),
        error: e => this.snack.open(mensagemErro(e, 'Não foi possível cancelar a solicitação.'), 'OK', { duration: 5000 })
      });
    });
  }

  get podeReabrir(): boolean {
    return this.isPatologista && this.solicitacao?.status === 'Cancelado';
  }

  reabrir() {
    if (!this.solicitacao) return;
    pedirMotivo(this.dialog, {
      titulo: 'Reabrir solicitação',
      mensagem: 'A solicitação volta ao status em que estava antes do cancelamento, com o mesmo código.',
      rotulo: 'Motivo da reabertura',
      confirmar: 'Reabrir solicitação'
    }).subscribe(motivo => {
      if (!motivo || !this.solicitacao) return;
      this.solicitacaoService.reabrir(this.solicitacao.id, motivo).subscribe({
        next: s => this.aposMudarStatus(s, 'Solicitação reaberta.'),
        error: e => this.snack.open(mensagemErro(e, 'Não foi possível reabrir a solicitação.'), 'OK', { duration: 5000 })
      });
    });
  }

  private aposMudarStatus(s: SolicitacaoDetalhadaDto, aviso: string) {
    this.solicitacao = s;
    this.mostrarFormLaudo = false;
    this.estruturaLaudo = null;
    this.novoStatus.reset();
    this.calcularProximos();
    this.snack.open(aviso, 'OK', { duration: 4000 });
  }

  atualizarStatus() {
    if (!this.solicitacao || !this.novoStatus.value) return;
    this.atualizandoStatus = true;
    this.solicitacaoService.updateStatus(this.solicitacao.id, {
      novoStatus: this.novoStatus.value,
      observacao: this.observacao.value ?? undefined
    }).subscribe({
      next: s => {
        this.solicitacao = s;
        this.novoStatus.reset();
        this.observacao.reset();
        this.atualizandoStatus = false;
        this.calcularProximos();
        this.snack.open('Status atualizado.', 'OK', { duration: 3000 });
      },
      error: () => { this.atualizandoStatus = false; }
    });
  }

  abrirFormLaudo() {
    this.mostrarFormLaudo = true;
    if (!this.solicitacao || this.laudoConteudo.value || this.estruturaLaudo) return;

    this.carregandoTemplate = true;
    this.tipoExameService.getById(this.solicitacao.tipoExame.id).subscribe({
      next: tipo => {
        const template = tipo.templates
          .reduce<TemplateLaudoDto | null>(
            (maior, t) => (!maior || t.versao > maior.versao ? t : maior), null);
        if (template?.estrutura) {
          this.estruturaLaudo = copiarEstrutura(template.estrutura);
        } else if (template) {
          this.laudoConteudo.setValue(template.conteudo);
          this.temTemplate = true;
        }
        this.carregandoTemplate = false;
      },
      error: () => { this.carregandoTemplate = false; }
    });
  }

  get podeEmitir(): boolean {
    return this.estruturaLaudo ? temResultado(this.estruturaLaudo) : this.laudoConteudo.valid;
  }

  emitirLaudo() {
    if (!this.solicitacao || !this.podeEmitir) return;
    this.emitindoLaudo = true;
    const laudo = this.estruturaLaudo
      ? { estrutura: this.estruturaLaudo }
      : { conteudo: this.laudoConteudo.value ?? '' };
    this.laudoService.create(this.solicitacao.id, laudo).subscribe({
      next: l => {
        this.laudo = l;
        this.estruturaLaudo = null;
        this.emitindoLaudo = false;
        this.mostrarFormLaudo = false;
        this.carregar(this.solicitacao!.id);
        const faltando = l.insumosSemEstoque ?? [];
        if (faltando.length) {
          this.snack.open(`Laudo emitido. Atenção: estoque insuficiente de ${faltando.join(', ')}.`, 'OK', { duration: 8000 });
        } else {
          this.snack.open('Laudo emitido.', 'OK', { duration: 3000 });
        }
      },
      error: e => {
        this.emitindoLaudo = false;
        this.snack.open(mensagemErro(e, 'Não foi possível emitir o laudo.'), 'OK', { duration: 5000 });
      }
    });
  }

  downloadPdf() {
    if (!this.laudo) return;
    this.baixandoPdf = true;
    this.laudoService.downloadPdf(this.laudo.id).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `laudo-${this.laudo!.id}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        this.baixandoPdf = false;
      },
      error: () => { this.baixandoPdf = false; }
    });
  }

  get podeEditar(): boolean {
    return this.isPatologista && !!this.solicitacao
      && this.solicitacao.status !== 'Concluido' && this.solicitacao.status !== 'Cancelado';
  }

  editar() {
    if (!this.solicitacao) return;
    this.dialog.open(EditarSolicitacaoDialogComponent, { data: this.solicitacao, maxWidth: '95vw', autoFocus: false })
      .afterClosed().subscribe(atualizada => {
        if (!atualizada) return;
        this.solicitacao = atualizada;
        // O exame pode ter mudado: o modelo de laudo carregado deixa de valer
        this.estruturaLaudo = null;
        this.laudoConteudo.reset('');
        this.temTemplate = false;
        this.mostrarFormLaudo = false;
      });
  }

  get idade(): string | null {
    const p = this.solicitacao?.paciente;
    if (!p || (p.idadeAnos == null && p.idadeMeses == null)) return null;
    const anos = p.idadeAnos != null ? `${p.idadeAnos} ano${p.idadeAnos === 1 ? '' : 's'}` : '';
    const meses = p.idadeMeses ? `${p.idadeMeses} ${p.idadeMeses === 1 ? 'mês' : 'meses'}` : '';
    return [anos, meses].filter(Boolean).join(' e ');
  }

  voltar() { this.router.navigate(['/solicitacoes']); }
  statusLabel(s: string) { return this.statusLabels[s] ?? s; }
}
