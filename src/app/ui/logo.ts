import { Component, input } from '@angular/core';

/** Marca Nossi: arco (a família) abraçando a figura âmbar (a criança). */
@Component({
  selector: 'app-logo',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 100 100" role="img" aria-label="Nossi">
      <defs>
        <linearGradient [attr.id]="gid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#4338CA" />
          <stop offset=".55" stop-color="#7C3AED" />
          <stop offset="1" stop-color="#DB2777" />
        </linearGradient>
      </defs>
      <path d="M22 84V50a28 28 0 0 1 56 0v34" fill="none" [attr.stroke]="onDark() ? '#fff' : 'url(#' + gid + ')'" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="50" cy="55" r="9.5" fill="#FBBF24" />
      <path d="M36.5 84a13.5 13.5 0 0 1 27 0z" fill="#FBBF24" />
    </svg>
  `,
  styles: [':host{display:inline-flex}'],
})
export class LogoComponent {
  size = input(34);
  /** Sobre fundo escuro/colorido: arco branco (o degradê some no roxo). */
  onDark = input(false);
  private static n = 0;
  protected gid = `nossi-g${LogoComponent.n++}`;
}
