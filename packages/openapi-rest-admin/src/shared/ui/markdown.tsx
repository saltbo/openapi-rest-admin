import { cn } from 'cn';
import { marked } from 'marked';
import { createElement, Fragment, type ReactNode, useMemo } from 'react';
import { Link } from 'react-router';

const SHOWN = ['p', 'ul', 'ol', 'li', 'code', 'pre', 'strong', 'b', 'em', 'i', 'del', 'br', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td'];
const LEFT_OUT = ['script', 'style', 'template', 'iframe', 'object', 'noscript', 'textarea', 'select', 'title'];
const HEADING = /^h[1-6]$/;
const ELSEWHERE = /^(https?|mailto):/i;

interface MarkdownProps {
  text: string;
  className?: string;
  id?: string;
  followsPageLinks?: boolean;
}

export function Markdown({ text, className, id, followsPageLinks = false }: MarkdownProps) {
  const content = useMemo(() => [...read(text).childNodes].map((node, index) => show(node, index, followsPageLinks)), [text, followsPageLinks]);
  return (
    <div
      id={id}
      className={cn(
        'flex flex-col gap-2 wrap-anywhere [&_a]:underline [&_a]:decoration-follow [&_a]:decoration-[1.5px] [&_a]:underline-offset-3 [&_a]:hover:decoration-[3px] [&_code]:font-mono [&_code]:text-xs [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_td]:pr-4 [&_th]:pr-4 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5',
        className,
      )}
    >
      {content}
    </div>
  );
}

export function plainText(markdown: string): string {
  const body = read(markdown);
  for (const element of body.querySelectorAll(LEFT_OUT.join())) element.remove();
  return (body.textContent ?? '').trim();
}

const read = (markdown: string) => new DOMParser().parseFromString(marked.parse(markdown, { async: false }), 'text/html').body;

function show(node: Node, key: number, followsPageLinks: boolean): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof Element)) return null;
  const name = node.localName;
  if (LEFT_OUT.includes(name)) return null;
  if (name === 'br') return <br key={key} />;
  const inside = [...node.childNodes].map((child, index) => show(child, index, followsPageLinks));
  if (name === 'a') return showLink(node.getAttribute('href') ?? '', inside, key, followsPageLinks);
  if (HEADING.test(name)) return <p key={key} className="font-medium">{inside}</p>;
  return SHOWN.includes(name) ? createElement(name, { key }, ...inside) : <Fragment key={key}>{inside}</Fragment>;
}

function showLink(address: string, inside: ReactNode[], key: number, followsPageLinks: boolean): ReactNode {
  if (ELSEWHERE.test(address)) {
    return (
      <a key={key} href={address} target="_blank" rel="noopener noreferrer">
        {inside}
      </a>
    );
  }
  if (followsPageLinks && /^\/s\//.test(address)) {
    return (
      <Link key={key} to={address}>
        {inside}
      </Link>
    );
  }
  if (followsPageLinks && /^\/(?![/\\])/.test(address)) {
    return (
      <a key={key} href={address}>
        {inside}
      </a>
    );
  }
  return <Fragment key={key}>{inside}</Fragment>;
}
