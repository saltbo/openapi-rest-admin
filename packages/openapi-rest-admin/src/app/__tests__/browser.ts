import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

const { jsdom } = globalThis as unknown as { jsdom: { window: { FormData: typeof FormData } } };
const NodeRequest = globalThis.Request;

class RequestWithoutJsdomSignal extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, { ...init, signal: undefined });
  }
}

export function useBrowser(): void {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('FormData', jsdom.window.FormData);
    vi.stubGlobal('Request', RequestWithoutJsdomSignal);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}
