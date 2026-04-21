import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import * as admin from 'firebase-admin';

export const notificarNovoAgendamento = onDocumentCreated('tenantData/{tenantId}/agendamentos/{agendamentoId}', async (event) => {
  const ag = event.data?.data();
  if (!ag) return;

  const { tenantId, profissionalId, nomeCliente } = ag;

  try {
    // 1. Buscar o profissional para pegar o fcmToken dele
    const userSnap = await admin.firestore().collection('users').doc(profissionalId).get();
    const userData = userSnap.data();
    const token = userData?.fcmToken;

    if (token) {
      await admin.messaging().send({
        token,
        notification: {
          title: 'Novo Agendamento! ✂️',
          body: `${nomeCliente} agendou um horário com você.`
        },
        data: {
          agendamentoId: event.params.agendamentoId,
          click_action: '/dashboard/agendamentos'
        }
      });
      console.log('Notificação enviada para profissional:', profissionalId);
    }
  } catch (err) {
    console.error('Erro ao enviar push:', err);
  }
});
