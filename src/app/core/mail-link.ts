/** Atalho para abrir a caixa de entrada do provedor do e-mail (melhora a conversão da verificação). */
export function mailProvider(email: string | null | undefined): { name: string; url: string } | null {
  const d = (email ?? '').split('@')[1]?.toLowerCase();
  if (!d) return null;
  if (/^(gmail|googlemail)\./.test(d)) return { name: 'Gmail', url: 'https://mail.google.com/mail/u/0/#search/from%3Anoreply+Nossi' };
  if (/^(outlook|hotmail|live|msn)\./.test(d)) return { name: 'Outlook', url: 'https://outlook.live.com/mail/0/' };
  if (/^yahoo\./.test(d)) return { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/' };
  if (/^(icloud|me|mac)\./.test(d)) return { name: 'iCloud Mail', url: 'https://www.icloud.com/mail' };
  if (/^(uol|bol)\./.test(d)) return { name: 'UOL Mail', url: 'https://email.uol.com.br/' };
  return null;
}
