import { readFileSync } from 'node:fs';
import { connect, keepIssue } from './upstream/issue.ts';

const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
console.log(await keepIssue(report, connect(GITHUB_API_URL!, GITHUB_REPOSITORY!, GITHUB_TOKEN!)));
