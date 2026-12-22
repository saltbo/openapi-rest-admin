import type { Page } from '@playwright/test';

export async function recordConsole(page: Page): Promise<() => string> {
  const lines: string[] = [];
  page.on('console', (message) => lines.push(message.text()));
  page.on('pageerror', (error) => lines.push(String(error)));
  await page.exposeFunction('recordConsoleLine', (line: string) => lines.push(line));
  await page.addInitScript(() => {
    const record = (window as unknown as { recordConsoleLine: (line: string) => void }).recordConsoleLine;
    const flatten = (value: unknown, seen: Set<object>): string => {
      if (typeof value !== 'object' || value === null) return String(value);
      if (seen.has(value) || value instanceof Node || value === window) return '';
      seen.add(value);
      if (value instanceof URLSearchParams) return value.toString();
      if (value instanceof Map || value instanceof Set) return flatten([...value], seen);
      return Object.getOwnPropertyNames(value)
        .map((key) => `${key}: ${flatten((value as Record<string, unknown>)[key], seen)}`)
        .join('\n');
    };
    for (const method of ['debug', 'log', 'info', 'warn', 'error', 'dir', 'table', 'trace'] as const) {
      const original = console[method].bind(console) as (...args: unknown[]) => void;
      console[method] = (...args: unknown[]) => {
        const seen = new Set<object>();
        record(args.map((arg) => flatten(arg, seen)).join(' '));
        original(...args);
      };
    }
  });
  return () => lines.join('\n');
}
