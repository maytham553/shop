# محلي

نظام بسيط لإدارة محل واحد، مع صفحة منتجات للزبائن. ليس منصة تجارة إلكترونية.

الحالة: الأساس جاهز، والميزات لم تُبنَ بعد.

## التشغيل للتطوير

يحتاج Node.js 22.18 أو أحدث وpnpm وDocker.

```sh
pnpm install
cp .env.example .env
docker compose -f compose.dev.yaml up -d
pnpm dev
```

المتجر على `http://localhost:5173`، والإدارة على `http://localhost:5173/admin/`.

## الأوامر

- `pnpm check`: كل الفحوص. تعمل قبل كل push وعلى كل PR، ويجب أن يكون Docker شغالاً.
- `pnpm fix`: إصلاح التنسيق وما يمكن إصلاحه آلياً.

## إضافة لغة

انسخ `packages/locales/en.json` باسم رمز اللغة، مثل `fr.json`، وترجم النصوص، وعدّل `name` و`dir`. لا يحتاج أي تعديل آخر.

## الملفات

- [`Docs/PRD.md`](./Docs/PRD.md): ما يفعله النظام.
- [`Docs/Architecture.md`](./Docs/Architecture.md): قواعد الكود ومصادرها.
- [`Docs/Features.md`](./Docs/Features.md): تقسيم الميزات وترتيبها.
- [`Design/`](./Design/): التصاميم.
