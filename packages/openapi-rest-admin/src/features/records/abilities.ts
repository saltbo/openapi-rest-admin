import { identifierOf, type OperationRole, recordParametersOf, type Resource, type ResourceAction } from '~/shared/api';
import { editRoleOf } from '~/features/editing';

type Raw = Record<string, unknown>;

export function identifierText(resource: Resource, record: Raw): string | undefined {
  const { identifier } = resource;
  if (!identifier.recognized) return undefined;
  const value = identifier.at.reduce<any>((node, field) => node?.[field], record);
  return value === undefined || value === null ? undefined : identifierOf(resource, record);
}

export function can(resource: Resource, role: OperationRole): boolean {
  const operation = resource.operations[role];
  return operation !== undefined && (resource.identifier.recognized || recordParametersOf(resource.id, operation.path).length === 0);
}

export const canEdit = (resource: Resource) => can(resource, editRoleOf(resource));

export const recordActionsOf = (resource: Resource): ResourceAction[] => (resource.identifier.recognized ? actionsOnRecord(resource) : []);

export const actionsOnRecord = (resource: Resource): ResourceAction[] => resource.actions.filter((action) => action.onRecord);
