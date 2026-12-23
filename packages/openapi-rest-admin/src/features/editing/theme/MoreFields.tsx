import { ChevronRightIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { FieldGroup } from '~/shared/ui/field';

export function MoreFields({ count, hasProblem, children }: { count: number; hasProblem: boolean; children: ReactNode }) {
  const t = useText();
  const content = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(hasProblem);
  useEffect(() => {
    if (hasProblem) setIsOpen(true);
  }, [hasProblem]);
  useEffect(() => {
    if (isOpen && hasProblem) content.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [isOpen, hasProblem]);
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger render={<Button type="button" variant="ghost" className="group/trigger -ml-2.5" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {t.moreFields(count)}
      </CollapsibleTrigger>
      <CollapsibleContent ref={content} keepMounted>
        <FieldGroup className="pt-4">{children}</FieldGroup>
      </CollapsibleContent>
    </Collapsible>
  );
}
