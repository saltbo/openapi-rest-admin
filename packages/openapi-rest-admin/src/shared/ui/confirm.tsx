import type { ReactNode } from 'react';
import { useText } from '~/shared/lib/language';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog';
import { Spinner } from './spinner';

interface ConfirmProps {
  isOpen: boolean;
  title: string;
  description: ReactNode;
  confirm: string;
  cancel?: string;
  isDestructive?: boolean;
  isReady?: boolean;
  isWorking?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

export function Confirm(props: ConfirmProps) {
  const { isOpen, title, description, confirm, cancel, isDestructive, isReady = true, isWorking, onConfirm, onCancel, children } = props;
  const t = useText();
  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && !isWorking && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isWorking}>{cancel ?? t.cancel}</AlertDialogCancel>
          <AlertDialogAction variant={isDestructive ? 'destructive' : 'default'} disabled={isWorking || !isReady} onClick={onConfirm}>
            {isWorking && <Spinner aria-label={t.loading} data-icon="inline-start" />}
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
