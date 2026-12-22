import './data-source.css';

export interface Destination {
  path: string;
  title: string;
  isCurrent: boolean;
}

export function showDataSource(bar: HTMLElement, isSimulated: boolean, destinations: Destination[]): void {
  bar.dataset.simulated = String(isSimulated);
  const label = document.createElement('strong');
  label.textContent = isSimulated ? '模拟数据' : '真实 API';
  const explanation = document.createElement('span');
  explanation.textContent = isSimulated ? '改动只在本页有效，刷新后恢复' : '请求会发往这个 API 的服务器';
  bar.replaceChildren(label, explanation, ...(destinations.length > 1 ? [linksTo(destinations)] : []));

  const mark = document.createElement('div');
  mark.id = 'data-source-mark';
  mark.role = 'note';
  mark.dataset.simulated = bar.dataset.simulated;
  mark.textContent = label.textContent;
  document.body.append(mark);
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
