import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { Markdown, plainText } from '../markdown';

afterEach(cleanup);

const shown = (text: string, followsPageLinks = false) => 
  render(
    <MemoryRouter basename="/tools" initialEntries={['/tools/']}>
      <Markdown text={text} followsPageLinks={followsPageLinks} />
    </MemoryRouter>,
  ).container.firstElementChild as HTMLElement;
const tags = (root: Element) => [...root.querySelectorAll('*')].map((element) => element.localName);
const hrefs = (root: Element) => [...root.querySelectorAll('a')].map((link) => link.getAttribute('href'));

describe('a description', () => {
  it('is shown with its formatting [spec: interface/descriptions-are-formatted]', () => {
    const root = shown(
      [
        '# Heading',
        '',
        'Some **strong** and *slanted* text with `code` and [a link](https://example.com/docs).',
        '',
        '- one',
        '- two',
        '',
        '1. first',
        '2. second',
        '',
        '| Name | Kind |',
        '| --- | --- |',
        '| id | number |',
        '',
        '```',
        'GET /people',
        '```',
        '',
        '> quoted',
      ].join('\n'),
    );

    expect(root.querySelector('p.font-medium')?.textContent).toBe('Heading');
    expect(root.querySelector('strong')?.textContent).toBe('strong');
    expect(root.querySelector('em')?.textContent).toBe('slanted');
    expect(root.querySelector('p code')?.textContent).toBe('code');
    expect([...root.querySelectorAll('ul > li')].map((item) => item.textContent)).toEqual(['one', 'two']);
    expect([...root.querySelectorAll('ol > li')].map((item) => item.textContent)).toEqual(['first', 'second']);
    expect([...root.querySelectorAll('th, td')].map((cell) => cell.textContent)).toEqual(['Name', 'Kind', 'id', 'number']);
    expect(root.querySelector('pre code')?.textContent).toBe('GET /people\n');
    expect(root.querySelector('blockquote')?.textContent?.trim()).toBe('quoted');
    expect(root.querySelector('a')).toMatchObject({ textContent: 'a link', target: '_blank', rel: 'noopener noreferrer' });
    expect(hrefs(root)).toEqual(['https://example.com/docs']);
    expect(tags(root).filter((name) => /^h[1-6]$/.test(name))).toEqual([]);
  });

  it('shows the formatting that a document writes in HTML [spec: interface/descriptions-are-formatted]', () => {
    const root = shown('<p>One <b>bold</b>, <i>slanted</i> and <code>code</code><br>over two lines.</p><ul><li>item</li></ul><h2>Title</h2><a href="mailto:ops@example.com">Mail</a> <a href="http://example.com">web</a>');

    expect(tags(root)).toEqual(['p', 'b', 'i', 'code', 'br', 'ul', 'li', 'p', 'a', 'a']);
    expect(root.querySelector('b')?.textContent).toBe('bold');
    expect(hrefs(root)).toEqual(['mailto:ops@example.com', 'http://example.com']);
  });

  it('reads as plain text without its formatting', () => {
    expect(plainText('**Orders** of [the shop](https://example.com)\n\n<script>x()</script>')).toBe('Orders of the shop');
  });
});

