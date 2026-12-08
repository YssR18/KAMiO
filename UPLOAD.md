# رفع المشروع إلى GitHub

لا ترفع هذه المجلدات أبداً (هي سبب "الملفات كبيرة"): `node_modules` و `dist` و `android/app/build` و `android/.gradle`.
المجلدات التي تبدأ بنقطة (مثل `.github`) يخفيها نظام التشغيل، فلا تظهر عند السحب والإفلات.

## الطريقة الأسهل (موصى بها): git
```bash
cd pos
git init -b main
git add -A          # يضيف الملفات المخفية أيضاً ويحترم .gitignore
git commit -m "Sales app"
git remote add origin https://github.com/<اسمك>/<المستودع>.git
git push -u origin main
```
أو برنامج GitHub Desktop: File > Add local repository > اختر المجلد > Commit > Push (يضيف المخفية تلقائياً).

## من موقع GitHub مباشرة
1. ارفع كل شيء ما عدا `.github` (حد الرفع 100 ملف في المرة، فقسّمه على دفعتين).
2. Add file > Create new file، واكتب الاسم `.github/workflows/android-apk.yml` والصق محتوى الملف `android-apk.yml` المرفق.
