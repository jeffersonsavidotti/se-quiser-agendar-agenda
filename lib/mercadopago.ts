import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';

// Get keys from environment variables
const M_ACCESS_TOKEN = process.env.MERCADOPAGO_ACCESS_TOKEN || '';

if (!M_ACCESS_TOKEN && process.env.MERCADOPAGO_ENABLED === 'true') {
  console.warn('MercadoPago Access Token not found in environment variables.');
}

export const mercadopago = new MercadoPagoConfig({
  accessToken: M_ACCESS_TOKEN,
  options: {
    timeout: 5000,
  },
});

export const paymentClient = new Payment(mercadopago);
export const preferenceClient = new Preference(mercadopago);

export function getWebhookSecret(): string {
  return process.env.MERCADOPAGO_WEBHOOK_SECRET || '';
}
