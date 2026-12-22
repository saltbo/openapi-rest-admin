import { KeyOutlined } from '@ant-design/icons';
import { Button, Drawer } from 'antd';
import { useState } from 'react';
import type { ApiConnection } from '../../lib/core/openapi-reset-client/src';
import { ConnectionSettings } from './ConnectionSettings';

export function ConnectionButton({ connection }: { connection: ApiConnection }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button icon={<KeyOutlined />} onClick={() => setIsOpen(true)}>
        服务器与凭据
      </Button>
      <Drawer title="服务器与凭据" open={isOpen} onClose={() => setIsOpen(false)} destroyOnHidden>
        <ConnectionSettings connection={connection} />
      </Drawer>
    </>
  );
}
