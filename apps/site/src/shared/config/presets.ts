export const GROUPS = {
  examples: { en: 'Examples', 'zh-CN': '示例' },
  development: { en: 'Development', 'zh-CN': '开发' },
  business: { en: 'Business', 'zh-CN': '业务' },
  infrastructure: { en: 'Infrastructure', 'zh-CN': '基础设施' },
  public: { en: 'Public data', 'zh-CN': '公共数据' },
} as const;

export const OPEN = ['changed', 'read'] as const;
export const WITH_ACCOUNT = ['account', 'account-changed', 'account-read'] as const;
export const CLOSED = ['own', 'blocked', 'down'] as const;

export type RealState = (typeof OPEN | typeof WITH_ACCOUNT | typeof CLOSED)[number];

export interface Preset {
  id: string;
  name: string;
  group: keyof typeof GROUPS;
  server: string;
  source: string;
  license: string;
  licenseText?: string;
  version?: string;
  real: RealState;
  own?: boolean;
}

export const isLive = ({ real }: Preset): boolean => !CLOSED.some((state) => state === real);

export interface Coverage {
  version: string;
  resources: number;
  operations: number;
  covered: number;
  isAdapted: boolean;
}
