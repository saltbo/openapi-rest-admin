import { Alert, Button, Divider, Form, Input, Select, Space, Tag, Typography } from 'antd';
import { useId, useState } from 'react';
import { useConnectionVersion } from '../../hooks/useConnectionVersion';
import type { SecurityScheme } from '../../lib/core/openapi';
import type { ApiConnection, Credential } from '../../lib/core/openapi-reset-client/src';

const { Text, Title } = Typography;

export function ConnectionSettings({ connection }: { connection: ApiConnection }) {
  useConnectionVersion(connection);
  const { origins } = connection;
  const [chosenOrigin, setChosenOrigin] = useState<string>();
  const origin = chosenOrigin && origins.includes(chosenOrigin) ? chosenOrigin : origins[0];
  const schemes = Object.entries(connection.securitySchemes);

  return (
    <>
      <Title level={5}>服务器</Title>
      <ServerForm connection={connection} />
      <Divider />
      <Title level={5}>凭据</Title>
      {schemes.length === 0 && <Text type="secondary">文档没有声明认证方式。</Text>}
      {schemes.length > 0 && !origin && <Text type="secondary">请先选择服务器。</Text>}
      {schemes.length > 0 && origin && (
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <Text type="secondary">凭据只发送到 {origin}，刷新页面后需要重新填写。</Text>
          {origins.length > 1 && (
            <Select
              aria-label="凭据发送到"
              value={origin}
              onChange={setChosenOrigin}
              options={origins.map((value) => ({ value }))}
              style={{ width: '100%' }}
            />
          )}
          {schemes.map(([name, scheme]) => (
            <CredentialEntry key={`${origin} ${name}`} connection={connection} origin={origin} name={name} scheme={scheme} />
          ))}
        </Space>
      )}
    </>
  );
}

function ServerForm({ connection }: { connection: ApiConnection }) {
  const { servers, selected } = connection;
  const [form] = Form.useForm<{ url: string; variables?: Record<string, string> }>();
  const formName = useId();
  const [url, setUrl] = useState(selected.url);
  const [problem, setProblem] = useState<string>();
  const variables = Object.entries(servers.find((server) => server.url === url)!.variables);

  const apply = (values: { url: string; variables?: Record<string, string | undefined> }) => {
    const given = Object.entries(values.variables ?? {}).filter((entry): entry is [string, string] => Boolean(entry[1]));
    try {
      connection.selectServer({ url: values.url, variables: Object.fromEntries(given) });
      setProblem(undefined);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  return (
    <Form form={form} name={formName} layout="vertical" initialValues={selected} onFinish={apply}>
      <Form.Item name="url" label="地址">
        <Select
          onChange={setUrl}
          options={servers.map((server) => ({
            value: server.url,
            label: server.description ? `${server.url} (${server.description})` : server.url,
          }))}
        />
      </Form.Item>
      {variables.map(([name, variable]) => (
        <Form.Item
          key={`${url} ${name}`}
          name={['variables', name]}
          label={name}
          extra={variable.description}
          rules={[{ required: variable.default === undefined, message: `请填写 ${name}` }]}
        >
          {variable.enum ? (
            <Select allowClear placeholder={variable.default} options={variable.enum.map((value) => ({ value }))} />
          ) : (
            <Input placeholder={variable.default} autoComplete="off" />
          )}
        </Form.Item>
      ))}
      {problem && <Alert type="error" message={problem} style={{ marginBottom: 16 }} />}
      <Button htmlType="submit">使用此服务器</Button>
    </Form>
  );
}

interface CredentialEntryProps {
  connection: ApiConnection;
  origin: string;
  name: string;
  scheme: SecurityScheme;
}

function CredentialEntry({ connection, origin, name, scheme }: CredentialEntryProps) {
  const [form] = Form.useForm<{ value: string; username: string; password?: string }>();
  const formName = useId();
  const isEntered = connection.hasCredential(origin, name);
  const takesSession = scheme.type === 'oauth' || scheme.type === 'bearer';

  if (scheme.type === 'unsupported') {
    return <Text type="secondary">{`${name}：暂不支持 ${scheme.declared} 认证。`}</Text>;
  }
  if (scheme.type === 'apiKey' && scheme.in === 'cookie') {
    return <Text type="secondary">{`${name}：使用 Cookie ${scheme.parameter}，请先在此浏览器登录该 API。`}</Text>;
  }

  const save = ({ value, username, password = '' }: { value: string; username: string; password?: string }) => {
    const credential: Credential = scheme.type === 'basic' ? { username, password } : { value: value.trim() };
    form.resetFields();
    connection.enterCredential(origin, name, credential);
  };

  return (
    <Form form={form} name={formName} layout="vertical" onFinish={save} aria-label={name}>
      <Space style={{ marginBottom: 8 }}>
        <Text strong>{name}</Text>
        {isEntered && <Tag color="green">已填写</Tag>}
        {!isEntered && takesSession && connection.hasSession(origin) && <Tag color="green">已登录</Tag>}
      </Space>
      {scheme.type === 'basic' ? (
        <>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请填写用户名' }]}>
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item name="password" label="密码">
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </>
      ) : (
        <Form.Item name="value" label={scheme.type === 'apiKey' ? scheme.parameter : '访问令牌'} rules={[{ required: true, whitespace: true, message: '请填写' }]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
      )}
      <Space>
        <Button type="primary" htmlType="submit">
          保存
        </Button>
        {isEntered && <Button onClick={() => connection.forgetCredential(origin, name)}>清除</Button>}
      </Space>
    </Form>
  );
}
