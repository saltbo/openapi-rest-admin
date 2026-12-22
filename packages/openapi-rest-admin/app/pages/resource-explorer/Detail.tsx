import React from "react";
import { useQuery } from "@tanstack/react-query";
import { RequestError } from "~/components/connection/RequestError";
import { ResourceBreadcrumb } from "~/components/shared/ResourceBreadcrumb";
import { ResourceHeader } from "~/pages/resource-explorer/components/ResourceHeader";
import { ResourceInfoCard } from "~/pages/resource-explorer/components/ResourceInfoCard";
import { SubResourcesContainer } from "~/pages/resource-explorer/components/SubResourcesContainer";
import { ResourceLoading } from "~/pages/resource-explorer/components/ResourceLoading";
import { useResource } from "./hooks/useResource";
import { prepareRequest } from "~/lib/core";

interface ResourceDetailProps {}

export const ResourceDetail: React.FC<ResourceDetailProps> = ({}) => {
  const { service, resource, resourcePath, isLoading } = useResource();
  const operation = resource?.operations.read;

  const { data: currentItem, error, isPending, refetch } = useQuery({
    queryKey: ["resourceDetail", resource?.id, resourcePath, service?.getConnection().version],
    staleTime: 0,
    enabled: Boolean(service && resource && operation),
    queryFn: async () => {
      const { operation, options } = prepareRequest(resource!, "read", resourcePath);
      return (await service!.getClient().read(resource!, operation, options)) ?? null;
    },
  });

  if (!service || !resource) {
    return (
      <ResourceLoading
        loading={isLoading}
        error="资源不存在，请检查URL是否正确或返回上一页"
        loadingText="正在初始化服务..."
        errorTitle="资源不存在"
        showRetry={false}
      />
    );
  }

  if (error) {
    return (
      <>
        <ResourceBreadcrumb style={{ marginBottom: "16px" }} />
        <RequestError error={error} connection={service.getConnection()} onRetry={() => void refetch()} />
      </>
    );
  }

  if (isPending) {
    return <ResourceLoading loading loadingText="正在加载资源详情..." />;
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
        padding: "0",
      }}
    >
      {/* 顶部导航栏 */}
      <div
        style={{
          background: "#fff",
          padding: "0 24px",
          borderBottom: "1px solid #f0f0f0",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
        }}
      >
        <ResourceBreadcrumb style={{ marginBottom: "16px" }} />
      </div>

      {/* 主内容区域 */}
      <div
        style={{
          padding: "24px",
          maxWidth: "1400px",
          margin: "0 auto",
          width: "100%",
          boxSizing: "border-box",
        }}
      >
        {/* 页面头部 */}
        {resource && currentItem && (
          <ResourceHeader resource={resource} resourceData={currentItem} />
        )}

        {/* 资源详情信息 */}
        {currentItem && resource && (
          <ResourceInfoCard
            service={service!}
            resource={resource}
            resourceData={currentItem}
            onDataChange={() => void refetch()}
          />
        )}

        {/* 子资源列表 */}
        {currentItem && <SubResourcesContainer />}
      </div>
    </div>
  );
};

export default ResourceDetail;
