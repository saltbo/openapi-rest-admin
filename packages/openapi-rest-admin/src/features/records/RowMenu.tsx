import { EllipsisIcon } from 'lucide-react';
import { Link } from 'react-router';
import { recordPageOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { takesValues, usePanel } from '~/features/editing';
import { Button } from '~/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '~/shared/ui/dropdown-menu';
import { can, canEdit, identifierText, recordActionsOf } from './abilities';

interface RowMenuProps {
  resource: Resource;
  page: string;
  record: Record<string, unknown>;
  name: string;
  onDelete: () => void;
}

export const hasRowMenu = (resource: Resource) => canEdit(resource) || can(resource, 'delete') || recordActionsOf(resource).length > 0;

export function RowMenu({ resource, page, record, name, onDelete }: RowMenuProps) {
  const t = useText();
  const { pageOf } = useApi();
  const { open } = usePanel();
  const id = identifierText(resource, record);
  const actions = recordActionsOf(resource);
  if (id === undefined && resource.identifier.recognized) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.rowActions(name)} />}>
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-36">
        {id !== undefined && resource.recordAddress && (
          <DropdownMenuItem render={<Link to={pageOf(recordPageOf(resource, page, id))} />}>{t.viewRecord}</DropdownMenuItem>
        )}
        {actions.map((action) => (
          <DropdownMenuItem key={action.name} onClick={() => open({ kind: 'action', action: action.name, record: id })}>
            {action.title}
          </DropdownMenuItem>
        ))}
        {canEdit(resource) && <DropdownMenuItem onClick={() => open({ kind: 'edit', record: id })}>{t.editRecord}</DropdownMenuItem>}
        {can(resource, 'delete') && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => (takesValues(resource.operations.delete) ? open({ kind: 'delete', record: id }) : onDelete())}>
              {t.deleteRecord}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
