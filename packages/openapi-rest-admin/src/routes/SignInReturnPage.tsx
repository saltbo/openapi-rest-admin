import { SignInReturn } from '~/features/session';
import { useText } from '~/shared/lib/language';

export function SignInReturnPage({ isConsole = false }: { isConsole?: boolean }) {
  const t = useText();
  return <SignInReturn home={{ to: '/', text: isConsole ? t.allServices : t.allResources }} />;
}
