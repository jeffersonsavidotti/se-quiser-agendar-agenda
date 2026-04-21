import ClientPage from './ClientPage';

export async function generateStaticParams() {
  return [{ tenantId: 'demo', conviteId: 'demo' }];
}

export const dynamic = 'force-static';

export default async function Page({
  params,
}: {
  params: Promise<{ tenantId: string; conviteId: string }>
}) {
  const resolvedParams = await params;
  return <ClientPage params={resolvedParams} />;
}
