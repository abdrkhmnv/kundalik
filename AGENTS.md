# AGENTS.md — Kundalik loyihasida ishlovchi AI agentlar uchun

## Platforma
- Backend — **Telegram Serverless (tgcloud)**. Rasmiy hujjat: https://core.telegram.org/bots/serverless
- Faqat `tgcloud/` ichidagi `.js` fayllar deploy qilinadi. Tuzilma qat'iy:
  - `tgcloud/schema.js` — barcha jadvallar (bitta fayl)
  - `tgcloud/handlers/<update_type>.js` — tekis (subpapka yo'q); default export `(payload, ctx)`
  - `tgcloud/endpoints/<name>.js` — tekis; fayl nomi = endpoint nomi; default export `(input, ctx)`
  - `tgcloud/lib/` — umumiy modullar
- Importlar: faqat `sdk`, `sdk/db`, `sdk/api`, `sdk/fetch` va `.js` bilan tugaydigan nisbiy yo'llar. **npm paketlari ishlamaydi.**
- Operatorlar (`eq`, `and`, `desc`, `sql`, ...) `sdk/db` dan import qilinadi; `db`, `api`, `EndpointError` — `sdk` dan.
- **Foreign key yo'q** (`.references()` deploy'ni buzadi). Yaxlitlikni `tgcloud/lib/*` da tekshiring.
- Tranzaksiyalar hujjatlashtirilmagan — ularga tayanmang. Unique cheklovlar (`telegram_id`, `pair_key`, `owner_key`) parallel holatlardan himoya qiladi.
- Deploy: `npx tgcloud push`; sxema: `npx tgcloud migrate`. Deploy DB'ni o'zgartirmaydi.

## Qoidalar
1. Foydalanuvchini **faqat** `ctx.initData.user.id` (endpoint) yoki `update.from.id` (handler) orqali aniqlang. `input` ichidagi ID'larga ishonmang.
2. Har bir endpoint `requireUser` / `requireTeacher` / `requireStudent` (`lib/auth.js`) bilan boshlanadi.
3. Foydalanuvchiga ko'rinadigan xatolar — `fail(message, code)` (`lib/errors.js`), matn o'zbek tilida.
4. Barcha kirishlar `lib/validation.js` orqali tekshiriladi. Baho — faqat 0..5 butun son.
5. Raw SQL faqat `sql` tegi bilan (`${qiymat}` → bog'langan parametr). Satr birlashtirish bilan SQL yozmang.
6. Loglarga shaxsiy ma'lumot, matn yoki token yozmang — faqat xato kodi.
7. Frontend'da HTML faqat `html``...`` shabloni orqali (avto-escape). `innerHTML` ga xom foydalanuvchi matnini qo'ymang.
8. UI matnlari — o'zbek lotin yozuvida, `o‘`/`g‘` uchun `‘` (U+2018), tutuq belgisi uchun `’` (U+2019).
9. Vaqt — unix sekund (`now()` dan `lib/database.js`).

## Yangi endpoint qo'shish
1. Logikani `tgcloud/lib/<modul>.js` ga yozing.
2. `tgcloud/endpoints/<nom>.js` — yupqa qatlam: auth → `asInput(input)` → lib funksiyasi.
3. `frontend/js/api.js` ga metod qo'shing.
4. `test/app.test.js` ga test yozing va `npm test` ni ishga tushiring.

## Tekshirish
- `npm test` — backend testlari (`test/sdk-mock` — node:sqlite asosidagi SDK taqlidi).
- `npm run dev` — `http://localhost:5173/?user=1001` da Mini App (Telegram shim bilan).
- `node test/ui-flow.mjs` — brauzerdagi to'liq oqim (Playwright).
- Sxemaga yangi SDK imkoniyatini qo'shsangiz, `test/sdk-mock/` ni ham yangilang — lekin taqlid haqiqiy platformaning o'rnini bosmaydi; hujjatda bo'lmagan API'ni taxmin qilmang.
