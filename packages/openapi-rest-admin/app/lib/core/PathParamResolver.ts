import { matchPath } from './openapi';

export class PathParamResolver {
  static extractPathParams(pathname: string, pathPattern: string): Record<string, string> {
    const templates = pathPattern.split('/').filter(Boolean);
    const segments = pathname.split('/').filter(Boolean);
    return Object.assign({}, ...templates.slice(0, segments.length).map((template, index) => matchPath(template, segments[index])));
  }

  static buildPath(pathPattern: string, pathParams: Record<string, string>): string {
    return pathPattern.replace(/\{([^{}]+)\}/g, (template, name) =>
      name in pathParams ? encodeURIComponent(pathParams[name]) : template,
    );
  }
}
