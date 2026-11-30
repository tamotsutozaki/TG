import { Directive, HostListener, inject } from '@angular/core';
import { NgControl, ValidatorFn } from '@angular/forms';

/**
 * Campo de UF com busca: o usuário digita a sigla ou o nome do estado ("sp", "são", "para")
 * e escolhe na lista filtrada (mat-autocomplete). O valor gravado é sempre a sigla.
 */
export const UF_LISTA: { sigla: string; nome: string }[] = [
  { sigla: 'AC', nome: 'Acre' }, { sigla: 'AL', nome: 'Alagoas' }, { sigla: 'AP', nome: 'Amapá' },
  { sigla: 'AM', nome: 'Amazonas' }, { sigla: 'BA', nome: 'Bahia' }, { sigla: 'CE', nome: 'Ceará' },
  { sigla: 'DF', nome: 'Distrito Federal' }, { sigla: 'ES', nome: 'Espírito Santo' }, { sigla: 'GO', nome: 'Goiás' },
  { sigla: 'MA', nome: 'Maranhão' }, { sigla: 'MT', nome: 'Mato Grosso' }, { sigla: 'MS', nome: 'Mato Grosso do Sul' },
  { sigla: 'MG', nome: 'Minas Gerais' }, { sigla: 'PA', nome: 'Pará' }, { sigla: 'PB', nome: 'Paraíba' },
  { sigla: 'PR', nome: 'Paraná' }, { sigla: 'PE', nome: 'Pernambuco' }, { sigla: 'PI', nome: 'Piauí' },
  { sigla: 'RJ', nome: 'Rio de Janeiro' }, { sigla: 'RN', nome: 'Rio Grande do Norte' },
  { sigla: 'RS', nome: 'Rio Grande do Sul' }, { sigla: 'RO', nome: 'Rondônia' }, { sigla: 'RR', nome: 'Roraima' },
  { sigla: 'SC', nome: 'Santa Catarina' }, { sigla: 'SP', nome: 'São Paulo' }, { sigla: 'SE', nome: 'Sergipe' },
  { sigla: 'TO', nome: 'Tocantins' }
];

const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Estados cuja sigla ou nome contém o texto digitado (a sigla exata vem primeiro). */
export function filtrarUfs(texto: unknown): { sigla: string; nome: string }[] {
  const t = normalizar(String(texto ?? ''));
  if (!t) return UF_LISTA;
  const encontrados = UF_LISTA.filter(u => u.sigla.toLowerCase().includes(t) || normalizar(u.nome).includes(t));
  return encontrados.sort((a, b) => Number(b.sigla.toLowerCase() === t) - Number(a.sigla.toLowerCase() === t));
}

/** A UF precisa ser uma das siglas da lista. */
export const ufValida: ValidatorFn = c =>
  !c.value || UF_LISTA.some(u => u.sigla === c.value) ? null : { uf: true };

/**
 * Ao sair do campo, converte o texto digitado na sigla quando não há dúvida:
 * sigla ou nome exatos, ou um único estado encontrado.
 */
@Directive({ selector: 'input[appUf]', standalone: true })
export class UfDirective {
  private control = inject(NgControl, { self: true });

  @HostListener('blur')
  aoSair() {
    const texto = String(this.control.value ?? '');
    if (!texto.trim()) return;
    const t = normalizar(texto);
    const exato = UF_LISTA.find(u => u.sigla.toLowerCase() === t || normalizar(u.nome) === t);
    const encontrados = filtrarUfs(texto);
    const sigla = exato?.sigla ?? (encontrados.length === 1 ? encontrados[0].sigla : null);
    if (sigla && sigla !== texto) this.control.control?.setValue(sigla);
  }
}
