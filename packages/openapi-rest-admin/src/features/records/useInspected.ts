import { useLocation, useNavigate, useSearchParams } from 'react-router';

const OPEN = 'open';

export function useInspected() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const inspected = params.get(OPEN) ?? undefined;

  const inspect = (id: string) => {
    const next = new URLSearchParams(params);
    next.set(OPEN, id);
    const isWalking = inspected !== undefined;
    setParams(next, { replace: isWalking, state: { ...state, isInspecting: isWalking ? state?.isInspecting : true } });
  };
  const leave = () => {
    if (state?.isInspecting) return void navigate(-1);
    const next = new URLSearchParams(params);
    next.delete(OPEN);
    setParams(next, { replace: true, state });
  };
  return { inspected, inspect, leave };
}
