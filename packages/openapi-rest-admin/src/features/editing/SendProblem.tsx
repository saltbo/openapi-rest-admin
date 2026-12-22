import { useEffect, useRef } from 'react';
import { RequestError } from '~/features/connection';

export function SendProblem({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) place.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  if (!error) return null;
  return (
    <div ref={place} className="mb-6">
      <RequestError error={error} onRetry={onRetry} />
    </div>
  );
}
