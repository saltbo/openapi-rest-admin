import { expect, it } from 'vitest';
import { writeStylesForShadowRoot } from '../../../vite.plugins';

it('sizes do not depend on the page around the admin', () => {
  const css = '.w-\\[2\\.5rem\\]{width:2.5rem}.gap{gap:.25rem;margin:calc(1rem*-1)}';
  expect(writeStylesForShadowRoot(css)).toBe('.w-\\[2\\.5rem\\]{width:40px}.gap{gap:4px;margin:calc(16px*-1)}');
});

it('the starting values that a shadow root cannot register are always set', () => {
  const css = '@layer properties{@supports (((-webkit-hyphens:none)) and (not (margin-trim:inline))) or (color:red){*{--tw-shadow:0 0}}}';
  expect(writeStylesForShadowRoot(css)).toBe('@layer properties{@supports (display: block) {*{--tw-shadow:0 0}}}');
});
