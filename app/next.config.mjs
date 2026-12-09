/** @type {import('next').NextConfig} */
const nextConfig = {
  // USWDS component styles are compiled from source (app/styles/uswds.scss)
  sassOptions: {
    loadPaths: ['./node_modules/@uswds/uswds/packages'],
  },
  // Next.js keeps @aws-sdk/client-s3 out of the server bundle by default and loads it
  // through a symlink in .next/node_modules. The cloud.gov upload carries the build but
  // not that link (.cfignore drops every node_modules/), so the library must be bundled.
  transpilePackages: ['@aws-sdk/client-s3'],
  // Review Works itself may only be framed by its own pages. Which frames it may
  // *embed* (the ONLYOFFICE editor) is set per request in middleware.ts.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
