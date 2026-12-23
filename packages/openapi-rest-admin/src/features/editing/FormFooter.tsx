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
    <div className="sticky -bottom-5 z-10 -mx-5 mt-6 -mb-5 flex flex-wrap items-center gap-2 border-t bg-popover px-5 py-3.5">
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
