import { Alert, Button, Space, Spin } from 'antd';
import { Navigate, useNavigate } from 'react-router';
import { useAuth } from '../../components/auth/AuthContext';

export default function AuthCallback() {
  const { auth, state } = useAuth();
  const navigate = useNavigate();

  if (state.status === 'starting') return <Spin size="large" />;
  if (state.status === 'signed-out' && state.error) {
    return (
      <Space direction="vertical">
        <Alert message="Authentication Error" description={state.error} type="error" showIcon />
        <Button type="primary" onClick={() => navigate('/', { replace: true })}>
          Return to Home
        </Button>
      </Space>
    );
  }
  return <Navigate to={auth.returnedFrom?.returnTo ?? '/'} replace />;
}
