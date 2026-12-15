import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kancha · Plataforma Deportiva',
    short_name: 'Kancha',
    description: 'Gestión integral para clubes y organizaciones deportivas',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0a0a0a',
    theme_color: '#e10600',
    icons: [
      {
        src: '/kancha-k.png',
        sizes: '256x256',
        type: 'image/png',
      },
    ],
  };
}
