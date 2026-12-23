import { createContext, useContext } from 'react';
import { readableName } from '~/shared/lib/names';

const ApiNames = createContext(false);
export const ApiNamesProvider = ApiNames.Provider;
export const useApiNames = () => useContext(ApiNames);

export function useNameOf(): (name: string) => string {
  return useApiNames() ? (name) => name : readableName;
}

interface FieldNameProps {
  name: string;
  hint?: string;
  isAsGiven?: boolean;
}

export function FieldName({ name, hint, isAsGiven = false }: FieldNameProps) {
  const showsApiNames = useApiNames();
  const shown = showsApiNames || isAsGiven ? name : readableName(name);
  const title = [shown !== name && name, hint].filter(Boolean).join('\n');
  return (
    <span title={title || undefined} className={showsApiNames ? 'font-mono text-xs' : undefined}>
      {shown}
    </span>
  );
}
