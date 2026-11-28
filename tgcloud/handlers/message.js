// /start, /help va boshqa xabarlar. Faqat shaxsiy chatlarda javob beradi.
import { api } from 'sdk';
import { openAppButton, miniAppUrl } from '../lib/notify.js';

const WELCOME =
  '📚 Kundalik platformasiga xush kelibsiz!\n\n' +
  'O‘z baholaringizni kuzatib boring yoki o‘quvchilaringizni baholang.';

const HELP =
  'ℹ️ <b>Kundalik — qisqa yo‘riqnoma</b>\n\n' +
  '👨‍🏫 <b>Ustoz:</b> “Ulanish” bo‘limida 6 xonali kod yarating va uni o‘quvchiga yuboring. ' +
  'So‘rov kelganda tasdiqlang, so‘ng “Baholash” bo‘limida baho qo‘ying.\n\n' +
  '🎓 <b>O‘quvchi:</b> “Ustozlarim” bo‘limida ustoz bergan kodni kiriting. ' +
  'Ustoz tasdiqlagach, baholaringiz shu yerda ko‘rinadi.\n\n' +
  'Buyruqlar:\n/start — Kundalikni ochish\n/help — Yordam';

function parseCommand(text) {
  const m = /^\/([a-zA-Z_]+)(?:@\w+)?(?:\s+(.+))?$/s.exec(text.trim());
  return m ? { name: m[1].toLowerCase(), arg: (m[2] ?? '').trim() } : null;
}

async function reply(chatId, text, button) {
  const extra = button ? { reply_markup: { inline_keyboard: [[button]] } } : {};
  await api.sendMessage({ chat_id: chatId, text, parse_mode: 'HTML', ...extra });
}

export default async function (message) {
  const chat = message?.chat;
  if (!chat || chat.type !== 'private') return;
  const chatId = chat.id;
  const cmd = parseCommand(message.text ?? '');

  if (!cmd || cmd.name === 'start') {
    // Deep link: t.me/<bot>?start=join_123456 — kod Mini App formasiga avtomatik qo'yiladi.
    const join = cmd?.arg && /^join_(\d{6})$/.exec(cmd.arg);
    const query = join ? `join=${join[1]}` : '';
    const button = await openAppButton(chatId, '📖 Kundalikni ochish', query);
    let text = WELCOME;
    if (join) text += `\n\n🔑 Ulanish kodi: <code>${join[1]}</code>\nMini App’da “Ustozlarim” bo‘limida kod avtomatik qo‘yiladi.`;
    if (!button) {
      text += '\n\n👇 Kundalikni ochish uchun pastdagi menyu tugmasini bosing.';
      console.log('mini app url not configured');
    }
    await reply(chatId, text, button);
    return;
  }

  if (cmd.name === 'help') {
    await reply(chatId, HELP, await openAppButton(chatId));
    return;
  }

  const url = await miniAppUrl(chatId);
  await reply(chatId, 'Barcha amallar Kundalik Mini App’ida bajariladi 👇',
    url ? { text: '📖 Kundalikni ochish', web_app: { url } } : null);
}
