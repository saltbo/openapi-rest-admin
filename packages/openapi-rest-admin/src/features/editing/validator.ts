import type { RJSFSchema } from '@rjsf/utils';
import { customizeValidator } from '@rjsf/validator-ajv8';

export const validator = customizeValidator();

const isValid = validator.isValid.bind(validator);
validator.isValid = (schema, value, root) => isValid(withoutEmptyChoice(schema), value, root);

function withoutEmptyChoice(schema: RJSFSchema): RJSFSchema {
  const { anyOf, ...rest } = schema;
  return anyOf?.length === 0 ? rest : schema;
}
