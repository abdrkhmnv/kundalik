<div align="center">

# 📚 Kundalik

**Ustoz va o‘quvchi uchun elektron kundalik — to‘liq Telegram ichida**

Ustoz o‘quvchilarini ulanish kodi bilan biriktiradi, 0–5 ball bilan baholaydi va har bir bahoni imzosi bilan tasdiqlaydi.
O‘quvchi baholari va statistikasini Telegram’dan chiqmay kuzatadi.

![Telegram Mini App](https://img.shields.io/badge/Telegram-Mini%20App-26A5E4?logo=telegram&logoColor=white)
![Telegram Serverless](https://img.shields.io/badge/backend-Telegram%20Serverless-26A5E4)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black)
![SQLite](https://img.shields.io/badge/DB-SQLite-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/testlar-29%20ta-brightgreen)
![Til](https://img.shields.io/badge/interfeys-o‘zbekcha-blue)

</div>

---

## ✨ Asosiy jihatlar

- 🔗 **Ulanish kodi** — ustoz 6 xonali kod beradi, o‘quvchi so‘rov yuboradi, ustoz tasdiqlaydi
- 📝 **Baholash** — 0–5 ball, izoh, sana avtomatik; har bir baho ustoz imzosi bilan
- ✍️ **Raqamli imzo** — barmoq yoki stilus bilan chiziladi, server tomonda SVG’ga aylantiriladi
- 📊 **Statistika** — o‘rtacha, eng yuqori/past, fanlar bo‘yicha va taqsimot
- 🔔 **Bildirishnomalar** — yangi so‘rov, so‘rov javobi va yangi baho haqida bot xabari
- 👥 **Ko‘p-ko‘pga** — bir o‘quvchi bir nechta ustozga, bir ustoz ko‘p o‘quvchiga ulanadi
- 🌗 **Telegram mavzusi** — light/dark va ranglarga avtomatik moslashadi, 320 px ekrandan boshlab
- 🛡 **Xavfsizlik** — initData tekshiruvi, rollar, brute-force cheklovi, SQL injection va XSS himoyasi

## 🧱 Arxitektura

```
 Telegram ──► Mini App (frontend/)  ──Serverless.call──►  endpoints/*.js ──► lib/*.js ──► SQLite
    │                                                          ▲
    └──────── bot update ──► handlers/message.js ──────────────┘
                             handlers/callback_query.js
```

Server, VPS yoki Express yo‘q — backend, database va Mini App hostingi **Telegram Serverless** (tgcloud) infratuzilmasida ishlaydi. Frontend build talab qilmaydigan oddiy HTML/CSS/JS.

| Qatlam | Texnologiya |
|---|---|
| Frontend | HTML, CSS, vanilla JS (Telegram WebApp API) |
| Backend | Telegram Serverless endpoint va handlerlari |
| Database | tgcloud SQLite (query builder + `sql` tegi) |
| Testlar | `node:test`, `node:sqlite` asosidagi SDK taqlidi, Playwright |
| CI/CD | GitHub Actions → `tgcloud push` |

---

## 📋 Imkoniyatlar (to‘liq ro‘yxat)

| | Ustoz | O‘quvchi |
|---|---|---|
| Ro‘yxatdan o‘tish (ism, familiya, rol) | ✅ | ✅ |
| Profilni tahrirlash | ✅ | ✅ |
| 6 xonali ulanish kodi (24 soat), nusxalash, Telegram orqali ulashish | ✅ | — |
| Kod orqali so‘rov yuborish, holatini kuzatish, bekor qilish | — | ✅ |
| So‘rovni tasdiqlash / rad etish (Mini App’da yoki bot xabaridagi tugmalar bilan) | ✅ | — |
| O‘quvchini bog‘lanishdan chiqarish | ✅ | — |
| O‘z fanlarini qo‘shish, tahrirlash, o‘chirish | ✅ | ✅ |
| Baho qo‘yish / tahrirlash / o‘chirish (0–5, izoh bilan; sana va vaqt avtomatik yoziladi va o‘zgartirilmaydi) | ✅ | — |
| Baholarni ko‘rish, fan va ustoz bo‘yicha filtrlash | ✅ (ulangan o‘quvchining barcha ustozlardan olgan baholari; tahrirlash — faqat o‘zi qo‘yganlarini) | ✅ (o‘ziga qo‘yilganlar) |
| Ulangan o‘quvchining o‘z fanlar ro‘yxatini ko‘rish | ✅ | — |
| Statistika: jami, o‘rtacha, eng yuqori/past, fanlar bo‘yicha, taqsimot, oxirgi baholar | ✅ | ✅ |
| Imzo chizish (barmoq/stilus), har bir bahoni imzo bilan tasdiqlash | ✅ | — |
| Baho tafsilotida ustoz imzosini ko‘rish | ✅ | ✅ |
| Bot bildirishnomalari | yangi so‘rov | so‘rov javobi, yangi baho |

Bir o‘quvchi bir nechta ustozga, bir ustoz ko‘p o‘quvchiga ulanishi mumkin. Bir nechta ustozi bo‘lgan o‘quvchida baholar har bir ustoz bo‘yicha alohida guruhlarda ko‘rsatiladi.

Interfeys 100% o‘zbek tilida, mobil ekranga moslashgan, Telegram light/dark mavzusi va ranglariga avtomatik moslashadi.

---

## 📁 Loyiha tuzilmasi

```
kundalik/
├─ tgcloud/                    # Telegram Serverless'ga deploy qilinadigan backend
│  ├─ schema.js                # Database jadvallari (users, subjects, connections, ...)
│  ├─ handlers/
│  │  ├─ message.js            # /start, /help, deep link (start=join_123456)
│  │  └─ callback_query.js     # Bildirishnomadagi "Tasdiqlash / Rad etish" tugmalari
│  ├─ endpoints/               # Mini App chaqiradigan funksiyalar (Telegram.WebApp.Serverless.call)
│  │  ├─ session.js  register.js  updateProfile.js  dashboard.js
│  │  ├─ listSubjects.js  createSubject.js  updateSubject.js  deleteSubject.js
│  │  ├─ getInviteCode.js  createInviteCode.js  revokeInviteCode.js
│  │  ├─ sendJoinRequest.js  cancelJoinRequest.js  listJoinRequests.js  respondJoinRequest.js
│  │  ├─ listConnections.js  removeStudent.js  studentDetail.js
│  │  ├─ createGrade.js  updateGrade.js  deleteGrade.js  listGrades.js  getGrade.js
│  │  └─ getSignature.js  saveSignature.js
│  └─ lib/                     # Biznes-logika
│     ├─ auth.js  users.js  subjects.js  connections.js  grades.js  statistics.js  signatures.js
│     ├─ database.js  validation.js  ratelimit.js  notify.js  errors.js  config.js
├─ frontend/                   # Mini App (HTML/CSS/JS, build talab qilinmaydi)
│  ├─ index.html
│  ├─ css/style.css
│  └─ js/app.js  api.js  ui.js
├─ test/                       # Lokal testlar (deploy qilinmaydi)
│  ├─ app.test.js              # 29 ta backend testi
│  ├─ ui-flow.mjs              # Brauzerdagi to'liq oqim (Playwright)
│  ├─ dev-server.mjs           # Lokal dev-server
│  └─ sdk-mock/                # `sdk` va `sdk/db` ning node:sqlite asosidagi taqlidi
├─ tgcloud.jsonc               # Mini App static hosting sozlamasi
├─ package.json
├─ AGENTS.md
└─ README.md
```

Faqat `tgcloud/` ichidagi `.js` fayllar backend sifatida deploy qilinadi; `frontend/` esa `tgcloud.jsonc` dagi `static.source` orqali Mini App sifatida joylanadi.

---

## 🚀 O‘rnatish va deploy

Talablar: Node.js 22.5+ (Termux’da ham ishlaydi), Telegram bot va unga ulangan Telegram Serverless loyihasi.

```bash
git clone https://github.com/abdrkhmnv/kundalik.git
cd kundalik
npm install                    # @tgcloud/cli o'rnatiladi

npx tgcloud login              # @BotFather bergan Serverless token (app<id>:<secret>)
npx tgcloud push               # backend + frontend deploy; Mini App manzili chiqariladi
npx tgcloud migrate --dry-run  # sxema o'zgarishlarini ko'rish
npx tgcloud migrate --yes      # jadvallarni yaratish
npx tgcloud webhook sync       # (kerak bo'lsa) webhookni sinxronlash
```

### Mini App manzilini ulash

`push` dan keyin `https://app<app_id>.tgcloud.ai/` ko‘rinishidagi manzil chiqadi. Uni quyidagi ikki usuldan biri bilan ulang:

1. **@BotFather** → botingiz → *Bot Settings → Menu Button* → shu manzilni kiriting. Bot `/start` tugmasi uchun manzilni avtomatik shu yerdan oladi.
2. Yoki `tgcloud/lib/config.js` faylida `MINI_APP_URL` ga manzilni yozing va qayta `npx tgcloud push` qiling.

Shundan so‘ng botga `/start` yuboring — **📖 Kundalikni ochish** tugmasi Mini App’ni ochadi.

> Eslatma: deploy hech qachon database’ni o‘zgartirmaydi. `schema.js` o‘zgarsa, `npx tgcloud migrate` alohida bajariladi.

### GitHub orqali avtomatik deploy

`.github/workflows/deploy.yml` har safar `main` ga kod yuborilganda testlarni ishlatadi, so‘ng `tgcloud push` qiladi. Bir marta sozlash kerak:

1. @BotFather → botingiz → **Serverless → CLI Access** → tokenni nusxalang (`app<id>:<secret>`).
2. GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - Name: `TGCLOUD_TOKEN`
   - Secret: tokenning o‘zi
3. **Actions → Deploy → Run workflow** — birinchi deployni qo‘lda ishga tushiring. `schema.js` o‘zgargan bo‘lsa, **migrate** belgisini qo‘ying.

Token qo‘shilmagan bo‘lsa, workflow faqat testlarni ishlatadi va deployni o‘tkazib yuboradi.

> GitHub deploy qilgandan keyin Termux’dan `push` qilsangiz “rejected” chiqishi mumkin — avval `git pull` va `npx tgcloud fetch` qiling.

---

## 🧪 Lokal ishlab chiqish va testlar

```bash
npm test     # 29 ta backend testi (tgcloud SDK taqlidi + SQLite xotirada)
npm run dev  # http://localhost:5173/?user=1001 — Mini App'ni brauzerda sinash
```

Dev-serverda har xil foydalanuvchini sinash uchun URL’ni o‘zgartiring: `?user=2001&name=Aziza`, `?user=3001&name=Jasur`, qorong‘i mavzu uchun `&theme=dark`, ulanish kodi deep link’i uchun `&join=123456`.

Brauzerdagi to‘liq oqim testi (dev-server ishlab turganda, Playwright o‘rnatilgan bo‘lsa):

```bash
node test/ui-flow.mjs http://localhost:5173 ./test/.shots
```

Testlar spetsifikatsiyadagi barcha holatlarni qamrab oladi: ustoz/o‘quvchi ro‘yxatdan o‘tishi, takroriy profil bloklanishi, kod yaratish, so‘rov va tasdiqlash, ikki tomonning fan qo‘shishi, baho qo‘yish va o‘quvchi uni o‘zgartira olmasligi, statistika hisob-kitobi, bog‘lanmagan foydalanuvchilar ma’lumotlari himoyasi, ko‘p ustoz/o‘quvchi holati, 320 px ekran, brute-force, SQL injection va bot handlerlari.

> `test/sdk-mock` — tgcloud SDK’ning faqat loyihada ishlatilgan qismining lokal taqlidi. U haqiqiy platformani to‘liq takrorlamaydi; birinchi deploydan keyin asosiy oqimni Telegram ichida bir marta qo‘lda tekshirib chiqing.

---

## 🔐 Xavfsizlik

<details>
<summary>Batafsil ko‘rish</summary>


- **initData tekshiruvi.** Telegram Serverless har bir endpoint chaqiruvidagi `initData` imzosini kod ishga tushishidan oldin tekshiradi (yaroqsiz bo‘lsa 401). Backend foydalanuvchini faqat `ctx.initData.user.id` orqali aniqlaydi; frontend yuborgan har qanday ID e’tiborga olinmaydi. Bot token kodda ham, frontendda ham yo‘q.
- **Rollar.** Har bir endpoint `requireTeacher` / `requireStudent` / `requireUser` bilan himoyalangan.
- **Ma’lumotga kirish.** Ustoz faqat o‘ziga bog‘langan o‘quvchilarning ma’lumotini ko‘radi: ularning barcha ustozlardan olgan baholari, statistikasi va o‘z fanlari. Baho tahrirlash/o‘chirish — faqat bahoni qo‘ygan ustozda. Bog‘lanmagan yoki bog‘lanishdan chiqarilgan o‘quvchining ma’lumoti ko‘rinmaydi. O‘quvchi faqat o‘ziga qo‘yilgan baholarni ko‘radi.
- **Baho qoidalari.** Faqat 0–5 butun son (serverda tekshiriladi), faqat bog‘langan o‘quvchiga, faqat ustozning o‘z fani bo‘yicha.
- **Ulanish kodlari.** Kriptografik tasodifiy 6 xonali kod, 24 soat amal qiladi, yangi kod eskisini bekor qiladi. O‘quvchi 15 daqiqada ko‘pi bilan 5 marta noto‘g‘ri kod kirita oladi. Kod faqat so‘rov yuboradi — bog‘lanish ustoz tasdiqlagandan keyingina faollashadi. Takroriy so‘rovlar bloklanadi.
- **SQL injection.** Barcha so‘rovlar query builder yoki `sql` tegidagi bog‘langan parametrlar orqali bajariladi.
- **XSS.** Frontend barcha foydalanuvchi matnini avtomatik escape qiladigan shablon (`html```) orqali chiqaradi; bot xabarlarida HTML escape qilinadi.
- **Imzo.** Mijoz faqat nuqtalar koordinatalarini yuboradi (0–1000 × 0–400 butun sonlar, chiziq va nuqtalar soni cheklangan). SVG path’ni server quradi, shuning uchun saqlangan imzoda faqat `M`/`L` buyruqlari va raqamlar bo‘ladi. Har bir baho qo‘yilgan paytdagi imzoni saqlaydi; imzo qayta chizilsa, eski baholar o‘zgarmaydi. Imzo saqlash soatiga 20 marta bilan cheklangan.
- **Loglar.** Loglarga faqat xato kodi yoziladi — shaxsiy ma’lumot va tokenlar yozilmaydi.

</details>

---

## 🗄 Database

<details>
<summary>Jadvallar va yaxlitlik qoidalari</summary>


Telegram Serverless SQLite’ida **foreign key qo‘llab-quvvatlanmaydi** (`.references()` deploy’ni to‘xtatadi). Shu sababli yaxlitlik kodda ta’minlanadi:

| Jadval | Asosiy ustunlar | Yaxlitlik |
|---|---|---|
| `users` | telegram_id (UNIQUE), first_name, last_name, role | bitta Telegram akkaunt = bitta profil |
| `subjects` | owner_id, name, owner_key (UNIQUE) | bitta egada takroriy nom yo‘q; o‘chirilganda shu fan baholari ham o‘chadi |
| `connections` | teacher_id, student_id, pair_key (UNIQUE), status | juftlik bir marta; `active` / `removed` |
| `connection_codes` | teacher_id, code, expires_at, is_active | bitta ustozda bitta faol kod |
| `connection_requests` | teacher_id, student_id, code_id, status | `pending` / `approved` / `rejected` / `cancelled` |
| `grades` | teacher_id, student_id, subject_id, grade, comment, graded_at, signature_id | ulanish, fan egaligi va ustoz imzosi yozishdan oldin tekshiriladi |
| `signatures` | user_id, path | ustoz imzolari tarixi; joriy imzo — eng oxirgisi |
| `rate_limits` | key, window_start, count | brute-force hisoblagichi |

Har bir tez-tez so‘raladigan ustun uchun index bor (`teacher_id`, `student_id`, `subject_id`, `owner_id`, `code`, `created_at`).

O‘rtacha baho = baholar yig‘indisi / baholar soni (2 xonagacha yaxlitlanadi). Baho bo‘lmasa, “Hozircha baholar yo‘q” ko‘rsatiladi.

</details>

---

<div align="center">

Muallif: <a href="https://github.com/abdrkhmnv">@abdrkhmnv</a>

</div>
