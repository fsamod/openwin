import { createLogger, defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { renderStaticCatalog } from './src/static-catalog.js';

const appData = JSON.parse(readFileSync(new URL('./src/data/apps.json', import.meta.url), 'utf8'));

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

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'"
].join('; ');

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
              content: CONTENT_SECURITY_POLICY
            },
            injectTo: 'head-prepend'
          }
        ]
      };
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  customLogger: logger,
  plugins: [
    {
      name: 'openwin-static-catalog',
      transformIndexHtml(html) {
        return html.replace('<div id="catalog-list"></div>',
          () => `<div id="catalog-list">${renderStaticCatalog(appData)}</div>`);
      }
    },
    contentSecurityPolicyPlugin()
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: {
        main: 'index.html',
        why: 'why.html',
        catalog: 'catalog.html',
        installGuide: 'install-multiple-apps.html',
        windowsSetup: 'windows-setup.html',
        privacy: 'privacy.html',
        security: 'security.html',
        contact: 'contact.html',
        notFound: '404.html'
      }
    }
  }
});