describe('a description with code or other content in it', () => {
  const hostile: [string, string][] = [
    ['a script', 'Before<script>window.ran = true</script>After'],
    ['a script in a block', '<div><script src="https://evil.example.com/x.js"></script></div>'],
    ['an image with a handler', '<img src="x" onerror="window.ran = true">'],
    ['an image in Markdown', '![pixel](https://evil.example.com/pixel.gif)'],
    ['a handler on text', '<p onclick="window.ran = true" onmouseover="window.ran = true">text</p>'],
    ['a link that runs code', '[click](javascript:window.ran=true)'],
    ['a link that runs code, in mixed case', '[click](JaVaScRiPt:window.ran=true) <a href="JAVASCRIPT:window.ran=true">x</a>'],
    ['a link that runs code, in entities', '<a href="&#106;avascript&colon;window.ran=true">x</a> <a href="&#x6A;avascript:window.ran=true">y</a>'],
    ['a link that runs code, with a break inside', '<a href="java&#10;script:window.ran=true">x</a> <a href="&#9;javascript:window.ran=true">y</a> <a href=" javascript:window.ran=true">z</a>'],
    ['a link to data', '[click](data:text/html;base64,PHNjcmlwdD53aW5kb3cucmFuPXRydWU8L3NjcmlwdD4=) <a href="data:text/html,x">y</a>'],
    ['a link to a file or to a script of the page', '<a href="file:///etc/passwd">x</a> <a href="vbscript:x">y</a> <a href="blob:https://x/1">z</a>'],
    ['a frame', '<iframe src="https://evil.example.com"></iframe><iframe srcdoc="<script>window.ran=true</script>"></iframe>'],
    ['an object and an embed', '<object data="x.swf"></object><embed src="x.swf"><applet code="X"></applet>'],
    ['a style', '<style>* { display: none }</style><p style="position: fixed; inset: 0">cover</p>'],
    ['a link to a style sheet', '<link rel="stylesheet" href="https://evil.example.com/x.css"><meta http-equiv="refresh" content="0;url=https://evil.example.com">'],
    ['a vector image', '<svg onload="window.ran=true"><script>window.ran=true</script><a href="javascript:window.ran=true"><text>x</text></a></svg>'],
    ['a form', '<form action="https://evil.example.com"><input name="password"><button>Send</button></form>'],
    ['markup inside markup', '<div><p><span onclick="window.ran=true"><b><img src=x onerror="window.ran=true"></b></span></p><template><script>window.ran=true</script></template></div>'],
    ['markup that breaks out of an attribute', '<a href="https://example.com" onclick="window.ran=true" title="a&quot; onmouseover=&quot;window.ran=true">x</a>'],
    ['a base address', '<base href="https://evil.example.com/">[home](/admin)'],
  ];

  it.each(hostile)('shows none of it that runs or loads: %s [spec: interface/descriptions-run-nothing]', (_, text) => {
    const root = shown(text);
    const names = tags(root);
    const attributes = [...root.querySelectorAll('*')].flatMap((element) => [...element.attributes].map(({ name }) => `${element.localName}[${name}]`));

    expect((window as unknown as { ran?: boolean }).ran).toBeUndefined();
    expect(names.filter((name) => !['p', 'a', 'div', 'span', 'b', 'strong', 'ul', 'li', 'code', 'pre', 'br', 'em'].includes(name))).toEqual([]);
    expect(root.querySelectorAll('script, style, link, meta, base, img, iframe, object, embed, svg, form, input, button, template, [style]')).toHaveLength(0);
    expect(attributes.filter((attribute) => !/^a\[(href|target|rel)\]$/.test(attribute))).toEqual([]);
    expect(hrefs(root).filter((address) => !/^(https?|mailto):/i.test(address ?? ''))).toEqual([]);
    expect(root.textContent).not.toMatch(/ran\s*=|display: none|evil\.example\.com\/x/);
  });

  it('leads to web and mail addresses only, and keeps the words of the others [spec: interface/descriptions-run-nothing]', () => {
    const root = shown('[safe](https://example.com/a) [mail](mailto:ops@example.com) [bad](javascript:x) [data](data:text/plain,x) [page](/admin) [other](//evil.example.com) [rel](docs/page.md) [anchor](#top)');

    expect(hrefs(root)).toEqual(['https://example.com/a', 'mailto:ops@example.com']);
    expect(root.textContent?.trim()).toBe('safe mail bad data page other rel anchor');
  });

  it('keeps its text where the markup is dropped [spec: interface/descriptions-run-nothing]', () => {
    const root = shown('<span><img src=x onerror="window.ran=true">Left</span> <b>right</b>');

    expect(root.textContent?.trim()).toBe('Left right');
  });

  it('links to pages of the page only when the page asks for it [spec: interface/descriptions-run-nothing]', () => {
    const text = '[orders](/s/orders) [help](/help) [outside](//evil.example.com/x) [mail](mailto:ops@example.com)';

    expect(hrefs(shown(text))).toEqual(['mailto:ops@example.com']);
    cleanup();
    const root = shown(text, true);
    expect(hrefs(root)).toEqual(['/tools/s/orders', '/help', 'mailto:ops@example.com']);
    expect(root.querySelector('a[href="/tools/s/orders"]')?.hasAttribute('target')).toBe(false);
  });
});
