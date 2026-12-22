import { Button, Space, Typography } from 'antd';
import { ParameterForm } from '~/components/connection/ParameterForm';
import { RequestError } from '~/components/connection/RequestError';
import type { ActionHandler } from '~/components/json-schema-ui/core/types';
import { Table } from '~/components/json-schema-ui/themes/antd';
import type { OpenAPIService, Resource } from '~/lib/core';
import { MissingParametersError } from '~/lib/core/openapi-reset-client/src';
import type { ResourceListState } from '../hooks/useResourceList';

interface ResourceTableProps {
  service: OpenAPIService;
  resource: Resource;
  list: ResourceListState;
  actionHandlers: ActionHandler;
}

export function ResourceTable({ service, resource, list, actionHandlers }: ResourceTableProps) {
  const { page, error, pager, isLoading, refetch, restart } = list;
  const connection = service.getConnection();
  if (error instanceof MissingParametersError) return <RequestError error={error} connection={connection} onRetry={restart} />;

  const numbered = page?.isNumbered && {
    current: pager.number,
    pageSize: page.pageSize,
    total: page.total!,
    showSizeChanger: true,
    showQuickJumper: true,
    onChange: pager.goTo,
  };
  return (
    <>
      <ParameterForm connection={connection} operation={resource.operations.list} preset={resource.query.list} onGiven={restart} />
      {error ? (
        <RequestError error={error} connection={connection} onRetry={refetch} />
      ) : (
        <Table
          schema={service.getResourceTableSchema(resource)}
          data={page?.records ?? []}
          loading={isLoading}
          actionHandlers={actionHandlers}
          {...(numbered && { pagination: numbered })}
        />
      )}
      {!page?.isNumbered && (pager.previous || pager.next) && (
        <Space style={{ marginTop: 16 }}>
          <Button disabled={!pager.previous} onClick={pager.previous}>
            上一页
          </Button>
          <Typography.Text type="secondary">{`第 ${pager.number} 页${page?.total === undefined ? '' : `，共 ${page.total} 条`}`}</Typography.Text>
          <Button disabled={!pager.next} onClick={pager.next}>
            下一页
          </Button>
        </Space>
      )}
    </>
  );
}
