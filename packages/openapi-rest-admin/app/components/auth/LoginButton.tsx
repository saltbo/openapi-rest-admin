import { LoginOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Button, Dropdown, message } from 'antd';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AUTH_ERROR_MESSAGES } from '../../lib/auth/constants';
import { errorMessage } from '../../lib/auth/errorMessage';
import type { ApiConnection } from '../../lib/core/openapi-reset-client/src';
import { useAuth } from './AuthContext';

export function LoginButton({ connection }: { connection: ApiConnection }) {
  const { auth, state } = useAuth();
  const { pathname, search, hash } = useLocation();
  const problem = state.status === 'signed-out' ? state.error : undefined;

  useEffect(() => {
    if (problem) message.error(problem);
  }, [problem]);

  if (!auth.isConfigured) return null;

  const signIn = async () => {
    try {
      if (!connection.origin) throw new Error(AUTH_ERROR_MESSAGES.SERVER_NOT_CHOSEN);
      await auth.signIn({ apiOrigin: connection.origin, server: connection.selected, returnTo: `${pathname}${search}${hash}` });
    } catch (error) {
      message.error(errorMessage(error));
    }
  };

  const signOut = async () => {
    try {
      await auth.signOut();
    } catch (error) {
      message.error(errorMessage(error));
    }
    connection.changed();
  };

  if (state.status !== 'signed-in') {
    return (
      <Button type="primary" icon={<LoginOutlined />} loading={state.status === 'starting'} onClick={signIn}>
        Login
      </Button>
    );
  }

  const { name, nickname, email, picture } = state.user.profile;
  return (
    <Dropdown menu={{ items: [{ key: 'logout', icon: <LogoutOutlined />, label: 'Logout', onClick: signOut }] }} placement="bottomRight">
      <Button type="text">
        <Avatar size="small" src={picture} icon={!picture && <UserOutlined />} />
        <span>{name || nickname || email || 'User'}</span>
      </Button>
    </Dropdown>
  );
}
