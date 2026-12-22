import { PreferencesMenu } from '~/features/preferences';
import { Problem } from '~/routes/Problem';
import { ConsoleConfigError } from '~/shared/config';
import { useText } from '~/shared/lib/language';
import { Opening } from '~/shared/ui/opening';

export function ConsoleOpening({ error, onRetry }: { error?: Error; onRetry?: () => void }) {
  const t = useText();
  if (!error) return <Opening text={t.openingConsole} />;
  return (
    <main className="mx-auto flex min-h-(--admin-height,100dvh) max-w-2xl flex-col justify-center p-4">
      <Problem title={error instanceof ConsoleConfigError ? t.configurationRefused : t.configurationNotOpened} message={error.message} onRetry={onRetry}>
        <PreferencesMenu />
      </Problem>
    </main>
  );
}
