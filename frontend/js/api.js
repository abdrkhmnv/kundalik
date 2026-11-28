// Backend bilan aloqa: Telegram.WebApp.Serverless.call orqali tgcloud endpointlari.
// Har bir chaqiruv bilan Telegram initData avtomatik yuboriladi va platforma uni
// endpoint ishga tushishidan oldin tekshiradi. Biz hech qachon Telegram ID yubormaymiz.

const PLATFORM_ERRORS = {
  UNAUTHORIZED: 'Sessiya tasdiqlanmadi. Mini App’ni bot orqali qayta oching.',
};

export class ApiError extends Error {
  constructor(message, { code = null, type = null, status = 0 } = {}) {
    super(message);
    this.code = code; this.type = type; this.status = status;
  }
}

function normalize(err) {
  if (err?.type === 'ENDPOINT_ERROR') {
    return new ApiError(err.message || 'Xatolik yuz berdi', { code: err.parameters?.code ?? null, type: err.type, status: err.status });
  }
  if (err?.type && PLATFORM_ERRORS[err.type]) return new ApiError(PLATFORM_ERRORS[err.type], { type: err.type, status: err.status });
  if (err?.status === 0) return new ApiError('Internet aloqasini tekshiring va qayta urinib ko‘ring', { type: 'NETWORK', status: 0 });
  return new ApiError('Serverda xatolik yuz berdi. Birozdan so‘ng urinib ko‘ring.', { type: err?.type ?? 'INTERNAL', status: err?.status ?? 500 });
}

export function isAvailable() {
  return Boolean(window.Telegram?.WebApp?.Serverless?.call && window.Telegram.WebApp.initData);
}

/** Endpointni chaqiradi va Promise qaytaradi. */
export function call(name, input = {}) {
  return new Promise((resolve, reject) => {
    const serverless = window.Telegram?.WebApp?.Serverless;
    if (!serverless?.call) {
      reject(new ApiError('Kundalik faqat Telegram ichida ishlaydi. Botdagi “📖 Kundalikni ochish” tugmasini bosing.', { type: 'NO_TELEGRAM' }));
      return;
    }
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      reject(new ApiError('So‘rov juda uzoq davom etdi. Qayta urinib ko‘ring.', { type: 'TIMEOUT' }));
    }, 20000);
    try {
      serverless.call(name, input, (error, result) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (error) reject(normalize(error));
        else resolve(result);
      });
    } catch (e) {
      clearTimeout(timer);
      reject(normalize(e));
    }
  });
}

// Qulay nomlangan metodlar
export const api = {
  session: () => call('session'),
  register: (d) => call('register', d),
  updateProfile: (d) => call('updateProfile', d),
  dashboard: () => call('dashboard'),

  listSubjects: () => call('listSubjects'),
  createSubject: (name) => call('createSubject', { name }),
  updateSubject: (id, name) => call('updateSubject', { id, name }),
  deleteSubject: (id) => call('deleteSubject', { id }),

  getInviteCode: () => call('getInviteCode'),
  createInviteCode: () => call('createInviteCode'),
  revokeInviteCode: () => call('revokeInviteCode'),

  sendJoinRequest: (code) => call('sendJoinRequest', { code }),
  cancelJoinRequest: (id) => call('cancelJoinRequest', { id }),
  listJoinRequests: () => call('listJoinRequests'),
  respondJoinRequest: (id, action) => call('respondJoinRequest', { id, action }),

  listConnections: () => call('listConnections'),
  removeStudent: (studentId) => call('removeStudent', { student_id: studentId }),
  studentDetail: (studentId) => call('studentDetail', { student_id: studentId }),

  createGrade: (d) => call('createGrade', d),
  updateGrade: (d) => call('updateGrade', d),
  deleteGrade: (id) => call('deleteGrade', { id }),
  listGrades: (filters = {}) => call('listGrades', filters),
  getGrade: (id) => call('getGrade', { id }),

  getSignature: () => call('getSignature'),
  saveSignature: (strokes) => call('saveSignature', { strokes }),
};
