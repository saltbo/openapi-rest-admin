import type { ReactNode } from 'react';
import { useText } from '~/shared/lib/language';
import { Copyable } from '~/shared/ui/copyable';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/shared/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/shared/ui/tabs';
import { consoleCommands, consoleConfiguration, DOCUMENT_FILE, embedCode, type Handover, UNKNOWN_SERVER } from './code';

export function HandoverDialog({ handover, onClose }: { handover: Handover | Error; onClose: () => void }) {
  const t = useText();
  if (handover instanceof Error) {
    return (
      <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.useInProject}</DialogTitle>
            <DialogDescription role="alert">{t.notLoaded}</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }
  const { name, documentUrl, adapter, server } = handover;
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6 text-lg font-semibold wrap-anywhere">{t.handoverTitle(name)}</DialogTitle>
          <DialogDescription>{t.handoverHint}</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="embed" className="min-w-0">
          <TabsList>
            <TabsTrigger value="embed">{t.embed}</TabsTrigger>
            <TabsTrigger value="console">{t.console}</TabsTrigger>
            <TabsTrigger value="adapter">{t.adapter}</TabsTrigger>
          </TabsList>
          <Way value="embed">
            <p>{t.embedHint}</p>
            {!documentUrl && <p>{t.fileBeside(DOCUMENT_FILE)}</p>}
            {!server && <p>{t.serverMissing(UNKNOWN_SERVER)}</p>}
            <Copyable label="index.html" text={embedCode(handover, location.origin)} />
            <p className="text-muted-foreground">{t.corsHint}</p>
          </Way>
          <Way value="console">
            <p>{t.consoleHint}</p>
            {!documentUrl && <p>{t.fileInFolder(DOCUMENT_FILE)}</p>}
            {!server && <p>{t.serverMissing(UNKNOWN_SERVER)}</p>}
            <Copyable label={t.consoleConfiguration} text={consoleConfiguration(handover)} />
            <Copyable label={t.consoleCommands} text={consoleCommands} />
            <p className="text-muted-foreground">{t.corsHint}</p>
          </Way>
          <Way value="adapter">
            <p>{adapter ? t.adapterUse : t.adapterNone}</p>
            {adapter && <Copyable label="adapter.json" text={JSON.stringify(adapter, null, 2)} />}
          </Way>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Way({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsContent value={value} className="flex min-w-0 flex-col gap-3 pt-2">
      {children}
    </TabsContent>
  );
}
