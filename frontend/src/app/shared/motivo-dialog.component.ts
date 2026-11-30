import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { Observable } from 'rxjs';
import { erroCampo, semSoEspacos } from './validacao';

export interface MotivoDialogData {
  titulo: string;
  mensagem: string;
  rotulo: string;
  confirmar: string;
  perigoso?: boolean;
}

/** Confirmação que exige um motivo por escrito (recusa de amostra, cancelamento). */
@Component({
  selector: 'app-motivo-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.titulo }}</h2>
    <mat-dialog-content>
      <p class="mensagem">{{ data.mensagem }}</p>
      <mat-form-field appearance="outline" class="campo">
        <mat-label>{{ data.rotulo }}</mat-label>
        <textarea matInput [formControl]="motivo" rows="3" maxlength="500" cdkFocusInitial></textarea>
        <mat-hint align="end">{{ motivo.value?.length || 0 }}/500</mat-hint>
        <mat-error>{{ erro(motivo) }}</mat-error>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button [mat-dialog-close]="null">Voltar</button>
      <button mat-raised-button [color]="data.perigoso ? 'warn' : 'primary'"
              [disabled]="motivo.invalid" [mat-dialog-close]="motivo.value?.trim()">
        {{ data.confirmar }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .mensagem { margin: 0 0 12px; color: #555; font-size: 14px; }
    .campo { width: min(440px, 80vw); }
  `]
})
export class MotivoDialogComponent {
  erro = erroCampo;
  motivo = new FormControl('', [Validators.required, semSoEspacos, Validators.maxLength(500)]);
  constructor(@Inject(MAT_DIALOG_DATA) public data: MotivoDialogData) {}
}

/** Abre o diálogo e devolve o motivo digitado (ou null se a pessoa voltar). */
export function pedirMotivo(dialog: MatDialog, data: MotivoDialogData): Observable<string | null> {
  return dialog.open(MotivoDialogComponent, { data, maxWidth: '95vw', autoFocus: 'dialog' }).afterClosed();
}
