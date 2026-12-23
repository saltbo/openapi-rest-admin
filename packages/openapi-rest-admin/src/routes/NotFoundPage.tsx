import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { NothingHere } from './NothingHere';

export function NotFoundPage() {
  const t = useText();
  const { base } = useApi();
  return (
    <div className="pt-6">
      <NothingHere title={t.pageNotFound} hint={t.pageNotFoundHint} way={{ to: base || '/', text: t.allResources }} />
    </div>
  );
}
