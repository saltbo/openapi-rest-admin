import React from "react";
import { Card, Button, Drawer } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useResourceDialogs } from "~/pages/resource-explorer/hooks/useResourceDialogs";
import { useResourceList } from "~/pages/resource-explorer/hooks/useResourceList"; // TODO: 文件名拼写错误
import { ResourceActionForm } from "~/pages/resource-explorer/components/ResourceActionForm";
import { ResourceDeleteConfirm } from "~/pages/resource-explorer/components/ResourceDeleteConfirm";
import { useResource } from "../hooks/useResource";
import { capitalizeFirst } from "~/components";
import { ResourceTable } from "./ResourceTable";
import type { Resource } from "~/lib/core";
import { PathParamResolver } from "~/lib/core";
import { useLocation, useNavigate } from "react-router";

interface SingleSubResourceListProps {
  subResource: Resource;
}

export const SingleSubResourceList: React.FC<SingleSubResourceListProps> = ({
  subResource,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const resourcePath = location.pathname.substring(2); // 去掉前缀 "/r"

  // 使用 useResource hook 获取服务和路径参数
  const { service } = useResource();

  // 使用 useResourceList hook 获取子资源数据
  const list = useResourceList(service, subResource);
  const { refetch } = list;

  // 使用 useResourceDialogs hook 管理对话框状态
  const {
    showActionForm,
    currentAction,
    selectedItem,
    showDeleteConfirm,
    itemToDelete,
    handleAdd,
    handleEdit,
    handleDelete,
    handleFormSuccess: originalHandleFormSuccess,
    handleDeleteSuccess: originalHandleDeleteSuccess,
    closeActionForm,
    closeDeleteConfirm,
  } = useResourceDialogs();

  // 包装成功处理函数以重新获取数据
  const handleFormSuccess = () => {
    originalHandleFormSuccess();
    refetch(); // 重新获取列表数据
  };

  const handleDeleteSuccess = () => {
    originalHandleDeleteSuccess();
    refetch(); // 重新获取列表数据
  };

  // 处理新增按钮点击
  const handleAddClick = () => {
    handleAdd();
  };

  const actionHandlers = {
    onDetail: (record: any) => {
      const readOperation = subResource.operations.read;
      if (!service || !readOperation) {
        throw new Error(`未找到 GET 操作以获取 ${subResource.name} 的详情`);
      }
      const detailPath = PathParamResolver.buildPath(readOperation.path, {
        ...PathParamResolver.extractPathParams(resourcePath, readOperation.path),
        ...service.getRecordParams(subResource, record),
      });
      navigate(`/r${detailPath}`);
    },
    onEdit: (record: any) => {
      handleEdit(record);
    },
    onDelete: (record: any) => {
      handleDelete(record);
    },
  };

  // 提取卡片标题组件
  const CardTitle = ({ showAddButton = true }) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "18px",
        fontWeight: "600",
        color: "#262626",
      }}
    >
      <span>{capitalizeFirst(subResource.name)}</span>
      {showAddButton && (
        <Button
          type="primary"
          size="middle"
          icon={<PlusOutlined />}
          onClick={handleAddClick}
          style={{
            borderRadius: "8px",
            fontWeight: "500",
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            border: "none",
          }}
        >
          创建新{subResource.name}
        </Button>
      )}
    </div>
  );

  // 提取卡片样式配置
  const cardStyles = {
    card: {
      borderRadius: "12px",
      boxShadow:
        "0 4px 12px rgba(0, 0, 0, 0.05), 0 2px 4px rgba(0, 0, 0, 0.08)",
      background: "#fff",
      overflow: "hidden",
    },
    head: {
      borderBottom: "1px solid #f0f0f0",
      background: "#fafafa",
      padding: "16px 24px",
    },
  };

  return (
    <>
      <Card
        title={<CardTitle />}
        bordered={false}
        style={cardStyles.card}
        headStyle={cardStyles.head}
        bodyStyle={{
          padding: "0",
        }}
      >
        {service && (
          <ResourceTable service={service} resource={subResource} list={list} actionHandlers={actionHandlers} />
        )}
      </Card>

      {/* 编辑表单抽屉 */}
      <Drawer
        title={`${currentAction === "create" ? "创建" : "编辑"} ${
          subResource.name
        }`}
        placement="right"
        open={showActionForm}
        onClose={closeActionForm}
        width={600}
        destroyOnClose
      >
        {service &&
          subResource &&
          (currentAction === "create" || selectedItem) && (
            <ResourceActionForm
              service={service}
              resource={subResource}
              action={currentAction}
              initialData={currentAction === "edit" ? selectedItem : undefined}
              onSuccess={handleFormSuccess}
              onCancel={closeActionForm}
            />
          )}
      </Drawer>

      {/* 删除确认对话框 */}
      {service && subResource && itemToDelete && (
        <ResourceDeleteConfirm
          service={service}
          resource={subResource}
          item={itemToDelete}
          open={showDeleteConfirm}
          onSuccess={handleDeleteSuccess}
          onCancel={closeDeleteConfirm}
        />
      )}
    </>
  );
};

export default SingleSubResourceList;
