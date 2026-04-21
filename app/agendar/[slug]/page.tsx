import ClientPage from './ClientPage';

export async function generateStaticParams() {
  return [{ slug: 'demo' }]; // Dummy para compilar com output:export
}

export default async function AgendarPublic({ params }: { params: Promise<{ slug: string }> }) {
  // It's a server component so we can use dynamic params. We just pass the promise down to `ClientPage`.
  return <ClientPage params={params} />;
}
