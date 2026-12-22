const IN_A_REPOSITORY = /^(https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+)\/[^/]+\//;

export const latestOf = (source: string): string => source.replace(IN_A_REPOSITORY, '$1/HEAD/');
