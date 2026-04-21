import { NextRequest, NextResponse } from 'next/server';
import { getAuthAdmin, getDbAdmin } from '@/lib/firebase/admin';
import { preferenceClient } from '@/lib/mercadopago';
import { PLANOS } from '@/lib/plans';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const idToken = authHeader.split('Bearer ')[1];
    const decodedToken = await getAuthAdmin().verifyIdToken(idToken);
    const userId = decodedToken.uid;

    const { planoId } = await req.json();
    const plano = PLANOS[planoId as keyof typeof PLANOS];

    if (!plano || plano.id === 'trial') {
      return NextResponse.json({ error: 'Plano inválido' }, { status: 400 });
    }

    // Busca tenantId do usuário
    const userDoc = await getDbAdmin().collection('users').doc(userId).get();
    const userData = userDoc.data();
    const tenantId = userData?.tenantId;

    if (!tenantId) {
      return NextResponse.json({ error: 'Tenant não encontrado' }, { status: 404 });
    }

    const host = req.headers.get('host');
    const protocol = req.headers.get('x-forwarded-proto') || 'https';
    const baseUrl = `${protocol}://${host}`;

    // Cria preferência no Mercado Pago
    const response = await preferenceClient.create({
      body: {
        items: [
          {
            id: plano.id,
            title: `Assinatura Se Quiser Agendar - Plano ${plano.label}`,
            quantity: 1,
            unit_price: plano.preco,
            currency_id: 'BRL',
          }
        ],
        payer: {
          email: decodedToken.email,
        },
        back_urls: {
          success: `${baseUrl}/dashboard/planos?success=true`,
          failure: `${baseUrl}/dashboard/planos?error=payment_failed`,
          pending: `${baseUrl}/dashboard/planos?status=pending`,
        },
        auto_return: 'approved',
        metadata: {
          userId,
          tenantId,
          planoId,
        },
        notification_url: `${baseUrl}/api/webhook/mercadopago`,
      }
    });

    return NextResponse.json({ init_point: response.init_point });
  } catch (error: any) {
    console.error('Erro ao criar preferência:', error);
    return NextResponse.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}
