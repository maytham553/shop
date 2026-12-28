# هيكل الكود

الحالة: متفق عليه (2026-12-28).

## الهيكل

مستودع واحد (pnpm workspaces):

```text
apps/
  api/            Hono: كل منطق المحل، والوحيد الذي يصل إلى قاعدة البيانات
    src/
      modules/
        catalog/    المنتجات وخياراتها والبحث
        inventory/  قيود المخزون والتكلفة
        orders/     الطلبات وحالاتها ورابط السلة
        users/      المستخدمون والأدوار والباند والجلسات
        reports/    التقارير
        settings/   إعدادات المحل
      auth/         الدخول عبر Google والـ cookie وفحص كل طلب
      db/           الاتصال والـ migrations
  web/            React مع Vite: يقدّمه api نفسه، بلا سيرفر ثانٍ
    src/store/      شاشات الزبون، تُرسم على السيرفر، بحزمة مستقلة وصغيرة
    src/admin/      شاشات الإدارة، ملفات ثابتة
  mobile/         لاحقاً
packages/
  contracts/      مخططات Zod للطلبات والردود، والـ enums، وأكواد الأخطاء
  locales/        ar.json وen.json
```

داخل كل وحدة:

```text
orders/
  index.ts        الباب الوحيد للوحدة
  routes.ts       فحص المدخلات واستدعاء المنطق
  orders.ts       المنطق
  schema.ts       جداول الوحدة
```

الاختبارات في `apps/api/test/`، وكل ملف اسمه على اسم الوحدة.

## القواعد ومصادرها

قُرئت المصادر في 2026-12-28. قاعدة بلا مصدر مكانها في «قرارات خاصة بنا».

### الحدود

