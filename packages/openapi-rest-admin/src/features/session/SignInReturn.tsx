import { cn } from 'cn';
import { Link, Navigate } from 'react-router';
import { useText } from '~/shared/lib/language';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { buttonVariants } from '~/shared/ui/button';
import { Opening } from '~/shared/ui/opening';
import { useAuth } from './AuthContext';

export function SignInReturn({ home }: { home: { to: string; text: string } }) {
  const t = useText();
  const { auth, state } = useAuth();
  if (state.status === 'starting') return <Opening text={t.signingIn} />;
  if (state.status !== 'signed-out' || !state.error) return <Navigate to={auth.returnedFrom?.returnTo ?? home.to} replace />;
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertTitle>{t.signInFailed}</AlertTitle>
        <AlertDescription>{state.error}</AlertDescription>
      </Alert>
      <Link to={home.to} className={cn(buttonVariants({ variant: 'outline' }))}>
        {home.text}
      </Link>
    </div>
  );
}
