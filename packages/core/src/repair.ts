/** Turns validation errors into a message the parent pastes back into the AI chat. */
import type { Issue } from './compile.ts';

export function repairPrompt(errors: Issue[], language: 'de' | 'en' = 'de'): string {
  const list = errors.map((e, i) => `${i + 1}. ${e.where}: ${e.message}`).join('\n');
  if (language === 'en')
    return [
      'The KompassMe app found these problems in your JSON:',
      '',
      list,
      '',
      'Please fix only these points and change nothing else. Then output the complete corrected JSON again, in one single code block, with no text after it.',
    ].join('\n');
  return [
    'Die KompassMe-App hat in deinem JSON diese Fehler gefunden:',
    '',
    list,
    '',
    'Bitte korrigiere nur diese Stellen und ändere sonst nichts. Gib danach das vollständige, korrigierte JSON noch einmal aus – in einem einzigen Codeblock und ohne Text danach.',
  ].join('\n');
}
