export const SETTINGS_ACTION_TYPE = {
  toggle: 't',
  reminder: 'r',
  quietHours: 'q',
} as const;

export type SettingsActionType = (typeof SETTINGS_ACTION_TYPE)[keyof typeof SETTINGS_ACTION_TYPE];

export const SETTINGS_CALLBACK_PATTERN = /^s:(t|r|q):(\w+)$/;

export function buildSettingsCallbackData(
  actionType: SettingsActionType,
  actionValue: string | number,
): string {
  return `s:${actionType}:${actionValue}`;
}
