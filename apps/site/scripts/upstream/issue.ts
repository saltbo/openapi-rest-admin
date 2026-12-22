import { lossesOf, MARK, TITLE, type UpstreamReport, write } from './report.ts';

const ACTIONS = 'github-actions[bot]';
const RECOVERED = 'The latest documents were compared again, and nothing is lost any more.';

export type GitHub = (method: 'GET' | 'POST' | 'PATCH', path: string, body?: object) => Promise<any>;

export async function keepIssue(report: UpstreamReport, github: GitHub): Promise<string> {
  const issues: { number: number; title: string; body: string | null }[] = await github('GET', `issues?state=open&creator=${encodeURIComponent(ACTIONS)}&per_page=100`);
  const open = issues.find(({ body }) => body?.startsWith(MARK));
  if (report.checked.every((api) => lossesOf(api).length === 0)) {
    if (!open) return 'Nothing is lost, and no issue is open.';
    if (report.unreachable.length > 0) return `Nothing is lost in what was compared. Issue #${open.number} stays, because not every document could be downloaded.`;
    await github('POST', `issues/${open.number}/comments`, { body: RECOVERED });
    await github('PATCH', `issues/${open.number}`, { state: 'closed', state_reason: 'completed' });
    return `Nothing is lost any more. Closed issue #${open.number}.`;
  }
  const body = write(report);
  if (!open) return `Created issue #${(await github('POST', 'issues', { title: TITLE, body })).number}.`;
  if (open.body!.replaceAll('\r\n', '\n').trimEnd() === body.trimEnd()) return `Issue #${open.number} already says this.`;
  await github('PATCH', `issues/${open.number}`, { body });
  return `Updated issue #${open.number}.`;
}

export function connect(api: string, repository: string, token: string): GitHub {
  return async (method, path, body) => {
    const response = await fetch(`${api}/repos/${repository}/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'openapi-rest-admin' },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path}: GitHub answered with ${response.status}`);
    return response.json();
  };
}
