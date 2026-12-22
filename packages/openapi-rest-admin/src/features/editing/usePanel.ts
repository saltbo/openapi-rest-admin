import { useLocation, useNavigate, useSearchParams } from 'react-router';

export interface PanelAddress {
  kind: 'new' | 'edit' | 'view' | 'delete' | 'action';
  action?: string;
  record?: string;
}

const PANEL = 'panel';
const RECORD = 'record';
const ACTION = 'action:';

export function usePanel() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const open = ({ kind, action, record }: PanelAddress) => {
    const next = new URLSearchParams(params);
    next.set(PANEL, kind === 'action' ? ACTION + action : kind);
    if (record === undefined) next.delete(RECORD);
    else next.set(RECORD, record);
    setParams(next, { state: { ...state, isPanel: true } });
  };
  const close = () => {
    if (state?.isPanel) return void navigate(-1);
    const next = new URLSearchParams(params);
    next.delete(PANEL);
    next.delete(RECORD);
    setParams(next, { replace: true, state });
  };
  return { panel: readPanel(params), open, close };
}

function readPanel(params: URLSearchParams): PanelAddress | null {
  const kind = params.get(PANEL);
  const record = params.get(RECORD) ?? undefined;
  if (kind?.startsWith(ACTION)) return { kind: 'action', action: kind.slice(ACTION.length), record };
  if (kind === 'new' || kind === 'edit' || kind === 'view' || kind === 'delete') return { kind, record };
  return null;
}
