import { cn } from 'cn';
import { Link, Navigate } from 'react-router';
import { useText } from '~/shared/lib/language';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { buttonVariants } from '~/shared/ui/button';
import { useAuth } from './AuthContext';

export function SignInReturn({ home }: { home: string }) {
  const t = useText();
  const { auth, state } = useAuth();
  if (state.status !== 'signed-out' || !state.error) return <Navigate to={auth.returnedFrom?.returnTo ?? home} replace />;
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertTitle>{t.signInFailed}</AlertTitle>
        <AlertDescription>{state.error}</AlertDescription>
      </Alert>
      <Link to={home} className={cn(buttonVariants({ variant: 'outline' }))}>
        {t.allResources}
      </Link>
    </div>
  );
}
