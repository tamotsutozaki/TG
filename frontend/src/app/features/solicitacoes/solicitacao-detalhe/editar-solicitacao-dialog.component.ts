import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SolicitacaoService } from '../../../core/services/solicitacao.service';
import { TipoExameService } from '../../../core/services/tipo-exame.service';
import { SolicitacaoDetalhadaDto } from '../../../core/models/solicitacao.model';
import { mensagemErro } from '../../../shared/erros';
import {
  LIMITE, MASCARAS, casasDecimais, email, erroCampo, inteiro, semSoEspacos, soLetras, telefone
} from '../../../shared/validacao';

/**
 * Correção dos dados de uma solicitação pelo laboratório (antes do laudo): exame, descrição clínica,
 * tutor e paciente. O veterinário solicitante não é alterado.
 */
@Component({
  selector: 'app-editar-solicitacao-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule, ...MASCARAS],
  template: `
    <h2 mat-dialog-title>Editar solicitação</h2>
    <mat-dialog-content class="conteudo">
      <p class="ajuda">Corrija os dados que vieram errados. Paciente e tutor são atualizados no cadastro deles.
        Depois da emissão do laudo, a solicitação não pode mais ser editada.</p>
      <form [formGroup]="form">
        <h3>Exame</h3>
        <mat-form-field appearance="outline" class="w-100">
          <mat-label>Tipo de Exame</mat-label>
          <mat-select formControlName="tipoExameId">
            @for (t of tipos; track t.id) { <mat-option [value]="t.id">{{ t.nome }}</mat-option> }
          </mat-select>
          <mat-error>{{ erro(form.get('tipoExameId')) }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline" class="w-100">
          <mat-label>Descrição Clínica</mat-label>
          <textarea matInput formControlName="descricaoClinica" rows="3" [maxlength]="limite.descricaoClinica"></textarea>
          <mat-error>{{ erro(form.get('descricaoClinica')) }}</mat-error>
        </mat-form-field>

        <h3>Paciente</h3>
        <div formGroupName="paciente" class="grade">
          <mat-form-field appearance="outline">
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" [maxlength]="limite.nome">
            <mat-error>{{ erro(form.get('paciente.nome')) }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Espécie</mat-label>
            <input matInput formControlName="especie" [maxlength]="limite.especie">
            <mat-error>{{ erro(form.get('paciente.especie')) }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Raça</mat-label>
            <input matInput formControlName="raca" [maxlength]="limite.raca">
            <mat-error>{{ erro(form.get('paciente.raca')) }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Sexo</mat-label>
            <mat-select formControlName="sexo">
              <mat-option value="Macho">Macho</mat-option>
              <mat-option value="Femea">Fêmea</mat-option>
              <mat-option value="NaoInformado">Não informado</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Peso (kg)</mat-label>
            <input matInput type="number" formControlName="pesoKg" min="0" step="0.1">
            <mat-error>{{ erro(form.get('paciente.pesoKg')) }}</mat-error>
          </mat-form-field>
          <div class="idade">
            <mat-form-field appearance="outline">
              <mat-label>Idade (anos)</mat-label>
              <input matInput type="number" formControlName="idadeAnos" min="0" step="1">
              <mat-error>{{ erro(form.get('paciente.idadeAnos')) }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Meses</mat-label>
              <input matInput type="number" formControlName="idadeMeses" min="0" max="11" step="1">
              <mat-error>{{ erro(form.get('paciente.idadeMeses')) }}</mat-error>
            </mat-form-field>
          </div>
        </div>

        <h3>Tutor</h3>
        <div formGroupName="tutor" class="grade">
          <mat-form-field appearance="outline">
            <mat-label>Nome do tutor</mat-label>
            <input matInput formControlName="nome" [maxlength]="limite.nome">
            <mat-error>{{ erro(form.get('tutor.nome')) }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Telefone do tutor</mat-label>
            <input matInput formControlName="telefone" appTelefone inputmode="tel">
            <mat-error>{{ erro(form.get('tutor.telefone')) }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>E-mail do tutor (opcional)</mat-label>
            <input matInput formControlName="email" type="email" [maxlength]="limite.email">
            <mat-error>{{ erro(form.get('tutor.email')) }}</mat-error>
          </mat-form-field>
        </div>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button mat-dialog-close [disabled]="salvando">Cancelar</button>
      <button mat-raised-button color="primary" (click)="salvar()" [disabled]="salvando || form.invalid || form.pristine">
        @if (salvando) { Salvando... } @else { Salvar alterações }
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .conteudo { width: min(640px, 86vw); max-height: 70vh; }
    .ajuda { font-size: 13px; color: #666; margin: 0 0 8px; }
    h3 { font-size: 14px; font-weight: 600; margin: 8px 0 8px; color: #303f9f; }
    .w-100 { width: 100%; }
    .grade { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
    .idade { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
    @media (max-width: 600px) { .grade { grid-template-columns: 1fr; } }
  `]
})
export class EditarSolicitacaoDialogComponent {
  form: FormGroup;
  erro = erroCampo;
  limite = LIMITE;
  salvando = false;
  tipos: { id: number; nome: string }[];

