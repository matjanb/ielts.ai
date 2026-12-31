// The public address of the site, without a trailing slash. Canonical links, the
// sitemap, robots.txt and the preview picture are all built from it.
// `||`, not `??`: an empty variable must fall back too, or `new URL('')` stops the build.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ielts.camp').replace(/\/+$/, '')
