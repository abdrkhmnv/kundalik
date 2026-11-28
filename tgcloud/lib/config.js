// Loyiha sozlamalari. Maxfiy ma'lumot (bot token va h.k.) bu yerda SAQLANMAYDI —
// tgcloud runtime Bot API'ga tokenni o'zi ulaydi.

// Mini App manzili: `npx tgcloud push` chiqargan https://app<app_id>.tgcloud.ai/ manzilini yozing.
// Agar bo'sh qoldirilsa, bot @BotFather'da sozlangan menyu tugmasi (web_app) manzilidan foydalanadi.
export const MINI_APP_URL = '';

// Ulanish kodlari
export const CODE_LENGTH = 6;
export const CODE_TTL_SECONDS = 24 * 60 * 60; // 24 soat

// Brute-force himoyasi: o'quvchi 15 daqiqada ko'pi bilan 5 marta noto'g'ri kod kiritishi mumkin
export const JOIN_MAX_FAILS = 5;
export const JOIN_WINDOW_SECONDS = 15 * 60;

// Kod yaratish chastotasi: 10 daqiqada ko'pi bilan 10 ta yangi kod
export const CODE_GEN_MAX = 10;
export const CODE_GEN_WINDOW_SECONDS = 10 * 60;

// Cheklovlar
export const NAME_MAX = 40;
export const SUBJECT_NAME_MAX = 60;
export const COMMENT_MAX = 500;
export const MAX_SUBJECTS_PER_USER = 100;
export const MIN_GRADE = 0;
export const MAX_GRADE = 5;
export const PAGE_SIZE_MAX = 100;

// Bot xabarlarida sana/vaqtni ko'rsatish uchun vaqt mintaqasi (O'zbekiston: UTC+5)
export const TIMEZONE_OFFSET_MINUTES = 5 * 60;
// Baho sanasi: kelajakka ko'pi bilan 1 kun, o'tmishga 2000-yilgacha
export const GRADE_DATE_MAX_FUTURE_SECONDS = 24 * 60 * 60;
export const GRADE_DATE_MIN = 946684800; // 2000-01-01
