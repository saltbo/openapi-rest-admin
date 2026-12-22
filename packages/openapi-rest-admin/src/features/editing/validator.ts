import type { RJSFSchema, RJSFValidationError } from '@rjsf/utils';
import { customizeValidator } from '@rjsf/validator-ajv8';
import { isLongInteger } from '~/shared/api';

export const validator = customizeValidator();

const isValid = validator.isValid.bind(validator);
validator.isValid = (schema, value, root) => isValid(withoutEmptyChoice(schema), value, root);

function withoutEmptyChoice(schema: RJSFSchema): RJSFSchema {
  const { anyOf, ...rest } = schema;
  return anyOf?.length === 0 ? rest : schema;
}

const validate = validator.validateFormData.bind(validator);
validator.validateFormData = (value, schema, customValidate, transformErrors, uiSchema) => {
  const refuses = ({ name, params, property = '' }: RJSFValidationError) => {
    const at = property.split(/[.[\]'"]+/).filter(Boolean);
    const isNumeric = [params?.type].flat().some((type) => type === 'integer' || type === 'number');
    return !(name === 'type' && isNumeric && isLongInteger(at.reduce<any>((node, key) => node?.[key], value)));
  };
  const explain = (errors: RJSFValidationError[]) => {
    const refused = errors.filter(refuses);
    return transformErrors ? transformErrors(refused, uiSchema) : refused;
  };
  return validate(value, schema, customValidate, explain, uiSchema);
};
