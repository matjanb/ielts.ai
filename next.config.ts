import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy. Allows exactly what the app talks to: Supabase
// (REST/Realtime/Storage), Paddle (overlay checkout) and Cloudflare Turnstile
// (essay-checker captcha: script + iframe + siteverify beacon). `unsafe-inline`
// is kept for scripts/styles because the app uses inline styles throughout and
// Next injects inline bootstrap scripts; `unsafe-eval` is dev-only (HMR).
// Only our own Supabase project: with *.supabase.co a script that got in could
// send the session to its author's project.
const live = 'https://vqyyoxfsitsdmmxecqka.supabase.co';
const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || live);
// The dev site shows pictures that are stored with the live one.
const files = [...new Set([supabase.origin, live])].join(' ');
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://cdn.paddle.com https://*.paddle.com https://challenges.cloudflare.com`,
  `style-src 'self' 'unsafe-inline' https://cdn.paddle.com`,
  `img-src 'self' data: blob: ${files} https://*.paddle.com`,
  `font-src 'self' data:`,
  `connect-src 'self' ${supabase.origin} wss://${supabase.host} https://*.paddle.com https://challenges.cloudflare.com`,
  `frame-src https://*.paddle.com https://*.paddlepay.com https://challenges.cloudflare.com`,
  `media-src 'self' blob: ${files}`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
  `upgrade-insecure-requests`,
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Pages opened from ours (Paddle, Google sign-in) cannot reach back into this tab.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // Don't advertise the framework in every response.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: new URL(live).host,
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // One terms page. The old address stays alive for links already sent out
  // (Paddle's settings, emails); `permanent` answers 308.
  async redirects() {
    return [{ source: "/termsConditions", destination: "/terms", permanent: true }];
  },
};

export default withNextIntl(nextConfig);
