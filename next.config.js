/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Mark certain packages as external to server components
  serverExternalPackages: ['googleapis', 'google-auth-library'],
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // !! WARN !!
    // Dangerously allow production builds to successfully complete even if
    // your project has type errors.
    // !! WARN !!
    ignoreBuildErrors: true,
  },
  webpack: (config, { isServer }) => {
    // If it's a client-side bundle, add modules that should be treated as empty
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        http2: false,
        zlib: false,
        querystring: false,
        crypto: false,
        stream: false,
        http: false,
        https: false,
        os: false,
        url: false,
        net: false,
        tls: false,
        child_process: false,
        fs: false,
        path: false,
      };
    }
    
    return config;
  },
};

module.exports = nextConfig; 