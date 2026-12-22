import { checkTrial, type Trial } from './trial';

const KEY = 'trial';

export function keepTrial(trial: Trial): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ v: 1, ...trial }));
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    console.warn('This browser cannot keep the document, so a reload will ask for it again.');
  }
}

export function keptTrial(): Trial | undefined {
  try {
    const kept = sessionStorage.getItem(KEY);
    return kept === null ? undefined : checkTrial(JSON.parse(kept));
  } catch (error) {
    console.warn('The document kept in this tab could not be read.', error);
    return undefined;
  }
}
