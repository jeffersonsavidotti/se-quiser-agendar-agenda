import { getToken, onMessage } from 'firebase/messaging';
import { getMessagingInstance } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export async function solicitarPermissaoNotificacao(userId: string) {
  if (typeof window === 'undefined') return;

  try {
    const permission = await Notification.requestPermission();

    if (permission === 'granted') {
      const messaging = await getMessagingInstance();
      if (!messaging) return;

      const token = await getToken(messaging, {
        vapidKey: process.env.NEXT_PUBLIC_FCM_VAPID_KEY,
      });

      if (token) {
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, { fcmToken: token });
        console.log('FCM Token registrado:', token);
      }
    }
  } catch (err) {
    // Falha silenciosa – push é opcional
    console.warn('Push notifications não disponíveis:', err);
  }
}
