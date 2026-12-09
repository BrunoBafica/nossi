import { Injectable, computed, signal } from '@angular/core';
import { newChildCode, newChildPin } from '../core/child';
export interface ChildAccess { uid: string; kidId: string; n: string; createdAt: number }
export interface NewChildAccess { code: string; pin: string }

/** Demonstração: guarda o acesso só na memória. */
@Injectable({ providedIn: 'root' })
export class ChildAccessService {
  readonly list = signal<ChildAccess[]>([]);
  forKid(kidId: string) { return computed(() => this.list().filter((x) => x.kidId === kidId)); }
  async generate(kidId: string, kidName: string): Promise<NewChildAccess> {
    const uid = `demo-${Date.now()}`;
    this.list.set([...this.list().filter((x) => x.kidId !== kidId), { uid, kidId, n: kidName, createdAt: Date.now() }]);
    return { code: newChildCode(), pin: newChildPin() };
  }
  async revoke(uid: string) { this.list.set(this.list().filter((x) => x.uid !== uid)); }
}
