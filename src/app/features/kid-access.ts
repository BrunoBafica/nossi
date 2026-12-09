import { Component, computed, inject, input, signal } from '@angular/core';
import { ChildAccessService, NewChildAccess } from '../core/child-access.service';
import { Kid } from '../core/models';
import { ToastService } from '../core/toast.service';

/** Cartão "Acesso do filho": gera código + PIN para o filho ver o próprio painel no celular. */
@Component({
  selector: 'app-kid-access',
  template: `
    <div class="card">
      <b>Acesso do filho no celular</b>
      <p class="mut">{{ kid().n }} entra com um código e um PIN e vê a própria rotina, o saldo e o investimento/dízimo. Só pode marcar as tarefas de hoje; não altera mais nada.</p>
      @if (fresh(); as f) {
        <div class="sharebox">
          <p><b>Anote agora: o PIN não aparece de novo.</b></p>
          <p>Endereço: <b>{{ link() }}</b></p>
          <p>Código: <b>{{ f.code }}</b> · PIN: <b>{{ f.pin }}</b></p>
          <div class="row">
            <a class="btn sm primary" [href]="wa(f)" target="_blank" rel="noopener">Enviar por WhatsApp</a>
            <button class="btn sm" (click)="copy(f)">Copiar</button>
            <button class="btn sm" (click)="fresh.set(null)">Já anotei</button>
          </div>
        </div>
      } @else if (mine().length) {
        <p class="sm"><b>Acesso ativo.</b> O PIN não pode ser consultado; se foi esquecido, gere um novo acesso (o antigo deixa de valer).</p>
        <div class="row">
          <button class="btn" [disabled]="busy()" (click)="generate()">Gerar novo acesso</button>
          <button class="btn dang" [disabled]="busy()" (click)="revoke()">Desativar acesso</button>
        </div>
      } @else {
        <div class="row"><button class="btn primary" [disabled]="busy()" (click)="generate()">Gerar acesso para {{ kid().n }}</button></div>
      }
      @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
    </div>
  `,
})
export class KidAccessComponent {
  private readonly access = inject(ChildAccessService);
  private readonly toast = inject(ToastService);
  readonly kid = input.required<Kid>();
  protected readonly fresh = signal<NewChildAccess | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly mine = computed(() => this.access.list().filter((x) => x.kidId === this.kid().id));
  protected readonly link = () => `${location.origin}/crianca`;

  protected wa(f: NewChildAccess) {
    return `https://wa.me/?text=${encodeURIComponent(this.text(f))}`;
  }
  private text(f: NewChildAccess) {
    return `Oi, ${this.kid().n}! Seu acesso ao Nossi: ${this.link()}?c=${f.code}\nCódigo: ${f.code}\nPIN: ${f.pin}`;
  }
  protected async copy(f: NewChildAccess) {
    try { await navigator.clipboard.writeText(this.text(f)); this.toast.ok('Acesso copiado.'); } catch { this.toast.error('Não consegui copiar.'); }
  }

  protected async generate() {
    this.error.set(''); this.busy.set(true);
    try { this.fresh.set(await this.access.generate(this.kid().id, this.kid().n)); }
    catch (e) { this.error.set((e as { code?: string })?.code === 'auth/operation-not-allowed' ? 'Cadastro por e-mail/senha está desativado no Firebase.' : 'Não deu para gerar o acesso agora. Tente de novo.'); }
    finally { this.busy.set(false); }
  }
  protected async revoke() {
    if (!confirm(`Desativar o acesso de ${this.kid().n}?`)) return;
    this.busy.set(true);
    try { for (const m of this.mine()) await this.access.revoke(m.uid); this.toast.ok('Acesso desativado.'); }
    catch { this.error.set('Não deu para desativar agora.'); }
    finally { this.busy.set(false); }
  }
}
