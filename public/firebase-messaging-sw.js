importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js');

// Configuração do Firebase para o Service Worker
// Estes valores devem vir das suas envs ou ser fixos se não forem sensíveis
firebase.initializeApp({
  apiKey: "AIza...", // O ideal é passar isso dinamicamente ou deixar o SW genérico
  authDomain: "sqa-saas-beleza-2026.firebaseapp.com",
  projectId: "sqa-saas-beleza-2026",
  storageBucket: "sqa-saas-beleza-2026.firebasestorage.app",
  messagingSenderId: "266141791491",
  appId: "..."
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Mensagem recebida em segundo plano: ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/icon-192.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
