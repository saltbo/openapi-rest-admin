import { Alert, Button, Space } from 'antd';
import { ApiError, MissingParametersError } from '../../lib/core/openapi-reset-client/src';
import type { ApiConnection } from '../../lib/core/openapi-reset-client/src';
import { ConnectionButton } from './ConnectionButton';
import { ParameterForm } from './ParameterForm';

interface RequestErrorProps {
  error: Error;
  connection: ApiConnection;
  onRetry?: () => void;
}

export function RequestError({ error, connection, onRetry }: RequestErrorProps) {
  if (error instanceof MissingParametersError) {
    return (
      <>
        <Alert type="info" showIcon message="请先填写 API 要求的参数" style={{ marginBottom: 16 }} />
        <ParameterForm connection={connection} operation={error.operation} preset={error.preset} onGiven={() => onRetry?.()} />
      </>
    );
  }

  const { status, statusText = '', details = [] } = error instanceof ApiError ? error : {};
  const mayNeedSettings = status === undefined || status === 401 || status === 403;
  return (
    <Alert
      type="error"
      showIcon
      role="alert"
      style={{ margin: '16px 0' }}
      message={status === undefined ? '请求没有完成' : `${status} ${statusText}`.trim()}
      description={
        <Space direction="vertical">
          <span>{error.message}</span>
          {details.length > 0 && (
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {details.map(({ at, message }, index) => (
                <li key={index}>{at ? `${at}: ${message}` : message}</li>
              ))}
            </ul>
          )}
          <Space>
            {mayNeedSettings && <ConnectionButton connection={connection} />}
            {onRetry && <Button onClick={onRetry}>重试</Button>}
          </Space>
        </Space>
      }
    />
  );
}
