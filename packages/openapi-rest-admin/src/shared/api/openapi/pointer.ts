export const escapePointer = (name: string) => name.replace(/~/g, '~0').replace(/\//g, '~1');
