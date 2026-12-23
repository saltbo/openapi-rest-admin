import { Settings2Icon } from 'lucide-react';
import { type Language, LANGUAGES, useText } from '~/shared/lib/language';
import { type Theme, THEMES } from '~/shared/persistence/preferences';
import { Button } from '~/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/shared/ui/dropdown-menu';
import { usePreferences } from './PreferencesProvider';

export function PreferencesMenu() {
  const t = useText();
  const { preferences, change } = usePreferences();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t.preferences} />}>
        <Settings2Icon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.language}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={preferences.language} onValueChange={(language: Language) => change({ language })}>
            {Object.entries(LANGUAGES).map(([language, name]) => (
              <DropdownMenuRadioItem key={language} value={language} lang={language}>
                {name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.theme}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={preferences.theme} onValueChange={(theme: Theme) => change({ theme })}>
            {THEMES.map((theme) => (
              <DropdownMenuRadioItem key={theme} value={theme}>
                {t[theme]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={preferences.showsApiNames === true} onCheckedChange={(showsApiNames) => change({ showsApiNames })}>
          {t.apiNames}
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
