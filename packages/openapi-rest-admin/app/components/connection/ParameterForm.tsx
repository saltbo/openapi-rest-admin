import { Button, Form, Input, InputNumber, Select } from 'antd';
import { useId } from 'react';
import type { ApiOperation, ApiParameter, Schema } from '../../lib/core/openapi';
import { type ApiConnection, requiredParametersOf } from '../../lib/core/openapi-reset-client/src';

interface ParameterFormProps {
  connection: ApiConnection;
  operation: ApiOperation;
  preset?: Record<string, unknown>;
  onGiven: () => void;
}

export function ParameterForm({ connection, operation, preset = {}, onGiven }: ParameterFormProps) {
  const formName = useId();
  const parameters = requiredParametersOf(operation);
  if (parameters.length === 0) return null;
  const given = connection.parametersOf(operation);
  const initialValues = parameters.map(({ name, schema }) => given[name] ?? preset[name] ?? schema.default);

  return (
    <Form
      name={formName}
      layout="vertical"
      initialValues={{ values: initialValues }}
      style={{ marginBottom: 16 }}
      onFinish={({ values }: { values: unknown[] }) => {
        connection.giveParameters(operation, Object.fromEntries(parameters.map(({ name }, index) => [name, values[index]])));
        onGiven();
      }}
    >
      {parameters.map((parameter, index) => (
        <Form.Item
          key={parameter.name}
          name={['values', index]}
          label={parameter.name}
          extra={parameter.description}
          rules={[{ required: true, message: `请填写 ${parameter.name}` }]}
        >
          {inputFor(parameter)}
        </Form.Item>
      ))}
      <Button type="primary" htmlType="submit">
        应用
      </Button>
    </Form>
  );
}

function inputFor({ schema }: ApiParameter) {
  if (schema.type === 'array') {
    const choices = (schema.items as Schema | undefined)?.enum;
    return <Select mode={choices ? 'multiple' : 'tags'} options={choices?.map((value) => ({ value, label: String(value) }))} />;
  }
  if (schema.type === 'boolean') return <Select options={[true, false].map((value) => ({ value, label: String(value) }))} />;
  if (schema.enum) return <Select options={schema.enum.map((value) => ({ value, label: String(value) }))} />;
  if (schema.type === 'integer' || schema.type === 'number') return <InputNumber style={{ width: '100%' }} />;
  return <Input autoComplete="off" />;
}
