import { NextRequest, NextResponse } from 'next/server';
import { getDbAdmin } from '@/lib/firebase/admin';
import { paymentClient } from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const id = searchParams.get('data.id') || searchParams.get('id');

    if (type === 'payment' && id) {
      // Busca detalhes do pagamento no Mercado Pago
      const payment = await paymentClient.get({ id });

      if (payment.status === 'approved') {
        const { tenantId, userId, planoId } = payment.metadata || {};

        if (tenantId && userId && planoId) {
          console.log(`Pagamento aprovado para Tenant: ${tenantId}, Plano: ${planoId}`);

          const batch = getDbAdmin().batch();

          // 1. Atualiza o Tenant
          const tenantRef = getDbAdmin().collection('tenants').doc(tenantId);
          batch.update(tenantRef, {
            plano: planoId,
            statusAssinatura: 'active',
            ultimaCobranca: new Date(),
          });

          // 2. Atualiza o Perfil do Usuário
          const userRef = getDbAdmin().collection('users').doc(userId);
          batch.update(userRef, {
            plano: planoId,
          });

          // 3. (Opcional) Cria registro de transação financeira
          const transacaoRef = getDbAdmin().collection('tenantData').doc(tenantId).collection('transacoes').doc();
          batch.set(transacaoRef, {
            tipo: 'receita',
            categoria: 'assinatura',
            valor: payment.transaction_amount,
            descricao: `Assinatura Plano ${planoId}`,
            data: new Date(),
            metodo: 'mercadopago',
            mp_id: id,
          });

          await batch.commit();
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Erro no webhook MP:', error);
    // Retornamos 200 para evitar que o MP fique reenviando em loop em caso de erro de lógica lateral
    return NextResponse.json({ error: error.message }, { status: 200 });
  }
}
