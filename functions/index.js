const { onDocumentCreated, onDocumentUpdated, onDocumentDeleted, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { setGlobalOptions } = require("firebase-functions/v2");
const admin = require("firebase-admin");

admin.initializeApp();
setGlobalOptions({ region: "us-central1" });

/**
 * Mantém JWT custom claims alinhados ao documento `users/{uid}` (tenantId, papel → role, superAdmin).
 * Complementa o script `npm run auth:set-claims` para mudanças feitas pela app (onboarding, convites).
 */
exports.syncUserAuthClaims = onDocumentWritten("users/{uid}", async (event) => {
  const uid = event.params.uid;
  try {
    if (!event.data.after.exists) {
      await admin.auth().setCustomUserClaims(uid, {
        tenantId: null,
        role: "cliente",
        superAdmin: false,
      });
      return;
    }
    const d = event.data.after.data();
    await admin.auth().setCustomUserClaims(uid, {
      tenantId: d.tenantId ?? null,
      role: d.papel || "cliente",
      superAdmin: d.superAdmin === true,
    });
  } catch (err) {
    console.error("syncUserAuthClaims", uid, err);
  }
});

async function updateMetrics(tenantId) {
  const db = admin.firestore();
  
  // Caminho corrigido para tenantData
  const agendamentosSnap = await db.collection(`tenantData/${tenantId}/agendamentos`).get();
  const servicosSnap = await db.collection(`tenantData/${tenantId}/servicos`).get();
  const profissionaisSnap = await db.collection(`tenantData/${tenantId}/profissionais`).get();

  const servicos = {};
  servicosSnap.forEach(doc => { servicos[doc.id] = doc.data(); });
  
  const profissionais = {};
  profissionaisSnap.forEach(doc => { profissionais[doc.id] = doc.data(); });

  let totalReceber = 0;
  let totalRecebido = 0;
  let totalPagar = 0;
  let totalPago = 0;

  agendamentosSnap.forEach(doc => {
    const data = doc.data();
    const valor = data.valor || 0;
    
    if (data.status === 'concluido') {
      totalRecebido += valor;
      
      const profId = data.profissionalId;
      if (profId && profissionais[profId]) {
        const comissaoPct = profissionais[profId].comissaoPct || 0;
        const comissaoValor = (valor * comissaoPct) / 100;
        
        if (data.pagoComissao) {
          totalPago += comissaoValor;
        } else {
          totalPagar += comissaoValor;
        }
      }
    } else if (data.status !== 'cancelado' && data.status !== 'no_show') {
      totalReceber += valor;
    }
  });

  const metrics = [
    { tipo: 'receber', status: 'pago', valor: totalRecebido, atualizadoEm: admin.firestore.FieldValue.serverTimestamp() },
    { tipo: 'receber', status: 'aberto', valor: totalReceber, atualizadoEm: admin.firestore.FieldValue.serverTimestamp() },
    { tipo: 'pagar', status: 'pago', valor: totalPago, atualizadoEm: admin.firestore.FieldValue.serverTimestamp() },
    { tipo: 'pagar', status: 'aberto', valor: totalPagar, atualizadoEm: admin.firestore.FieldValue.serverTimestamp() },
  ];

  const batch = db.batch();
  const metricsColl = db.collection(`tenantData/${tenantId}/metricas`);
  
  const oldMetrics = await metricsColl.get();
  oldMetrics.forEach(doc => batch.delete(doc.ref));
  
  metrics.forEach(m => {
    batch.set(metricsColl.doc(), m);
  });

  await batch.commit();
}

/** 
 * Push Notification: Avisa o profissional sobre novo agendamento
 */
exports.notificarNovoAgendamento = onDocumentCreated("tenantData/{tenantId}/agendamentos/{id}", async (event) => {
  const ag = event.data?.data();
  if (!ag) return;

  const { profissionalId, nomeCliente } = ag;

  try {
    const userSnap = await admin.firestore().collection('users').doc(profissionalId).get();
    const token = userSnap.data()?.fcmToken;

    if (token) {
      await admin.messaging().send({
        token,
        notification: {
          title: 'Novo Agendamento! ✂️',
          body: `${nomeCliente} agendou um horário com você.`
        },
        data: {
          click_action: '/dashboard/agendamentos'
        }
      });
    }
  } catch (err) {
    console.error('Push Error:', err);
  }
  
  // Atualiza métricas também
  await updateMetrics(event.params.tenantId);
});

exports.onAgendamentoUpdated = onDocumentUpdated("tenantData/{tenantId}/agendamentos/{id}", async (event) => {
  await updateMetrics(event.params.tenantId);
});

exports.onAgendamentoDeleted = onDocumentDeleted("tenantData/{tenantId}/agendamentos/{id}", async (event) => {
  await updateMetrics(event.params.tenantId);
});