  constructor(
    fb: FormBuilder,
    private ref: MatDialogRef<EditarSolicitacaoDialogComponent, SolicitacaoDetalhadaDto>,
    @Inject(MAT_DIALOG_DATA) public s: SolicitacaoDetalhadaDto,
    private service: SolicitacaoService,
    tipoExameService: TipoExameService,
    private snack: MatSnackBar
  ) {
    // Começa com o exame atual (mesmo que tenha sido desativado depois) e completa com os ativos
    this.tipos = [{ id: s.tipoExame.id, nome: s.tipoExame.nome }];
    tipoExameService.getAll().subscribe(ativos => {
      this.tipos = [...this.tipos, ...ativos.filter(t => t.id !== s.tipoExame.id)]
        .sort((a, b) => a.nome.localeCompare(b.nome));
    });

    const p = s.paciente;
    this.form = fb.group({
      tipoExameId: [s.tipoExame.id, Validators.required],
      descricaoClinica: [s.descricaoClinica ?? '', Validators.maxLength(LIMITE.descricaoClinica)],
      paciente: fb.group({
        nome: [p.nome, [Validators.required, semSoEspacos, Validators.maxLength(LIMITE.nome)]],
        especie: [p.especie, [Validators.required, semSoEspacos, soLetras, Validators.maxLength(LIMITE.especie)]],
        raca: [p.raca ?? '', [soLetras, Validators.maxLength(LIMITE.raca)]],
        sexo: [p.sexo],
        idadeAnos: [p.idadeAnos, [inteiro, Validators.min(0), Validators.max(40)]],
        idadeMeses: [p.idadeMeses, [inteiro, Validators.min(0), Validators.max(11)]],
        pesoKg: [p.pesoKg, [casasDecimais(2), Validators.min(0.01), Validators.max(1500)]]
      }),
      tutor: fb.group({
        nome: [s.tutor.nome, [Validators.required, semSoEspacos, soLetras, Validators.maxLength(LIMITE.nome)]],
        telefone: [s.tutor.telefone, [Validators.required, semSoEspacos, telefone]],
        email: [s.tutor.email ?? '', [email, Validators.maxLength(LIMITE.email)]]
      })
    });
  }

  salvar() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.salvando = true;
    const v = this.form.value;
    // Campo numérico apagado chega como '' ou null: a API espera null
    const numero = (x: unknown) => (x === '' || x === null || x === undefined ? null : Number(x));
    this.service.update(this.s.id, {
      ...v,
      paciente: { ...v.paciente, idadeAnos: numero(v.paciente.idadeAnos),
        idadeMeses: numero(v.paciente.idadeMeses), pesoKg: numero(v.paciente.pesoKg) }
    }).subscribe({
      next: atualizada => {
        this.snack.open('Solicitação atualizada.', 'OK', { duration: 3000 });
        this.ref.close(atualizada);
      },
      error: e => {
        this.salvando = false;
        this.snack.open(mensagemErro(e, 'Não foi possível salvar as alterações.'), 'OK', { duration: 5000 });
      }
    });
  }
}
