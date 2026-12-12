import { InlineKeyboard } from 'grammy';
import type { SettingsView } from '../../clients/user-api/user-api.client';
import { SETTINGS_ACTION_TYPE, buildSettingsCallbackData } from '../callbacks/settings.callback';

/** Reminders published by ingestion (24 and 3 hours before the deadline). */
export const REMINDER_OPTIONS = [24, 3] as const;

interface QuietPreset {
  from: string | null;
  to: string | null;
  label: string;
}

/** Ready-made quiet hours. The key goes into callback data, so it is short. */
export const QUIET_PRESETS: Record<string, QuietPreset> = {
  off: { from: null, to: null, label: 'Off' },
  n1: { from: '22:00', to: '08:00', label: '22:00–08:00' },
  n2: { from: '23:00', to: '07:00', label: '23:00–07:00' },
  n3: { from: '00:00', to: '08:00', label: '00:00–08:00' },
};

export const TOGGLE_FIELDS = {
  report: 'notify_report',
  injuries: 'notify_injuries',
  price: 'notify_price',
} as const;

const QUIET_PRESET_BUTTONS_PER_ROW = 2;
const SWITCHED_OFF_TEXT = 'off';

export interface SettingsMessage {
  text: string;
  keyboard: InlineKeyboard;
}

const formatToggleMark = (isEnabled: boolean): string => (isEnabled ? '✅' : '❌');

function formatQuietHours(settings: SettingsView): string {
  if (!settings.quiet_from || !settings.quiet_to) {
    return SWITCHED_OFF_TEXT;
  }
  return `${settings.quiet_from}–${settings.quiet_to} (${settings.timezone})`;
}

function formatReminders(settings: SettingsView): string {
  const enabledReminderHours = REMINDER_OPTIONS.filter((hours) =>
    settings.deadline_reminder_hours.includes(hours),
  );
  if (enabledReminderHours.length === 0) {
    return SWITCHED_OFF_TEXT;
  }
  return enabledReminderHours.map((hours) => `${hours}h`).join(', ');
}

function buildSettingsText(settings: SettingsView): string {
  return [
    'Notification settings',
    '',
    `Gameweek report: ${formatToggleMark(settings.notify_report)}`,
    `Injury and news alerts: ${formatToggleMark(settings.notify_injuries)}`,
    `Price changes: ${formatToggleMark(settings.notify_price)}`,
    `Deadline reminders: ${formatReminders(settings)}`,
    `Quiet hours: ${formatQuietHours(settings)}`,
  ].join('\n');
}

function buildSettingsKeyboard(settings: SettingsView): InlineKeyboard {
  const { toggle, reminder, quietHours } = SETTINGS_ACTION_TYPE;

  const keyboard = new InlineKeyboard()
    .text(
      `${formatToggleMark(settings.notify_report)} Gameweek report`,
      buildSettingsCallbackData(toggle, 'report'),
    )
    .row()
    .text(
      `${formatToggleMark(settings.notify_injuries)} Injuries and news`,
      buildSettingsCallbackData(toggle, 'injuries'),
    )
    .row()
    .text(
      `${formatToggleMark(settings.notify_price)} Price changes`,
      buildSettingsCallbackData(toggle, 'price'),
    )
    .row();

  for (const hours of REMINDER_OPTIONS) {
    const isReminderEnabled = settings.deadline_reminder_hours.includes(hours);
    keyboard.text(
      `${formatToggleMark(isReminderEnabled)} ${hours}h before deadline`,
      buildSettingsCallbackData(reminder, hours),
    );
  }
  keyboard.row();

  Object.entries(QUIET_PRESETS).forEach(([presetKey, preset], index) => {
    const isActivePreset = preset.from === settings.quiet_from && preset.to === settings.quiet_to;
    keyboard.text(
      `${isActivePreset ? '🔘' : '⚪'} ${preset.label}`,
      buildSettingsCallbackData(quietHours, presetKey),
    );
    const isLastButtonInRow = (index + 1) % QUIET_PRESET_BUTTONS_PER_ROW === 0;
    if (isLastButtonInRow) {
      keyboard.row();
    }
  });

  return keyboard;
}

export function renderSettings(settings: SettingsView): SettingsMessage {
  return {
    text: buildSettingsText(settings),
    keyboard: buildSettingsKeyboard(settings),
  };
}
