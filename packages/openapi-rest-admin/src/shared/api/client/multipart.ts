export interface Part {
  name: string;
  content: string | Blob;
  contentType?: string;
}

const LINE = '\r\n';

export function writeParts(parts: Part[]): { body: Blob; contentType: string } {
  const boundary = `----part-${crypto.randomUUID()}`;
  const written = parts.flatMap(({ name, content, contentType }) => {
    const file = content instanceof File ? `; filename="${escaped(content.name)}"` : '';
    const type = contentType ?? (content instanceof Blob ? content.type || 'application/octet-stream' : undefined);
    const head = [`--${boundary}`, `Content-Disposition: form-data; name="${escaped(name)}"${file}`, ...(type ? [`Content-Type: ${type}`] : [])];
    return [head.join(LINE), LINE, LINE, content, LINE];
  });
  return { body: new Blob([...written, `--${boundary}--${LINE}`]), contentType: `multipart/form-data; boundary=${boundary}` };
}

const escaped = (text: string) => text.replace(/\r?\n|\r/g, '%0D%0A').replace(/"/g, '%22');
