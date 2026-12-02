import { Type } from "@angular/core";
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../core/auth.service';
import { StoreService } from '../core/store.service';
import { AuthService as DemoAuth } from '../demo/auth.service.demo';
import { FamilyService } from '../core/family.service';
import { FirestoreGateway } from '../core/firestore.gateway';
import { FamilyService as DemoFamily } from '../demo/family.service.demo';
import { FirestoreGateway as DemoGateway } from '../demo/firestore.gateway.demo';
import { ActivitiesComponent } from './activities';
import { KidDashboardComponent } from './kid-dashboard';
import { KidMonthComponent } from './kid-month';
import { KidRoutineComponent } from './kid-routine';
import { KidTodayComponent } from './kid-today';
import { OverviewComponent } from './overview';

const demoProviders = () => [
  provideRouter([]),
  { provide: AuthService, useClass: DemoAuth },
  { provide: FamilyService, useClass: DemoFamily },
  { provide: FirestoreGateway, useClass: DemoGateway },
];

/** Cria o store real sobre o gateway em memória e espera os dados de exemplo chegarem. */
async function setup() {
  TestBed.configureTestingModule({ providers: demoProviders() });
  const store = TestBed.inject(StoreService);
  TestBed.tick();
  await new Promise((r) => setTimeout(r, 10));
  return store.state().kids[0].id;
}

describe('telas (smoke) com dados de exemplo', () => {
  it('renderiza o dashboard geral', async () => {
    await setup();
    const f = TestBed.createComponent(OverviewComponent);
    await f.whenStable();
    const t = f.nativeElement.textContent as string;
    expect(t).toContain('Olá, Demo!');
    expect(t).toContain('Saldo da família');
    expect(t).toContain('Ana');
    expect(t).toContain('Pedro');
    expect(f.nativeElement.querySelectorAll('svg').length).toBeGreaterThan(2);
  });

  it('renderiza o painel do filho com gráficos', async () => {
    const id = await setup();
    const f = TestBed.createComponent(KidDashboardComponent);
    f.componentRef.setInput('id', id);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Saldo do mês');
    expect(el.querySelectorAll('app-bar-chart rect').length).toBeGreaterThan(5);
    expect(el.querySelector('app-line-chart path')).not.toBeNull();
  });

  it('renderiza hoje, rotina, relatório e atividades', async () => {
    const id = await setup();
    for (const C of [KidTodayComponent, KidRoutineComponent, KidMonthComponent] as unknown as Type<unknown>[]) {
      const f = TestBed.createComponent(C);
      f.componentRef.setInput('id', id);
      await f.whenStable();
      expect((f.nativeElement as HTMLElement).textContent!.length).toBeGreaterThan(20);
    }
    const a = TestBed.createComponent(ActivitiesComponent);
    await a.whenStable();
    expect((a.nativeElement as HTMLElement).textContent).toContain('Bônus');
  });
});

import { passwordStrength } from '../ui/password-field';
import { AuthComponent } from './auth';
import { VerifyEmailComponent } from './verify-email';
import { OtpInputComponent } from '../ui/otp-input';

describe('login e componentes de autenticação', () => {
  it('força da senha', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abc')).toBe(1);
    expect(passwordStrength('Abcdefgh12')).toBeGreaterThanOrEqual(2);
    expect(passwordStrength('Abcdefghijk1234!')).toBe(4);
  });

  it('renderiza login, alterna para cadastro e mostra medidor', async () => {
    TestBed.configureTestingModule({ providers: demoProviders() });
    const f = TestBed.createComponent(AuthComponent);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Bem-vindo de volta');
    (el.querySelectorAll('.seg button')[1] as HTMLButtonElement).click();
    await f.whenStable();
    expect(el.textContent).toContain('Crie sua conta');
    expect(el.querySelectorAll('input').length).toBe(3);
    const pwd = el.querySelector('input[type=password]') as HTMLInputElement;
    pwd.value = 'Abcdefghijk1234!';
    pwd.dispatchEvent(new Event('input'));
    await f.whenStable();
    expect(el.querySelector('.meter')?.getAttribute('data-l')).toBe('4');
  });

  it('renderiza a confirmação de e-mail', async () => {
    TestBed.configureTestingModule({ providers: demoProviders() });
    const f = TestBed.createComponent(VerifyEmailComponent);
    await f.whenStable();
    expect(f.nativeElement.textContent).toContain('Confirme seu e-mail');
    f.destroy();
  });

  it('campo OTP aceita colagem de 6 dígitos', async () => {
    TestBed.configureTestingModule({});
    const f = TestBed.createComponent(OtpInputComponent);
    let done = '';
    f.componentInstance.complete.subscribe((v) => (done = v));
    await f.whenStable();
    const ev = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(ev, 'clipboardData', { value: { getData: () => '123 456' } });
    (f.nativeElement.querySelector('.otp') as HTMLElement).dispatchEvent(ev);
    await f.whenStable();
    expect(done).toBe('123456');
    expect(f.componentInstance.value()).toBe('123456');
  });
});

import { AccountComponent } from './account';
import { KidFinanceComponent } from './kid-finance';
import { OnboardingComponent } from './onboarding';

describe('conta, financeiro e consentimento', () => {
  it('renderiza a conta com membros, convites e zona de perigo', async () => {
    await setup();
    const f = TestBed.createComponent(AccountComponent);
    await f.whenStable();
    const t = (f.nativeElement as HTMLElement).textContent!;
    expect(t).toContain('Maria');
    expect(t).toContain('avo@exemplo.com');
    expect(t).toContain('Baixar meus dados');
    expect(t).toContain('Zona de perigo');
  });

  it('renderiza o financeiro do filho', async () => {
    const id = await setup();
    const f = TestBed.createComponent(KidFinanceComponent);
    f.componentRef.setInput('id', id);
    await f.whenStable();
    expect((f.nativeElement as HTMLElement).textContent).toContain('A pagar');
  });

  it('exige aceite dos termos para criar a família', async () => {
    await setup();
    const f = TestBed.createComponent(OnboardingComponent);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    const create = [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Criar minha família')) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    (el.querySelector('input[type=checkbox]') as HTMLInputElement).click();
    await f.whenStable();
    expect(create.disabled).toBe(false);
  });
});
