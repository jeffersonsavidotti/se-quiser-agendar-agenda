import ClientPage from './ClientPage';

export async function generateStaticParams() {
  return [{ slug: 'demo' }];
}

export const dynamic = 'force-static';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  return <ClientPage params={resolvedParams} />;
}
