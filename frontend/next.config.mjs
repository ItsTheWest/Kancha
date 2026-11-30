/** @type {import('next').NextConfig} */
const nextConfig = {
  // Genera un servidor mínimo para la imagen de Docker.
  output: 'standalone',
  poweredByHeader: false,
  experimental: {
    // Las fotos de documentos de identidad viajan en base64 por una server action.
    serverActions: { bodySizeLimit: '8mb' },
  },
};

export default nextConfig;
