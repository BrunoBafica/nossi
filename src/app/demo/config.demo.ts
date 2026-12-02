import { LocationStrategy } from '@angular/common';
import { ApplicationConfig, Injectable, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { routes } from '../app.routes';

/** Mantém a rota só em memória (a página hospedada não deve alterar a URL). */
@Injectable()
class MemoryLocationStrategy extends LocationStrategy {
  private current = '/';
  path() { return this.current; }
  prepareExternalUrl(internal: string) { return internal; }
  getState() { return null; }
  pushState(_s: unknown, _t: string, url: string, q: string) { this.current = url + (q ? '?' + q : ''); }
  replaceState(_s: unknown, _t: string, url: string, q: string) { this.current = url + (q ? '?' + q : ''); }
  forward() {}
  back() {}
  onPopState() {}
  getBaseHref() { return ''; }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withRouterConfig({ paramsInheritanceStrategy: 'always' })),
    { provide: LocationStrategy, useClass: MemoryLocationStrategy },
  ],
};
