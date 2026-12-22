import { SignInReturn } from '~/features/session';
import { useText } from '~/shared/lib/language';

export function SignInReturnPage({ hasServices = false }: { hasServices?: boolean }) {
  const t = useText();
  return <SignInReturn home={{ to: '/', text: hasServices ? t.allServices : t.allResources }} />;
}
