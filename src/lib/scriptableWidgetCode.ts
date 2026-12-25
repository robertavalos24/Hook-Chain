/** Fills the Scriptable widget script with this shop's live project, database, and private feed token. */

export interface ScriptableWidgetConfig {
  projectId: string;
  databaseId: string;
  apiKey: string;
  feedToken: string;
  studioUrl: string;
}

const PLACEHOLDERS: Record<keyof ScriptableWidgetConfig, string> = {
  projectId: 'YOUR_PROJECT_ID',
  databaseId: 'YOUR_DATABASE_ID',
  apiKey: 'YOUR_API_KEY',
  feedToken: 'YOUR_FEED_TOKEN',
  studioUrl: 'https://hookandchain.co/admin'
};

export function fillScriptableWidgetCode(template: string, config: ScriptableWidgetConfig): string {
  return template
    .replace(`const PROJECT_ID = "${PLACEHOLDERS.projectId}";`, `const PROJECT_ID = ${JSON.stringify(config.projectId)};`)
    .replace(`const DATABASE_ID = "${PLACEHOLDERS.databaseId}";`, `const DATABASE_ID = ${JSON.stringify(config.databaseId)};`)
    .replace(`const API_KEY = "${PLACEHOLDERS.apiKey}";`, `const API_KEY = ${JSON.stringify(config.apiKey)};`)
    .replace(`const FEED_TOKEN = "${PLACEHOLDERS.feedToken}";`, `const FEED_TOKEN = ${JSON.stringify(config.feedToken)};`)
    .replace(`const STUDIO_URL = "${PLACEHOLDERS.studioUrl}";`, `const STUDIO_URL = ${JSON.stringify(config.studioUrl)};`);
}

export function scriptableStudioUrl(origin = 'https://hookandchain.co'): string {
  return `${String(origin || 'https://hookandchain.co').replace(/\/+$/, '')}/admin`;
}
