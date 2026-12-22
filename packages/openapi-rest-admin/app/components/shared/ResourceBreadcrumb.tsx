import React from "react";
import { Breadcrumb } from "antd";
import { Link } from "react-router";
import { useResource } from "~/pages/resource-explorer/hooks/useResource";

interface ResourceBreadcrumbProps {
  /** 自定义样式 */
  style?: React.CSSProperties;
}

/**
 * 重构后的面包屑组件
 * 分为两部分：
 * 1. 全局部分：基于 routes 中定义的路由结构
 * 2. Resource Explorer 部分：基于 PathParamResolver 的逻辑生成
 *
 * URL 格式：/r/{topLevelResource}/{nestedPath}
 */
export const ResourceBreadcrumb: React.FC<ResourceBreadcrumbProps> = ({
  style,
}) => {
  const { service, resourcePath } = useResource();

  // 生成全局面包屑项
  const generateGlobalBreadcrumbs = () => {
    const items = [];

    // 首页
    items.push(
      <Breadcrumb.Item key="home">
        <Link to="/" style={{ color: "#1890ff" }}>
          首页
        </Link>
      </Breadcrumb.Item>
    );

    return items;
  };

  // 生成资源浏览器面包屑项
  const generateResourceBreadcrumbs = () => {
    const segments = resourcePath.split("/").filter(Boolean);
    return segments.map((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join("/")}`;
      const isLast = index === segments.length - 1;
      return (
        <Breadcrumb.Item key={path}>
          {!isLast && service?.locate(path) ? (
            <Link to={`/r${path}`} style={{ color: "#1890ff" }}>
              {segment}
            </Link>
          ) : (
            segment
          )}
        </Breadcrumb.Item>
      );
    });
  };

  return (
    <Breadcrumb style={style}>
      {/* 全局面包屑 */}
      {generateGlobalBreadcrumbs()}

      {/* 资源浏览器面包屑 */}
      {generateResourceBreadcrumbs()}
    </Breadcrumb>
  );
};

export default ResourceBreadcrumb;
