export function titleOf(name: string): string {
  const words = name
    .replace(/\.(json|xml)$/i, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_\-.:]+/)
    .filter(Boolean)
    .join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const titleOfTag = (tag: string): string => (/^[a-z]\S*$|^[^A-Z]*$/.test(tag) ? titleOf(tag) : tag);
