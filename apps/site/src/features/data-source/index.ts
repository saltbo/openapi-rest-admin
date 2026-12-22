import './data-source.css';

const HALF = 0.5;

export interface Destination {
  path: string;
  title: string;
  isCurrent: boolean;
}

export function showDataSource(bar: HTMLElement, admin: HTMLElement, isSimulated: boolean, destinations: Destination[]): void {
  bar.dataset.simulated = String(isSimulated);
  const label = document.createElement('strong');
  label.textContent = isSimulated ? '模拟数据' : '真实 API';
  const explanation = document.createElement('span');
  explanation.textContent = isSimulated ? '改动只在本页有效，刷新后恢复' : '请求会发往这个 API 的服务器';
  bar.replaceChildren(label, explanation, ...(destinations.length > 1 ? [linksTo(destinations)] : []));

  const mark = document.createElement('div');
  mark.id = 'data-source-mark';
  mark.role = 'note';
  mark.ariaLive = 'polite';
  mark.dataset.simulated = bar.dataset.simulated;
  mark.textContent = label.textContent;
  mark.hidden = true;
  document.body.append(mark);
  markWhileCovered(bar, admin, mark);
}

function markWhileCovered(bar: HTMLElement, admin: HTMLElement, mark: HTMLElement): void {
  const surface = admin.firstElementChild!.shadowRoot!;
  let isInView = true;
  const update = () => {
    mark.hidden = isInView && !surface.querySelector('[role=dialog], [role=alertdialog]');
  };
  new MutationObserver(update).observe(surface, { childList: true, subtree: true });
  new IntersectionObserver(([entry]) => {
    isInView = entry.intersectionRatio >= HALF;
    update();
  }, { threshold: HALF }).observe(bar);
}

function linksTo(destinations: Destination[]): HTMLElement {
  const nav = document.createElement('nav');
  nav.ariaLabel = '示例';
  nav.append(
    ...destinations.map(({ path, title, isCurrent }) => {
      const link = document.createElement('a');
      link.href = path;
      link.textContent = title;
      if (isCurrent) link.ariaCurrent = 'page';
      return link;
    }),
  );
  return nav;
}
