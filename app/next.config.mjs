/** @type {import('next').NextConfig} */
const nextConfig = {
  // USWDS component styles are compiled from source (app/styles/uswds.scss)
  sassOptions: {
    loadPaths: ['./node_modules/@uswds/uswds/packages'],
  },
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
