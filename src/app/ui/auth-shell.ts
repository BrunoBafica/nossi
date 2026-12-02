import { Component, input } from '@angular/core';
import { IconComponent } from './icon';
import { LogoComponent } from './logo';
import { RingComponent } from './ring';

@Component({
  selector: 'app-auth-shell',
  imports: [IconComponent, LogoComponent, RingComponent],
  template: `
    <div class="auth-page">
      <aside class="hero">
        <div class="hero-brand"><app-logo [size]="34" [onDark]="true" /> <span class="wm">nossi</span></div>
        <div>
          <h2>Rotina, responsabilidade e mesada — tudo em um só lugar.</h2>
          <p class="hero-sub">Acompanhe a rotina de cada filho, registre conquistas e veja o resultado do mês em segundos.</p>
          <div class="feats">
            <div class="feat"><span class="ic"><app-icon name="trend" /></span><div><b>Dashboard por filho</b><div class="sm">Gráficos, sequência de dias e pontos de atenção.</div></div></div>
            <div class="feat"><span class="ic"><app-icon name="users" /></span><div><b>Para toda a família</b><div class="sm">Convide o outro responsável; tudo sincroniza.</div></div></div>
            <div class="feat"><span class="ic"><app-icon name="shield" /></span><div><b>Acesso protegido</b><div class="sm">E-mail verificado e verificação em duas etapas.</div></div></div>
          </div>
        </div>
        <div class="preview" aria-hidden="true">
          <div class="pv-top">
            <span class="av" style="background:#fff;color:#4f46e5">A</span>
            <div class="grow"><b>Ana</b><div class="sm" style="opacity:.8">Novembro · 5 dias seguidos</div></div>
            <app-ring [value]="87" [size]="54" color="#fff" />
          </div>
          <div class="pv-bars"><i style="height:55%"></i><i style="height:80%"></i><i style="height:100%"></i><i style="height:70%"></i><i style="height:100%"></i><i style="height:90%"></i><i style="height:100%"></i></div>
          <div class="pv-foot"><span>Saldo do mês</span><b>R$ 48,00</b></div>
        </div>
      </aside>
      <main class="auth-main">
        <div class="auth-card">
          <div class="auth-brand"><app-logo [size]="34" /> <span class="wm">nossi</span></div>
          @if (step() > 0) {
            <ol class="steps" aria-label="Progresso do cadastro">
              @for (s of labels; track s; let i = $index) {
                <li class="step" [class.done]="step() > i + 1" [class.cur]="step() === i + 1"><i></i>{{ s }}</li>
              }
            </ol>
          }
          <ng-content />
        </div>
      </main>
    </div>
  `,
})
export class AuthShellComponent {
  /** 0 = sem indicador; 1 a 4 = etapa atual do cadastro. */
  readonly step = input(0);
  protected readonly labels = ['Conta', 'E-mail', 'Segurança', 'Família'];
}
