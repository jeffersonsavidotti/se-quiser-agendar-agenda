import { NextRequest, NextResponse } from 'next/server';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// Helper para chamar Gemini (exemplo simplificado)
async function callGemini(prompt: string, apiKey: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });
  const data = await resp.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

export async function POST(req: NextRequest) {
  try {
    const { tenantId, clienteNome, diasInativo, servicoDestaque } = await req.json();

    if (!tenantId) return NextResponse.json({ error: 'TenantId obrigatorio' }, { status: 400 });

    // 1. Buscar config do tenant para ver API Key
    const tenantRef = doc(db, 'tenants', tenantId);
    const tenantSnap = await getDoc(tenantRef);
    const tenant = tenantSnap.data();

    // Se não tiver chave, usamos uma chave padrão de sistema para Trial (Opcional)
    // Para segurança, recomendo exigir que o tenant configure ou usar uma env global
    const apiKey = tenant?.ia?.apiKey || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ error: 'Configuracao de IA pendente no painel de onboarding.' }, { status: 400 });
    }

    const prompt = `
      Você é um assistente de marketing para um estabelecimento de beleza (tipo: ${tenant?.tipo || 'salão'}).
      Escreva uma mensagem curta e amigável para enviar via WhatsApp para o cliente ${clienteNome}.
      O cliente não aparece faz ${diasInativo} dias.
      Sua mensagem deve ser persuasiva, mas não invasiva. 
      Use no máximo 2 emojis. Seja direto.
      Mencione que temos saudades e ofereça um convite para voltar.
    `;

    const text = await callGemini(prompt, apiKey);

    return NextResponse.json({ text });
  } catch (err: any) {
    console.error('Erro na IA:', err);
    return NextResponse.json({ error: 'Falha ao gerar copia' }, { status: 500 });
  }
}
