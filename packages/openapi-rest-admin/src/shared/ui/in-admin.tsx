import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Toast as BaseToast } from '@base-ui/react/toast';
import { type ComponentType, createContext, type ReactNode, useContext, useState } from 'react';

const Surface = createContext<HTMLElement | null | undefined>(undefined);

export function PortalSurface({ children }: { children: ReactNode }) {
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  return (
    <Surface value={surface}>
      {children}
      <div ref={setSurface} />
    </Surface>
  );
}

function inAdmin<Props extends object>(Portal: ComponentType<Props>) {
  return function PortalInAdmin(props: Props) {
    return <Portal container={useContext(Surface)} {...props} />;
  };
}

export const AlertDialog = { ...BaseAlertDialog, Portal: inAdmin(BaseAlertDialog.Portal) };
export const Combobox = { ...BaseCombobox, Portal: inAdmin(BaseCombobox.Portal) };
export const Dialog = { ...BaseDialog, Portal: inAdmin(BaseDialog.Portal) };
export const Menu = { ...BaseMenu, Portal: inAdmin(BaseMenu.Portal) };
export const Toast = { ...BaseToast, Portal: inAdmin(BaseToast.Portal) };
