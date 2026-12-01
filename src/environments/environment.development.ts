/** Desenvolvimento local: usa os emuladores do Firebase (nada vai para produção). */
export const environment = {
  production: false,
  useEmulators: true,
  firebase: {
    apiKey: 'fake-api-key',
    authDomain: 'demo-rotina.firebaseapp.com',
    projectId: 'demo-rotina',
    storageBucket: 'demo-rotina.appspot.com',
    messagingSenderId: '0',
    appId: '1:0:web:0',
  },
};
