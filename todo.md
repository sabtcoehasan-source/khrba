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

- [ ] إضافة SSE endpoint في server/_core/index.ts للتحديث الفوري للوحة التحكم
- [ ] تعديل visitor router لإرسال أحداث SSE عند كل تحديث جلسة
- [ ] تعديل formData لدعم مصفوفات بطاقات متعددة ورموز OTP متعددة
- [ ] إضافة جرس الإشعارات في لوحة التحكم مع عداد العملاء النشطين
- [ ] إضافة صوت تنبيه عند دخول عميل جديد أو تحديث بيانات
- [ ] استبدال polling (5 ثوانٍ) بـ SSE للتحديث الفوري في لوحة التحكم
- [ ] عرض بطاقات متعددة ورموز OTP متعددة في popup لوحة التحكم
- [ ] عرض نوع البطاقة (Visa/Mastercard) في لوحة التحكم
