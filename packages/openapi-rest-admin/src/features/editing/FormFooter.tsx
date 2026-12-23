import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Spinner } from '~/shared/ui/spinner';

interface FormFooterProps {
  submit: string;
  isSending: boolean;
  note?: string;
  onCancel: () => void;
}

export function FormFooter({ submit, isSending, note, onCancel }: FormFooterProps) {
  const t = useText();
  return (
    <div className="sticky -bottom-4 z-10 -mx-4 mt-auto -mb-4 flex flex-wrap items-center gap-2 border-t border-t-input bg-popover px-4 py-3">
      <Button type="submit" disabled={isSending}>
        {isSending && <Spinner aria-label={t.loading} data-icon="inline-start" />}
        {submit}
      </Button>
      <Button type="button" variant="outline" disabled={isSending} onClick={onCancel}>
        {t.cancel}
      </Button>
      {note && (
        <p role="status" className="text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  );
}
