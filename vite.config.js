import { createLogger, defineConfig } from 'vite';
import { GOATCOUNTER_URL } from './src/config.js';

const logger = createLogger();
const warn = logger.warn;
logger.warn = (message, options) => {
  if (
    message.includes('theme-init.js') &&
    message.includes("can't be bundled without type=\"module\" attribute")
  ) {
    return;
  }

  warn(message, options);
};

const GOATCOUNTER_ORIGIN = 'https://gc.zgo.at';
const GOATCOUNTER_SCRIPT = `${GOATCOUNTER_ORIGIN}/count.js`;

function goatCounterSite(value) {
  if (typeof value !== 'string') {
    return '';
  }

  const trimmed = value.trim().replace(/\/+$/, '');
  if (trimmed === '') {
    return '';
  }

  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' ? url.origin : '';
  } catch {
    return '';
  }
}

export function contentSecurityPolicy(goatcounterUrl = GOATCOUNTER_URL) {
  const site = goatCounterSite(goatcounterUrl);

  return [
    "default-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
    `script-src 'self'${site ? ` ${GOATCOUNTER_ORIGIN}` : ''}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${site ? ` ${site}` : ''}`
  ].join('; ');
}

export function goatCounterTags(goatcounterUrl = GOATCOUNTER_URL) {
  const site = goatCounterSite(goatcounterUrl);
  if (!site) {
    return null;
  }

  return [
    {
      tag: 'script',
      attrs: {
        'data-goatcounter': `${site}/count`,
        async: true,
        src: GOATCOUNTER_SCRIPT
      },
      injectTo: 'head'
    }
  ];
}

function contentSecurityPolicyPlugin() {
  return {
    name: 'openwin-content-security-policy',
    apply: 'build',
    transformIndexHtml(html) {
      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content: contentSecurityPolicy()
            },
            injectTo: 'head-prepend'
          }
        ]
      };
    }
  };
}

function goatCounterPlugin() {
  return {
    name: 'openwin-goatcounter',
    apply: 'build',
    transformIndexHtml(html) {
      const tags = goatCounterTags();
      return tags ? { html, tags } : html;
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  customLogger: logger,
  plugins: [contentSecurityPolicyPlugin(), goatCounterPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: {
        main: 'index.html',
        why: 'why.html',
        privacy: 'privacy.html',
        security: 'security.html',
        contact: 'contact.html',
        notFound: '404.html'
      }
    }
  }
});
