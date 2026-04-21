export function generateStaticParams() {
  return []; // We don't statically pre-render any slugs for now. Firebase rewrites will point unknown routes to index.html/dynamic fallback.
}

export default function AgendarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
