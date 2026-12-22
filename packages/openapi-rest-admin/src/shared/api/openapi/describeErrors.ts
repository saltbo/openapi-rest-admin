import type { ErrorObject } from 'ajv';
import { escapePointer } from './pointer';
import type { DocumentProblem } from './types';

export function describeErrors(errors: ErrorObject[], prefix: string, explainPattern: (error: ErrorObject) => string): DocumentProblem[] {
  return errors
    .filter(({ keyword }) => keyword !== 'if' && keyword !== 'propertyNames')
    .map((error) => {
      const place = error.instancePath.slice(1);
      switch (error.keyword) {
        case 'additionalProperties':
          return { at: `${prefix}${place && `${place}/`}${escapePointer(error.params.additionalProperty)}`, message: 'This name is not known here.' };
        case 'required':
          return { at: `${prefix}${place && `${place}/`}${error.params.missingProperty}`, message: 'This is missing.' };
        case 'type':
          return { at: `${prefix}${place}`, message: `This must be ${[error.params.type].flat().join(' or ')}.` };
        case 'const':
          return { at: `${prefix}${place}`, message: `This must be ${error.params.allowedValue}.` };
        case 'enum':
          return { at: `${prefix}${place}`, message: `This must be one of ${error.params.allowedValues.join(', ')}.` };
        case 'pattern':
          return { at: `${prefix}${place}`, message: explainPattern(error) };
        default:
          return { at: `${prefix}${place}`, message: `This ${error.message}.` };
      }
    });
}
