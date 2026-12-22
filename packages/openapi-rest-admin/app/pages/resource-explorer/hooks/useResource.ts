import { useMemo } from 'react';
import { useLocation } from 'react-router';
import { useOpenAPIService } from '~/hooks/useOpenAPIService';
import type { OpenAPIService, Resource } from '~/lib/core';

/**
 * 资源标识符信息
 */
export interface ResourceIdentifier {
  serviceName: string;
}

/**
 * 资源 hook 的返回类型
 */
export interface UseResourceReturn {
  // OpenAPI 服务实例
  service: OpenAPIService | null;

  // OpenAPI 资源信息
  resource: Resource | null;
  
  // 当前地址是否是单条记录
  showsRecord: boolean;

  // 当前资源的路径: 例如 /books, /books/123, /books/123/authors
  resourcePath: string;
  
  // 状态
  isLoading: boolean;
}

/**
 * 获取当前页面的资源信息。路由格式：/r 加上资源在 API 中的地址，例如 /r/books/123
 */
export function useResource(): UseResourceReturn {
  const location = useLocation();
  const { service, isLoading } = useOpenAPIService();
  const resourcePath = location.pathname.substring(2); // 去掉前缀 "/r"

  return useMemo(() => {
    const located = service?.locate(resourcePath);
    return {
      service,
      resource: located?.resource ?? null,
      showsRecord: located?.showsRecord ?? false,
      resourcePath,
      isLoading,
    };
  }, [resourcePath, service, isLoading]);
}
