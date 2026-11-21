/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@growthplug-care/shared-types',
    '@growthplug-care/shared-ui',
    '@growthplug-care/shared-services',
  ],
  output: 'export',
  // trailingSlash generates /login/index.html instead of /login.html, which
  // Firebase Hosting serves natively without rewrite loops.
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_API_URL: `${process.env['API_BASE_URL']}/api/${process.env['API_VERSION']}`,
  },
  images: {
    unoptimized: true,
  },
};
module.exports = nextConfig;
