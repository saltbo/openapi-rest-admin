import { TrialProblem } from './trial';

export const fieldOf = (error: Error) => {
  if (error instanceof TrialProblem) return error.field;
  return error.name === 'AdapterError' ? 'adapter' : 'document';
};

export function explain(error: Error, problems: Parameters<TrialProblem['explain']>[0]): string {
  if (error instanceof TrialProblem) return error.explain(problems);
  return fieldOf(error) === 'adapter' ? problems.adapterMisfit(error.message) : problems.notADocument(error.message);
}
