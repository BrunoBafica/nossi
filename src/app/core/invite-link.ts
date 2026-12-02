/** Convite por link: o Nossi não envia e-mail sozinho; quem convida compartilha o link por WhatsApp, Telegram ou e-mail. */
export const inviteLink = (email: string, origin = location.origin) => `${origin}/?convite=${encodeURIComponent(email.trim().toLowerCase())}`;

export function inviteMessage(familyName: string, email: string, link: string): string {
  return `Oi! Te convidei para a família "${familyName}" no Nossi, o app que organiza a rotina e a mesada dos nossos filhos.\n\n` +
    `Crie sua conta com este e-mail (${email}) por este link:\n${link}\n\nO convite vale por 7 dias.`;
}
export const whatsappUrl = (msg: string) => `https://wa.me/?text=${encodeURIComponent(msg)}`;
export const telegramUrl = (msg: string, link: string) => `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg.replace(link, '').trim())}`;
export const mailtoUrl = (to: string, familyName: string, msg: string) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(`Convite para a família ${familyName} no Nossi`)}&body=${encodeURIComponent(msg)}`;

/** E-mail vindo do link (?convite=...), se for válido. */
export function inviteFromUrl(search = location.search): string {
  const e = (new URLSearchParams(search).get('convite') ?? '').trim().toLowerCase();
  return /^\S+@\S+\.\S+$/.test(e) && e.length <= 254 ? e : '';
}
