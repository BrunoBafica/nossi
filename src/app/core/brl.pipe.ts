import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  /** Recebe centavos. */
  transform(v: number): string {
    return (v / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
