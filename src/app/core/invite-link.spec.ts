import { describe, expect, it } from 'vitest';
import { inviteFromUrl, inviteLink, inviteMessage, mailtoUrl, telegramUrl, whatsappUrl } from './invite-link';

describe('invite-link', () => {
  it('monta o link com o e-mail em minúsculas', () => {
    expect(inviteLink('Ana@Exemplo.com', 'https://x.app')).toBe('https://x.app/?convite=ana%40exemplo.com');
  });
  it('lê o e-mail do link e rejeita lixo', () => {
    expect(inviteFromUrl('?convite=ana%40exemplo.com')).toBe('ana@exemplo.com');
    expect(inviteFromUrl('?convite=nao-e-email')).toBe('');
    expect(inviteFromUrl('')).toBe('');
  });
  it('gera as URLs de envio', () => {
    const link = inviteLink('a@b.com', 'https://x.app');
    const msg = inviteMessage('Silva', 'a@b.com', link);
    expect(msg).toContain('Silva');
    expect(whatsappUrl(msg)).toContain('https://wa.me/?text=');
    expect(telegramUrl(msg, link)).toContain('https://t.me/share/url?url=');
    expect(mailtoUrl('a@b.com', 'Silva', msg)).toContain('mailto:a%40b.com?subject=');
  });
});
