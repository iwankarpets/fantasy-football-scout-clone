import { Context, GrammyError, InlineKeyboard } from 'grammy';

/**
 * Правит текущее сообщение. Telegram отвечает 400, если текст и кнопки не изменились
 * (например, двойное нажатие): это не ошибка, её просто пропускаем.
 */
export async function editMessageSafe(
  ctx: Context,
  text: string,
  keyboard?: InlineKeyboard,
): Promise<void> {
  try {
    await ctx.editMessageText(text, { reply_markup: keyboard });
  } catch (e) {
    if (e instanceof GrammyError && e.description.includes('message is not modified')) {
      return;
    }
    throw e;
  }
}
