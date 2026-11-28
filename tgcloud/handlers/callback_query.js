// Bildirishnomadagi "Tasdiqlash / Rad etish" tugmalari.
// callback_data: "rq:a:<request_id>" yoki "rq:r:<request_id>"
import { api } from 'sdk';
import { findUserByTelegramId } from '../lib/users.js';
import { respondJoinRequest } from '../lib/connections.js';
import { isEndpointError } from '../lib/errors.js';
import { escapeHtml } from '../lib/notify.js';

async function answer(id, text, alert = false) {
  try { await api.answerCallbackQuery({ callback_query_id: id, text, show_alert: alert }); } catch { /* ignore */ }
}

export default async function (query) {
  const data = String(query?.data ?? '');
  const m = /^rq:([ar]):(\d+)$/.exec(data);
  if (!m) return answer(query.id, 'Noma’lum amal');

  // Telegram ID Bot API update'idan olinadi (Telegram tomonidan yuborilgan, soxtalashtirib bo'lmaydi).
  const teacher = await findUserByTelegramId(query.from?.id);
  if (!teacher || teacher.role !== 'teacher') return answer(query.id, 'Bu amal faqat ustozlar uchun', true);

  try {
    const res = await respondJoinRequest(teacher, { id: Number(m[2]), action: m[1] === 'a' ? 'approve' : 'reject' });
    const approved = res.status === 'approved';
    await answer(query.id, approved ? 'So‘rov tasdiqlandi ✅' : 'So‘rov rad etildi');
    if (query.message) {
      try {
        await api.editMessageText({
          chat_id: query.message.chat.id,
          message_id: query.message.message_id,
          parse_mode: 'HTML',
          text: approved
            ? `✅ <b>${escapeHtml(res.student.full_name)}</b> o‘quvchilaringiz ro‘yxatiga qo‘shildi.`
            : `❌ <b>${escapeHtml(res.student.full_name)}</b> so‘rovi rad etildi.`,
        });
      } catch { /* xabar o'zgartirilmasa ham amal bajarilgan */ }
    }
  } catch (err) {
    if (isEndpointError(err)) return answer(query.id, err.message, true);
    console.log('callback_query failed', err?.code ?? 'error');
    return answer(query.id, 'Xatolik yuz berdi. Keyinroq urinib ko‘ring.', true);
  }
}
