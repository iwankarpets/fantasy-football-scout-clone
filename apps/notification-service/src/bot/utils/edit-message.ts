import { Context, GrammyError, InlineKeyboard } from 'grammy';

const MESSAGE_NOT_MODIFIED_DESCRIPTION = 'message is not modified';

function isMessageNotModifiedError(error: unknown): boolean {
  return (
    error instanceof GrammyError && error.description.includes(MESSAGE_NOT_MODIFIED_DESCRIPTION)
  );
}

export async function editMessageSafe(
  ctx: Context,
  text: string,
  keyboard?: InlineKeyboard,
): Promise<void> {
  try {
    await ctx.editMessageText(text, { reply_markup: keyboard });
  } catch (error) {
    if (isMessageNotModifiedError(error)) {
      return;
    }
    throw error;
  }
}
