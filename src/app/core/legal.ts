/**
 * MODELOS de Política de Privacidade e Termos de Uso.
 * ATENÇÃO: textos-base, NÃO são aconselhamento jurídico. Preencha CONTROLLER e revise com um profissional
 * (LGPD) antes de abrir o sistema para outras famílias. Ao alterar o conteúdo, incremente TERMS_VERSION.
 */
export const TERMS_VERSION = '2026-11-25';

export const CONTROLLER = {
  name: '[NOME DO RESPONSÁVEL / EMPRESA]',
  contactEmail: '[E-MAIL DE CONTATO PARA PRIVACIDADE]',
};

export interface LegalSection { h: string; p: string[] }

export const PRIVACY: LegalSection[] = [
  { h: 'Quem somos', p: [`O Nossi é operado por ${CONTROLLER.name} (controlador dos dados). Contato sobre privacidade: ${CONTROLLER.contactEmail}.`] },
  { h: 'Que dados coletamos', p: [
    'Da pessoa responsável: nome, e-mail, dados de acesso (autenticação) e o aceite destes documentos.',
    'Sobre os filhos, informados pelo responsável: nome ou apelido, rotina, atividades registradas e valores (mesada/descontos). Não pedimos data de nascimento, foto, escola ou documentos — recomendamos usar apenas o primeiro nome ou apelido.' ] },
  { h: 'Para que usamos', p: ['Para o funcionamento do sistema: acompanhar rotinas, calcular resultados do mês, sincronizar entre dispositivos e proteger a conta (verificação de e-mail e em duas etapas). Não vendemos dados nem os usamos para publicidade.'] },
  { h: 'Dados de crianças', p: ['Os dados dos filhos são inseridos e controlados por um responsável legal, que declara ter autoridade para isso e consente com o tratamento, sempre no melhor interesse da criança (LGPD, art. 14). Nenhuma criança cria conta por conta própria.'] },
  { h: 'Com quem compartilhamos', p: ['Utilizamos o Google Firebase (Authentication, Firestore e Hosting) como operador de infraestrutura. Os dados ficam acessíveis apenas aos membros da sua família no sistema.'] },
  { h: 'Por quanto tempo guardamos', p: ['Enquanto a conta existir. Você pode excluir a família e a conta a qualquer momento na tela Conta; a exclusão remove os dados da família.'] },
  { h: 'Seus direitos', p: ['Você pode confirmar o tratamento, acessar, corrigir, exportar (tela Conta → Baixar meus dados), excluir os dados e revogar o consentimento (LGPD, art. 18). Para outras solicitações, fale com o contato acima.'] },
  { h: 'Segurança', p: ['Acesso por e-mail verificado e verificação em duas etapas, regras de acesso por família e conexão criptografada. Nenhum sistema é totalmente imune; em caso de incidente relevante, avisaremos os afetados conforme a lei.'] },
  { h: 'Alterações', p: ['Podemos atualizar esta política. Mudanças relevantes serão informadas e, quando necessário, será pedido novo aceite.'] },
];

export const TERMS: LegalSection[] = [
  { h: 'Aceite', p: ['Ao criar uma família no Nossi você declara ser maior de 18 anos, responsável legal pelos filhos cadastrados, e concorda com estes Termos e com a Política de Privacidade.'] },
  { h: 'Uso do sistema', p: ['O sistema é uma ferramenta de organização familiar. Os valores registrados são controles internos e informativos; o sistema não realiza pagamentos nem movimenta dinheiro.'] },
  { h: 'Sua responsabilidade', p: ['Manter a senha e o autenticador em segurança, convidar apenas pessoas de confiança, informar dados verdadeiros e usar o sistema de forma lícita e respeitosa com as crianças.'] },
  { h: 'Disponibilidade', p: ['Buscamos manter o serviço disponível, mas ele pode sofrer interrupções ou mudanças. Recomendamos exportar seus dados periodicamente (tela Conta).'] },
  { h: 'Encerramento', p: ['Você pode encerrar a qualquer momento excluindo a família/conta. Podemos suspender contas que violem estes termos.'] },
  { h: 'Alterações e contato', p: [`Os termos podem ser atualizados com aviso. Dúvidas: ${CONTROLLER.contactEmail}.`] },
];