1. **تطبيق باكند واحد مقسّم إلى وحدات، لا microservices.** [Fowler: MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html)، [Shopify](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
2. **التقسيم حسب المجال (طلبات، مخزون)، والطبقات داخل كل وحدة.** [Fowler: PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html)
3. **لكل وحدة باب عام واحد (`index.ts`)، وبلا استيراد دائري.** [Shopify](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
4. **كل وحدة تصل إلى جداولها فقط، وغيرها يمر عبر بابها.** الاستثناء الوحيد: `schema.ts` يستورد `schema.ts` من وحدة أخرى لتعريف foreign key، لا للاستعلام. [Jovanović: Data Isolation](https://milanjovanovic.tech/blog/modular-monolith-data-isolation)، [Shopify](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
5. **الحدود يفحصها برنامج في CI.** [dependency-cruiser](https://github.com/sverweij/dependency-cruiser)
6. **ملف routes لكل مورد يُركّب بـ `app.route()`، والمدخلات تُفحص عند الـ handler.** [Hono: Best Practices](https://hono.dev/docs/guides/best-practices)
7. **أنواع الـ API تصل إلى الواجهات من الكود نفسه، مع `strict` في الطرفين.** [Hono: RPC](https://hono.dev/docs/guides/rpc)

### البيانات

8. **المال عدد صحيح بأصغر وحدة للعملة.** ١٩٫٩٩ دولار يُخزّن ١٩٩٩. عدد الخانات يأتي من رمز العملة عبر `Intl.NumberFormat`: الدولار ٢، والدينار العراقي ٠، والكويتي ٣. التحويل في مكانين فقط: خانة الإدخال والعرض. عملة المحل تُقفل بعد أول منتج. [Stripe: Currencies](https://docs.stripe.com/currencies)
9. **الوقت `timestamptz`، يُخزّن UTC ويُعرض بمنطقة المحل.** [PostgreSQL: Date/Time](https://www.postgresql.org/docs/current/datatype-datetime.html)
10. **قيود المخزون لا تُعدّل، والتصحيح بقيد عكسي.** [ERPNext: Immutable Ledger](https://docs.frappe.io/erpnext/immutable-ledger-in-erpnext)
11. **تأكيد الطلب transaction واحدة تقفل الخيارات بـ `FOR UPDATE`، وبترتيب ثابت منعاً للـ deadlock.** [PostgreSQL: Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
12. **تكرار العملية لا يكرر الطلب: رمز السلة مفتاح unique.** [Stripe: Idempotent requests](https://docs.stripe.com/api/idempotent_requests)، [PostgreSQL: Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
13. **البحث المتسامح مع الأخطاء بـ `pg_trgm`.** [PostgreSQL: pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html)

### الأمان

14. **كل مسار مغلق افتراضياً، والصلاحية تُفحص على السيرفر مع كل طلب.** [OWASP: Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) من بلا جلسة يحصل على 401، ومن دوره لا يكفي يحصل على 404 كأن المسار غير موجود (قرارنا).
15. **نعرّف المقبول ونرفض ما عداه، على السيرفر دائماً.** [OWASP: Input Validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
16. **كل الاستعلامات parameterized.** [OWASP: SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)
17. **الدخول عبر Google بمكتبة جاهزة، والتحقق من التوقيع و`aud` و`iss` و`exp`. البريد للإضافة المسبقة، والمعرّف الدائم هو `sub`.** [Google: Verify ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
18. **الجلسة رمز عشوائي بلا معنى، وبياناتها في قاعدة البيانات، في cookie بخصائص `HttpOnly` و`Secure`. لا توكن في `localStorage`.** [OWASP: Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
19. **`SameSite=Lax` مع فحص CSRF.** المصدر نفسه يفضّل `Strict`، لكنه يمنع إرسال الجلسة عند فتح رابط الطلب من الواتساب، فيظهر الموظف كأنه خارج.
20. **الإعدادات والأسرار في متغيرات البيئة، لا في الكود.** [12factor: Config](https://12factor.net/config)

### الواجهات

21. **الخطأ يعود بكود ثابت تقرؤه الواجهة وتترجمه.** الشكل من [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html). الترجمة في الواجهة قرارنا.
22. **`dir` على عنصر html، وCSS بـ start/end.** [W3C: Structural markup and RTL](https://www.w3.org/International/questions/qa-html-dir)
23. **صفحتا المنتجات والمنتج تصلان HTML كاملاً من السيرفر، مع رابط canonical.** [Google: JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
24. **بيانات منظمة لكل منتج بالسعر والتوفر.** [Google: Product structured data](https://developers.google.com/search/docs/appearance/structured-data/product)

### البساطة والاختبار

25. **لا نبني شيئاً لاحتياج متوقع. نبنيه حين يأتي.** [Fowler: Yagni](https://martinfowler.com/bliki/Yagni.html)
26. **اختبارات المخزون والطلبات على PostgreSQL حقيقي.** [Docker: Testing with Real Dependencies](https://www.docker.com/blog/testcontainers-testing-with-real-dependencies/). المصدر لشركة تصنع الأداة، والحجة تنطبق علينا لأننا نعتمد على `FOR UPDATE` و`pg_trgm`.

### قرارات خاصة بنا

لا تستند إلى مصدر، وسببها مذكور:

- الـ enum نص بلا قيد في قاعدة البيانات: إضافة قيمة لا تحتاج migration. الثمن أن قاعدة البيانات لا ترفض قيمة خاطئة، فالفحص على الـ API وحده.
- `web` لا يحسب سعراً ولا مخزوناً معتمداً: رقم واحد من مكان واحد.
- انتقالات حالة الطلب في مكان واحد: إضافة حالة جديدة تعديل واحد.
- لغة لكل ملف JSON، والنص الناقص يظهر بالإنكليزية: تسهيل إضافة اللغات.
- الأمان بقدر الحاجة: نأخذ كل حماية كلفتها سطر أو إعداد، ونترك ما يعقّد الاستخدام أو الكود بلا خطر واضح على محل صغير.
- لا Redis ولا طوابير ولا خدمة بحث: السيرفر ضعيف والمحل واحد.
- كل اعتماد جديد يُذكر سببه في الـ PR.
- skill قبل الـ PR: تكمّل الفحص الآلي ولا تحل محله.

### ثمن معروف

Vite يصف واجهة الـ SSR عنده بأنها منخفضة المستوى وموجهة لأصحاب المكتبات، مع أن تطبيقات كثيرة تُبنى عليها مباشرة ([Vite: SSR](https://vite.dev/guide/ssr)). نقبلها لصفحتين فقط. تُبنى مع ميزة المتجر، والأساس الحالي يرسم في المتصفح.

## اتجاه الاستيراد بين الوحدات

لا يُستورد شيء عكس هذا الاتجاه، ولو نوعاً فقط:

```text
settings، users، inventory   لا تستورد أي وحدة
catalog                      ← inventory، settings، users
orders                       ← catalog، inventory، settings، users
reports                      ← الكل
auth                         ← users
```

كيف تُحل الحالات الصعبة:

| الحالة | الحل |
| --- | --- |
| قائمة المنتجات مع المتبقي وسعر الجملة | `catalog` يقرأ منتجاته ويسأل `inventory` عن أرقام الخيارات، ويرد رداً واحداً |
| إدخال البضاعة والتصحيح | المسارات في `catalog`: يتأكد أن الخيارات من المنتج ويقفلها، ثم يستدعي `inventory` |
| سجل المنتج | `catalog` يدمج تغييرات السعر مع قيود `inventory`. رقم الطلب محفوظ في القيد |
| البحث | دالة واحدة في `catalog`، وردّان مختلفان للزبون والموظف |
| قفل العملة | إضافة منتج تستدعي `settings` لوضع علامة القفل، و`settings` لا تسأل عن المنتجات |
| تأكيد الطلب | `catalog` يقفل الخيارات ويعيد السعر والاسم، ثم `inventory` يخصم، في transaction واحدة تفتحها `orders` |
| ربح الطلب | `orders` يسأل `inventory` عن تكلفة الطلبات |
| أسماء الموظفين | من `users` بالأرقام |
| إنهاء الجلسات | دالة في `users`، يستدعيها الحظر والخروج |

ترتيب القفل في كل مكان: صف الطلب، ثم الخيارات تصاعدياً برقمها. تُقرأ الكمية بعد القفل، باستعلام مستقل.

## قرارات ثابتة

يصعب تغييرها بعد البناء، فلا تجتهد فيها أي جلسة:

### الأرقام والروابط

- كل الأرقام أعداد صحيحة لا يُعاد استعمالها. لكل خيار (لون مع قيمة) رقم واحد في المحل كله.
- رابط السلة: `/admin/new?c=<رمز>&i=57x2,61x1`، أي رقم الخيار ثم الكمية.
- صفحة المنتج `/products/12`، وملصق الخيار `/products/12?v=57`، وفاتورة الطلب `/admin/orders/1042`.
- رقم الطلب هو رقم صفه، ويبدأ من ١٠٠١. الفجوات مقبولة.
- رمز السلة ١٢ خانة عشوائية، وهو unique في الطلبات، ومنها الملغاة. الطلب اليدوي له رمز كذلك يُصنع عند فتح الشاشة، فيمنع تكرار الضغط.
- الحد الأقصى ٢٠ قطعة للخيار و٣٠ خياراً في السلة، معرّف في `contracts` مع كود الرابط. لا يطبق على الطلب الذي يدخله الموظف.

### المنتج وخياراته

- أربعة جداول: المنتج، وألوانه (الاسم اختياري، مع الصورة)، وقيمه، وخياراته (لون، وقيمة اختيارية، وباركود).
- المنتج البسيط له لون واحد بلا اسم. تسميته لاحقاً لا تغيّر رقم الخيار ولا كميته.
- إضافة أول قيمة تعطيها للخيارات الموجودة، والقيم التالية خيارات جديدة.
- حذف لون أو قيمة يخفي خياراته مع كمياتها، والاسترجاع يعيدها. إعادة إضافة المحذوف نفسه تسترجعه.
- الباركود لكل خيار، ولا يتكرر بين غير المحذوف.

### المخزون

- الدفعة: منتج، وسعر جملة للقطعة، وملاحظة. إدخال واحد لعدة خيارات دفعة واحدة.
- القيد: دفعة، وخيار، ونوع، وكمية بإشارة، ورقم الطلب. إضافة فقط. الكمية تُحسب ولا تُخزّن في عمود.
- تصحيح سعر الجملة يغيّر سعر الدفعة وحده، ويُحفظ القديم في جدول مستقل.
- الأقدم أولاً حسب وقت الدفعة ثم رقمها. الإرجاع الجزئي يبدأ من آخر دفعة أُخذ منها.
- الزيادة عند تصحيح العدد تُربط بآخر دفعة للخيار، وإلا فبآخر دفعة للمنتج. إذا لم توجد دفعة تُرفض، ويُطلب إدخال بضاعة.

### الطلب

- كل سطر يحفظ اسم المنتج والخيار وسعر القطعة وقت البيع، فلا تتغير الفواتير القديمة عند تغيير الاسم.
- عند تعديل طلب «جديد»: السطر الموجود يبقى بسعره، والمضاف بسعر اليوم.
- نوع الطلب محفوظ: `direct` أو `delivery`. الإرجاع من «تم الدفع» لطلبات التوصيل فقط.
- الطلبات والإرجاع يقرأان الخيار المحذوف. القوائم والبحث والبيع الجديد لا تعرضه.

### القيم المخزنة

- حالة الطلب: `new`، `out`، `delivered`، `paid`، `cancelled`.
- الدور: `main`، `sales`. نوع القيد: `in`، `sale`، `return`، `fix`.
- المال `bigint`، والكمية `integer`.
- منطقة الوقت باسمها (`Asia/Baghdad`)، وحدود اليوم تُحسب في PostgreSQL.
- البريد بحروف صغيرة. الاسم من Google عند أول دخول، وقبله يظهر البريد.

### الـ API والواجهة

- `/api/public/` للجميع، و`/api/main/` للرئيسي وحده وغيره يحصل على 404، وما بقي تحت `/api` لأي مستخدم داخل. فحص واحد واختبار واحد لكل المسارات.
- المنطق يرمي `AppError` بكود الخطأ، و`app.ts` يحوّله إلى رد. كل ميزة تضيف أكوادها.
- دوال المنطق تقبل قاعدة البيانات أو transaction، ومن يملك العملية يفتح الـ transaction.
- التنقل وجلب البيانات في الإدارة بـ React Router، والنماذج بـ React ومخططات `contracts`. المتجر بروابط عادية.
- القوائم الطويلة ٥٠ سطراً، والباقي عند التمرير.
- المتجر يعرض للزبون المتبقي حتى ٢٠ فقط، لا العدد الحقيقي.
- `SITE_URL` في متغيرات البيئة: للـ CSRF، والعودة من Google، والروابط، والـ QR.

### الاختبارات

- container واحد لكل تشغيل، وقاعدة بيانات جديدة لكل ملف اختبار.
- دالة واحدة تعطي مستخدماً داخلاً بأي دور.
- لا اختبارات متصفح آلية. منطق الواجهة (المال، والرابط، والسلة) يُختبر بـ Vitest، والمدير يجرّب الشاشات.

## الحراسة

الحالة: مبنية (2026-12-28)، وجُرّبت القواعد بمخالفات مقصودة في نسخة مؤقتة.

أمر واحد على الجهاز: `pnpm check`. النتيجة نجاح أو فشل، بلا ذكاء اصطناعي وبلا خدمة خارجية. أي error أو warning يوقفه.

| # | الفحص | الأداة | ماذا يمنع |
| --- | --- | --- | --- |
| 1 | التنسيق | Prettier | اختلاف الشكل |
| 2 | الأنواع | TypeScript strict | أخطاء الأنواع بين الـ API والواجهات |
| 3 | الكود | ESLint مع [typescript-eslint](https://typescript-eslint.io/getting-started/typed-linting) (typed) و[eslint-plugin-sonarjs](https://github.com/SonarSource/SonarJS/blob/master/packages/analysis/src/jsts/rules/README.md) | الأخطاء الشائعة والتعقيد الزائد |
| 4 | الحدود | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | الدخول إلى داخل وحدة أخرى، والاستيراد الدائري، ووصول الواجهة إلى قاعدة البيانات |
| 5 | الكود الميت | [knip](https://knip.dev) | ملفات ودوال واعتمادات بلا استخدام |
| 6 | التكرار | [jscpd](https://github.com/kucherenko/jscpd) | النسخ واللصق |
| 7 | اللغات | سكربت صغير لنا | نص ناقص في أي ملف لغة |
| 8 | المسارات | اختبار لنا | مسار إدارة يعمل بلا دخول |
| 9 | الأسرار | [secretlint](https://github.com/secretlint/secretlint) | مفتاح أو كلمة مرور داخل الكود |
| 10 | الاختبارات | Vitest على PostgreSQL حقيقي | أخطاء المخزون والطلبات |

- كل الفحوص تعمل معاً. الهدف أقل من دقيقة، والأساس وحده يأخذ نحو ٦ ثوانٍ على جهاز التطوير.
- secretlint بدل gitleaks لأنه يُثبّت مع `pnpm install`، فلا يحتاج المساهم برنامجاً إضافياً.
- قواعد إضافية في ESLint من قراراتنا: لا `pgEnum`، ولا كسور للمال، ولا حذف نهائي، ولا `sql.raw`، ولا نص داخل الشاشات، ولا يمين ويسار ثابتان في CSS. تمسك الأشكال المعتادة لا كل حيلة ممكنة، والباقي على الـ skill.
- TypeScript على الإصدار 6 لأن typescript-eslint لا يدعم 7 بعد.
- [lefthook](https://github.com/evilmartians/lefthook) يوقف العملية عند الفشل، ويُثبّت تلقائياً مع `pnpm install`:
  - قبل كل commit: التنسيق وESLint للملفات المتغيرة فقط، والأسرار. الهدف ثوانٍ قليلة.
  - قبل كل push: `pnpm check` كاملاً.
- `main` يُحمى في GitHub عند رفع المشروع: لا push مباشر، ولا دمج قبل نجاح الفحص. هذا هو الشرط الذي لا يُتجاوز بـ `--no-verify`.
- GitHub يشغّل الأمر نفسه على الـ PR، لأن المساهم قد يتجاوز الفحص المحلي. النشر لا يعيده.
- لا نستخدم SonarQube Server: يحتاج ٤ GB ذاكرة ليبدأ ([المتطلبات](https://docs.sonarsource.com/sonarqube-community-build/server-installation/server-host-requirements)). الإضافة أعلاه من الشركة نفسها وتغطي كثيراً من قواعده، لا كلها.

الـ skill (`pre-pr`) تشغّل `pnpm check` أولاً وتتوقف إذا فشل. بعدها تراجع ما لا يكشفه برنامج: مكان المنطق، والصلاحية الصحيحة لكل عملية، وترتيب الأقفال، والبساطة، ومطابقة الـ PRD. رأيها ملاحظات، والحكم للأمر.

## المسارات العامة

المسار العام يبدأ بـ `/api/public/`. كل مسار آخر تحت `/api` يحتاج دخولاً، حتى لو لم يكن موجوداً، ويوجد اختبار يفحص ذلك.

## الحذف والتعديل

- الحذف soft delete في كل مكان ممكن: عمود `deleted_at`، والاستعلامات تستبعد المحذوف افتراضياً، والرئيسي يستطيع الاسترجاع.
- الـ unique على الأسماء والرموز القابلة لإعادة الاستخدام يشمل غير المحذوف فقط.
- لا يُحذف أصلاً: الطلبات (تُلغى)، وقيود المخزون وسجل الحركات (إضافة فقط)، والمستخدمون (باند).
- الحذف النهائي للجلسات المنتهية فقط، لأنها بلا قيمة بعد انتهائها.
- البيع والعدد صفر ممنوع. يضيف الرئيسي قيد إدخال أو تصحيح أولاً.
- منتجات الطلب المؤكد تُعدّل ما دام «جديد»، وفرق الكميات يُسجّل قيوداً. بعد خروجه للتوصيل يُلغى ويُنشأ غيره.

## الصور

- الصور في خزن متوافق مع S3، لا على قرص السيرفر. نستخدم Cloudflare R2، وأي خدمة متوافقة تعمل بتغيير الإعدادات فقط.
- نستخدم العمليات الأساسية وحدها (رفع وحذف)، لأن R2 لا يدعم كل S3: [S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/).
- الكود الذي يعرف S3 في ملف واحد. قاعدة البيانات تحفظ المسار بلا الدومين، فتغيير الخدمة أو الدومين لا يمس البيانات.
- رقم المنتج الجديد يُحجز من قاعدة البيانات عند اختيار أول صورة، فيُعرف المجلد قبل الحفظ. الأرقام غير المستعملة مقبولة.
- مجلد لكل منتج، ومجلد لكل صورة فيه نسخها:

  ```text
  products/12/k7x2m9/240.webp
  products/12/k7x2m9/600.webp
  products/12/k7x2m9/1200.webp
  shop/p4d8q1/600.webp          الشعار
  ```

  المحفوظ في قاعدة البيانات `products/12/k7x2m9`، والكود يضيف المقاس.
- ثلاث نسخ WebP تُصنع مرة واحدة عند الرفع: ٢٤٠ للمصغرات والألوان والسلة، و٦٠٠ لقائمة المنتجات، و١٢٠٠ لصفحة المنتج. الصورة الأصغر من مقاس لا تُكبّر.
- الضغط WebP بجودة ٨٠ (lossy)، لا lossless: الفرق لا يُلاحظ عادةً في صور المنتجات والحجم أصغر بكثير. نقارنها بالأصل على صور حقيقية قبل أول إصدار. بيانات الهاتف داخل الصورة، مثل الموقع، تُحذف.
- لا نستخدم Cloudflare Images للتحويل: يعمل مع دومين على Cloudflare فقط، ومجانيته ٥٠٠٠ تحويلة في الشهر، ثم تعيد المقاسات الجديدة خطأ: [Pricing](https://developers.cloudflare.com/images/pricing/).
- المتصفح يختار النسخة بـ `srcset` و`sizes` حسب مكان الصورة ودقة الشاشة، بلا كود منا: [MDN: Responsive images](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images). ثلاثة مقاسات هي أقل ما ينصح به [web.dev](https://web.dev/articles/serve-responsive-images) (٣ إلى ٥).
- الملف الأصلي لا يُحفظ. إضافة مقاس أكبر من ١٢٠٠ لاحقاً تحتاج رفع الصور من جديد.
- الرفع يمر عبر `api`: يفحص الملف ويصغّره ثم يرفعه. مفاتيح الخزن لا تصل إلى المتصفح.
- الزبون يحمّل الصورة من الخزن مباشرة عبر دومين المحل، فلا تمر على السيرفر الضعيف. رابط `r2.dev` للتجربة فقط: [Public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/).
- مجلد الصورة اسمه عشوائي ولا يُستبدل محتواه. الصورة الجديدة مجلد جديد، فتبقى الصور في cache المتصفح طويلاً ولا تظهر نسخة قديمة.
- صورة المنتج المحذوف تبقى، لأن الاسترجاع يحتاجها.

## السيرفر الضعيف

- الهدف جهاز من 2015 يعمل بـ Ubuntu.
- Docker Compose بأمر واحد: `api` و`postgres`، و`cloudflared` اختياري.
- البناء في CI، والجهاز يحمّل images جاهزة ولا يبني شيئاً.
- الصور تُعالج مرة واحدة عند الرفع، صورة بعد صورة.
- نقيس الذاكرة وسرعة الصفحات على الجهاز الحقيقي قبل أول إصدار.
