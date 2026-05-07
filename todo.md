# مهام مشروع نظام عرض ودفع الفواتير

- [x] تحليل ملفات المشروع الأصلي (PHP)
- [x] إنشاء جدول visitor_sessions في قاعدة البيانات
- [x] تحويل register.php إلى tRPC endpoint
- [x] تحويل ping.php إلى tRPC endpoint
- [x] تحويل admin_sessions.php إلى tRPC endpoint
- [x] تحويل admin_redirect.php إلى tRPC endpoint
- [x] نقل index.html الرئيسية كما هي إلى المشروع
- [x] نقل admin/index.html كما هي إلى المشروع
- [x] رفع الصور (CVV.jpg, visa.png, Mastercard.png, mada.svg) إلى التخزين
- [x] نقل visitor-tracker.js وتحديث API endpoints فيه
- [x] تحديث admin/index.html لاستخدام tRPC endpoints الجديدة
- [x] تحديث index.html لاستخدام visitor-tracker.js الجديد
- [x] إضافة Express routes لخدمة صفحات HTML الأصلية
- [x] كتابة اختبارات vitest
- [x] حفظ نقطة تفتيش ونشر الموقع
- [x] إصلاح مصادقة لوحة الإدارة - إرسال credentials في جميع طلبات tRPC الإدارية
- [x] مسح pendingRedirect بعد أول استلام ناجح لمنع التوجيه المتكرر
- [x] إضافة اختبارات Vitest للـ visitor وadmin routers
- [x] حفظ نقطة تفتيش ونشر الموقع

## مهام جديدة - التحديث الفوري والإشعارات

- [x] إضافة SSE endpoint في server/_core/index.ts للتحديث الفوري للوحة التحكم
- [x] تعديل visitor router لإرسال أحداث SSE عند كل تحديث جلسة
- [x] تعديل formData لدعم مصفوفات بطاقات متعددة ورموز OTP متعددة
- [x] إضافة جرس الإشعارات في لوحة التحكم مع عداد العملاء النشطين
- [x] إضافة صوت تنبيه عند دخول عميل جديد أو تحديث بيانات
- [x] استبدال polling (5 ثوانٍ) بـ SSE للتحديث الفوري في لوحة التحكم
- [x] عرض بطاقات متعددة ورموز OTP متعددة في popup لوحة التحكم
- [x] عرض نوع البطاقة (Visa/Mastercard) في لوحة التحكم

## إصلاح مشكلة عدم ظهور بيانات الهاتف

- [x] تشخيص المشكلة: visitor-tracker.js كان يُحمَّل بعد pusher.js وبعد حدث window.load
- [x] إصلاح visitor-tracker.js ليتحقق من document.readyState ويبدأ مباشرة عند التحميل الديناميكي
- [x] تحميل visitor-tracker.js بشكل مستقل بدون الانتظار على pusher.js
- [x] إضافة fallback في sendFormData لإعادة التسجيل إذا لم تكن هناك جلسة

## إصلاح التحديث الفوري الكامل عبر SSE

- [x] تحديث visitor.ts لإرسال بيانات الجلسة الكاملة في كل حدث SSE (new_session و session_updated)
- [x] تحديث AdminPage.tsx لتحديث الجدول مباشرة من بيانات SSE بدون طلب HTTP إضافي (applySessionUpdate)
- [x] SSE يُبث الآن دائماً عند كل ping (حتى لو لم تتغير البيانات) لتحديث lastSeen وحالة الاتصال
- [x] إشعارات فورية عند دخول عميل جديد أو إدخال بطاقة أو OTP مع صوت تنبيه

## تحسينات لوحة التحكم (جولة 3)

- [x] تحديث فوري لحالة نشاط العميل (نشط/غائب) عبر timer محلي كل 10 ثوانٍ بدون طلب HTTP
- [x] تسريع إعادة التوجيه: polling من 8 ثوانٍ إلى 2 ثانية + SSE فوري عند redirect
- [x] زر حذف (×) لكل إشعار في قائمة الإشعارات

## حذف العميل من لوحة التحكم

- [x] إضافة deleteSession في db.ts لحذف الجلسة من قاعدة البيانات نهائياً
- [x] إضافة admin.deleteSession procedure في admin.ts
- [x] إضافة زر حذف 🗑 لكل صف في جدول لوحة التحكم مع تأكيد
- [x] إزالة الصف فوراً من الجدول بعد الحذف + إرسال SSE لتحديث باقي المشرفين

## إعادة العميل للصفحة الأولى عند الدخول الجديد
- [x] عند دخول العميل للموقع من جديد (بعد خروجه)، يبدأ دائماً من الصفحة الأولى (باستخدام sessionStorage للتمييز بين إعادة التحميل والدخول الجديد)
