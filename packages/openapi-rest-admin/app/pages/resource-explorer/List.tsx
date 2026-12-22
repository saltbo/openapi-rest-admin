import React from "react";
import { useNavigate } from "react-router";
import {
  Card,
  Typography,
  Space,
  Button,
  Input,
  Tag,
  Alert,
  Drawer,
  Spin,
} from "antd";
import {
  DatabaseOutlined,
  SearchOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  FilterOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { JsonViewer } from "~/components/shared/JsonViewer";
import { ResourceBreadcrumb } from "~/components/shared/ResourceBreadcrumb";
import { ResourceLoading } from "~/pages/resource-explorer/components/ResourceLoading";
import { ResourceTable } from "./components/ResourceTable";
import { useResourceDialogs } from "./hooks/useResourceDialogs";
import { capitalizeFirst } from "~/components";
import ResourceActionForm from "./components/ResourceActionForm";
import ResourceDeleteConfirm from "./components/ResourceDeleteConfirm";
import { useResource } from "./hooks/useResource";
import { PathParamResolver, type ResourceDataItem } from "~/lib/core";
import { searchParameterOf, useResourceList } from "./hooks/useResourceList";

const { Title, Paragraph } = Typography;
const { Search } = Input;

interface ResourceListProps {
  serviceName?: string;
}

interface ResourceListProps {}

export const ResourceList: React.FC<ResourceListProps> = ({}) => {
  const navigate = useNavigate();
  const { service, resource, resourcePath, isLoading } = useResource();

  // 获取资源数据
  const list = useResourceList(service, resource);
  const { refetch } = list;

  // 使用自定义 Hook 管理对话框状态
  const {
    showActionForm,
    currentAction,
    selectedItem,
    showDeleteConfirm,
    itemToDelete,
    handleAdd,
    handleEdit,
    handleDelete,
    handleFormSuccess,
    handleDeleteSuccess,
    closeActionForm,
    closeDeleteConfirm,
  } = useResourceDialogs(refetch);

  const actionHandlers = {
    onDetail: (record: ResourceDataItem) => {
      const readOperation = resource?.operations.read;
      if (!service || !resource || !readOperation) {
        throw new Error(`资源没有单条记录的地址: ${resource?.id}`);
      }
      const detailPath = PathParamResolver.buildPath(readOperation.path, {
        ...PathParamResolver.extractPathParams(resourcePath, readOperation.path),
        ...service.getRecordParams(resource, record),
      });
      navigate(`/r${detailPath}`);
    },
    onEdit: (record: ResourceDataItem) => handleEdit(record),
    onDelete: handleDelete,
  };

  if (!service || !resource) {
    return (
      <ResourceLoading
        loading={isLoading}
        error="资源不存在，请检查URL是否正确或返回上一页"
        loadingText="正在初始化服务..."
        errorTitle="资源不存在"
        showRetry={false}
        minHeight="400px"
      />
    );
  }

  return (
    <div style={{ padding: "0 24px" }}>
      <ResourceBreadcrumb style={{ marginBottom: "16px" }} />
      <div style={{ marginBottom: "24px" }}>
        <Space align="start">
          <DatabaseOutlined style={{ fontSize: "32px", color: "#1890ff" }} />
          <div>
            <Title level={2} style={{ margin: 0 }}>
              {capitalizeFirst(resource.name)}
            </Title>
            <Paragraph type="secondary">{resource.id}</Paragraph>
          </div>
        </Space>
      </div>

      <Card>
        <div
          style={{
            marginBottom: "16px",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Space>
            {searchParameterOf(resource) && (
              <Search
                placeholder="搜索数据..."
                allowClear
                style={{ width: 300 }}
                onSearch={list.search}
                enterButton={<SearchOutlined />}
              />
            )}
            <Button icon={<FilterOutlined />}>筛选</Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => refetch()}
              loading={list.isLoading}
            >
              刷新
            </Button>
          </Space>
          <Space>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              添加新项
            </Button>
          </Space>
        </div>

        <ResourceTable service={service} resource={resource} list={list} actionHandlers={actionHandlers} />
      </Card>

      {/* 资源操作表单 */}
      <Drawer
        title={`${currentAction === "create" ? "添加" : "编辑"}资源`}
        placement="right"
        size="large"
        open={showActionForm}
        onClose={closeActionForm}
        destroyOnClose
        styles={{
          body: { padding: 0 },
        }}
      >
        {resource && (
          <ResourceActionForm
            service={service!}
            resource={resource}
            action={currentAction}
            initialData={selectedItem}
            onSuccess={handleFormSuccess}
            onCancel={closeActionForm}
          />
        )}
      </Drawer>

      {/* 删除确认对话框 */}
      {resource && itemToDelete && (
        <ResourceDeleteConfirm
          service={service!}
          resource={resource}
          item={itemToDelete}
          open={showDeleteConfirm}
          onSuccess={handleDeleteSuccess}
          onCancel={closeDeleteConfirm}
        />
      )}
    </div>
  );
};

export default ResourceList;
