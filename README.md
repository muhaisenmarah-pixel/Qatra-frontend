# قطرة — شبكة الأمل | Frontend V3.0

نسخة الواجهات النهائية للتسليم (تحديث تصميمي للنسخة 2.1). مبنية باستخدام HTML وCSS وJavaScript التقليدية، دون حاجة إلى npm أو أمر build. تحتفظ بجميع مسارات الـ API وطريقة تسجيل الدخول والحقول من Backend V2.1.

## التشغيل محلياً

1. فكّي ضغط الملف وافتحي مجلد Qatra_Frontend_V3 في VS Code.
2. شغّلي آخر نسخة Backend V2.1 التي عملتم عليها من قبل، مع قاعدة بياناتكم المحلية (لا تستبدلي قاعدة البيانات).
   `python -m uvicorn app.main:app --reload`
3. افتحي ملف index.html باستخدام Live Server. استخدمي نفس عنوان localhost أو 127.0.0.1.
4. تظهر النقاط عندما يستجيب الخادم. سجّلي الدخول باستخدام حساب المسؤول في قاعدة البيانات، ولا تضعي كلمة المرور في GitHub.

## رفع النسخة على GitHub

1. افتحي المستودع الموجود للواجهة:
   https://github.com/muhaisenmarah-pixel/Qatra-frontend
2. اختر Add file → Upload files.
3. حددي جميع الملفات **داخل** مجلد Qatra_Frontend_V3 (بما فيها الصورة والخطوط وملف ترخيص الخط).
4. ارفعيها مباشرة في المجلد الرئيسي للمستودع بحيث يكون index.html في الجذر، وليس ملف ZIP أو مجلد إضافي.
5. تأكدي من ظهور جميع الملفات ثم اضغطي Commit changes برسالة مثل: Update Qatra Frontend to V3.0.
6. أرسلي رابط المستودع للطالبة الثالثة لتحديث استضافة Netlify. لا حاجة إلى build command؛ publish directory هو المجلد الذي يحتوي index.html.

**هذه الحزمة تحتوي على Frontend فقط.** لا تحتاجون تغيير الـ Backend بسبب التصميم. لكن يجب نشر Backend V2.1 المطابق (إن لم يكن منشوراً بعد) قبل تفعيل جميع حقول الجغرافيا والجدولة. لا ترفعي أي ملف قاعدة بيانات أو كلمات مرور أو ملفات بيئة.

## What changed

- Responsive Arabic RTL layout, locally hosted Noto Sans Arabic fonts, CSS drop brand mark and compressed illustrative water photograph.
- Home: navigation, clear demo disclosure, server-derived summary cards, dependent geographic filters, status & water-type filters, refresh feedback, map fitting, point details and area-vs-selected coordinate distinction.
- Login: redesigned page, show/hide password, loading/error feedback, existing username/password authentication.
- Dashboard: responsive navigation, seven live status cards, status distribution bars from API statistics, searchable management cards, create/edit/delete form and map picker.
- Existing 30-second refresh, server-produced effective statuses, API pagination, session token, and contract checking retained. No invented water availability or directions to an unverified distribution site.

## Integration and compatibility

- Local base URL: http://127.0.0.1:8000 (when frontend hostname is localhost or 127.0.0.1).
- Public base URL: https://qatra-backend-xp2m.onrender.com (all other hostnames).
- If the deployed backend URL changes, update BASE_URL in api.js.
- GET /api/water-points returns {items,total,limit,offset}; GET /api/water-points/stats returns status counts.
- POST /api/auth/login receives username/password as application/x-www-form-urlencoded. Authenticated writes use Bearer tokens.
- The UI tests the /openapi.json POST and PUT schemas. The complete V2.1 fields (governorate, neighborhood, address, latitude, longitude, distribution_date, duration, status_override, is_demo, location_precision) must be supported. Legacy full basic contracts allow basic edits only. Unconfirmed or incomplete contracts disable writes to avoid losing fields.
- Public users see demo records only as demo information; status uses effective_status from the server when available. The backend determines the schedule in Asia/Gaza: scheduled until ten minutes before, soon before start, available during the slot, ended after the slot, empty for a depletion report, nothing for cancellation. No fabricated precise coordinates or availability.
- Map uses Leaflet 1.9.4 and OpenStreetMap online tiles with attribution. Area references are approximate, selected coordinates are not field-verified; missing coordinates stay off the map. Internet is needed for the map tiles and CDN. The project does not guide people to actual water sites.

## Verification

Passed JavaScript syntax checks and HTML ID/label/local asset validation. The simulated DOM/API regression suite passed, including old and new API contracts, filtering, pagination, refresh failure, map picker, authentication, writes, stats, and new dashboard search/summary/password controls. Also tested the V3 frontend JavaScript against a real local FastAPI V2.1 server and a separate test SQLite database: 50 seeded records, geographic filters, login failure/success, coordinates, create/update/delete, stats and logout. The eight backend regression tests also passed.

A graphical browser could not start in the testing environment; accurate visual rendering, mobile layout, the external Leaflet CDN and live map tiles need a final browser check. No production data was changed and this package does not deploy the site automatically. Verify HTTPS, CORS and both deployed services before handing in the final project.

## Assets

The water image is a generated illustrative image for the project, not documentation of a real distribution point. Noto Sans Arabic fonts are distributed with their license in FONT-LICENSE.txt.
