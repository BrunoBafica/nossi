/**
 * Homologação. TODO: crie um projeto Firebase separado (ex.: filhos-financas-staging) e troque os valores
 * abaixo pela configuração web dele. Enquanto isso, este arquivo repete a produção — NÃO publique em staging
 * sem trocar. Passo a passo: docs/GUIA-DE-CONFIGURACAO.md (seção "Ambientes").
 */
export const environment = {
  production: true,
  useEmulators: false,
  firebase: {
    apiKey: 'AIzaSyAHqpa9lvhuQcrr7fppYiPdcxof-YzQbzY',
    authDomain: 'filhos-financas.firebaseapp.com',
    projectId: 'filhos-financas',
    storageBucket: 'filhos-financas.firebasestorage.app',
    messagingSenderId: '1004868996298',
    appId: '1:1004868996298:web:21b8ed22deeca1ca487833',
  },
};
