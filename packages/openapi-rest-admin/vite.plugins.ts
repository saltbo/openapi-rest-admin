import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const PORTALED = /^@base-ui\/react(\/(alert-dialog|combobox|dialog|menu|toast))?$/;
const INSTALLED_COMPONENT = /\/src\/shared\/ui\/(?!in-admin)[^/]+\.tsx$/;
const NEEDS_NO_REGISTERED_PROPERTIES = /@supports \(+-webkit-hyphens: ?none\)[^{]*\{/g;
const REM = /(\d*\.?\d+)rem\b(?!\\)/g;

export function keepPortalsInAdmin(): Plugin {
  return {
    name: 'keep-portals-in-admin',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || !PORTALED.test(source) || !INSTALLED_COMPONENT.test(importer)) return null;
      return fileURLToPath(new URL('src/shared/ui/in-admin.tsx', import.meta.url));
    },
  };
}

export function writeStylesForShadowRoot(css: string): string {
  return css.replace(NEEDS_NO_REGISTERED_PROPERTIES, '@supports (display: block) {').replace(REM, (_, size) => `${Number(size) * 16}px`);
}

export function shadowRootStyles(): Plugin {
  return {
    name: 'shadow-root-styles',
    enforce: 'post',
    transform: (code, id) => (id.endsWith('/src/app/styles.css?inline') ? { code: writeStylesForShadowRoot(code), map: null } : null),
  };
}
