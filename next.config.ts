import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // output: 'export',

  // Imagens externas e export estático (sem otimização no servidor)
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'firebasestorage.googleapis.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },

};

export default nextConfig;
