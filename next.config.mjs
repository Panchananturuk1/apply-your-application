/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // pdfjs-dist and mammoth ship ESM/worker assets that should not be bundled
  // into the server graph; both are only used from the browser.
  serverExternalPackages: ['pdfjs-dist', 'mammoth'],
};

export default nextConfig;
