# Jonoseba Medical Hall — Release Keystore সেটআপ গাইড

একবার **Release Keystore** সেটআপ করে রাখলে ভবিষ্যতে প্রতিটি নতুন আপডেট **ফোনে থাকা পুরোনো অ্যাপ Uninstall না করেই** সরাসরি ওভাররাইট আপডেট হবে এবং অ্যাপের ভেতরের কোনো ডেটা মুছে যাবে না।

> **নিরাপত্তা নোট:** আপনার Keystore ফাইল (`.jks`) এবং পাসওয়ার্ড কখনোই GitHub-এ কোডের সাথে আপলোড করবেন না। নিচের ধাপগুলোতে সেগুলো **GitHub Secrets**-এ সুরক্ষিতভাবে রাখতে বলা হয়েছে।

---

## ধাপ ১: কম্পিউটারে একবার Keystore তৈরি করুন

আপনার কম্পিউটারে **Command Prompt / PowerShell (Windows)** অথবা **Terminal (Mac/Linux)** খুলে নিচের কমান্ডটি চালান (Java JDK / Android Studio ইনস্টল থাকতে হবে):

```bash
keytool -genkey -v -keystore jonoseba-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias jonoseba
```

- আপনাকে **Keystore password**, **Key password** (দুটি একই রাখতে পারেন), নাম ও প্রতিষ্ঠানের তথ্য লিখতে বলবে।
- তৈরি হওয়া `jonoseba-release.jks` ফাইল এবং পাসওয়ার্ড **অবশ্যই Google Drive বা অন্য নিরাপদ জায়গায় ব্যাকআপ রাখুন** — এগুলো হারিয়ে গেলে ভবিষ্যতে একই অ্যাপের ওপর আর আপডেট দেওয়া যাবে না।

---

## ধাপ ২: Keystore ফাইলটিকে Base64 টেক্সটে রূপান্তর করুন

**Windows PowerShell:**
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("jonoseba-release.jks")) | Set-Clipboard
```
*(এটি সরাসরি আপনার ক্লিপবোর্ডে কপি হয়ে যাবে।)*

**Mac / Linux:**
```bash
base64 -w 0 jonoseba-release.jks
```
*(Mac-এ হলে `base64 -i jonoseba-release.jks | tr -d '\n' | pbcopy` ব্যবহার করুন।)*

---

## ধাপ ৩: GitHub-এ ৪টি Secret যোগ করুন

1. আপনার GitHub Repository খুলুন।
2. **Settings → Secrets and variables → Actions → New repository secret** এ যান।
3. নিচের **৪টি Secret** একে একে যোগ করুন:

| Secret Name | Value (কী বসাবেন) |
|---|---|
| `JANSEBA_KEYSTORE_BASE64` | ধাপ ২-এ পাওয়া Base64 টেক্সট |
| `JANSEBA_KEYSTORE_PASSWORD` | ধাপ ১-এ দেওয়া Keystore password |
| `JANSEBA_KEY_ALIAS` | `jonoseba` (বা আপনি যে alias দিয়েছেন) |
| `JANSEBA_KEY_PASSWORD` | ধাপ ১-এ দেওয়া Key password |

---

## ধাপ ৪: Signed Release APK তৈরি করুন

এই ৪টি Secret সেভ করার পর থেকে:
- GitHub-এ কোড পুশ করলেই **স্বয়ংক্রিয়ভাবে Signed Release APK** (`jonoseba-medical-hall-release-apk` → `app-release.apk`) তৈরি হবে।
- অথবা **Actions → Build Android APK → Run workflow** থেকেও `auto` বা `release` সিলেক্ট করে বানাতে পারবেন।

---

## ফোনে আপডেট করার নিয়ম

- **শুধু প্রথমবার (Debug → Release পরিবর্তনের সময়):** আগের Debug অ্যাপ (`com.jansebamedical.hall.debug`) এবং নতুন Signed Release অ্যাপ (`com.jansebamedical.hall`) এর প্যাকেজ নাম আলাদা হওয়ায়, **কেবল এই একবার** পুরোনো অ্যাপের **ব্যাকআপ ও রিস্টোর** মেনু থেকে একটি ব্যাকআপ ফাইল সেভ করে নতুন `app-release.apk` ইনস্টল করুন ও ব্যাকআপ রিস্টোর করুন।
- **এরপর থেকে সব সময়:** শুধু `android/app/build.gradle`-এ `versionCode` (যেমন `2` → `3`) এবং `versionName` (যেমন `"1.0.1"` → `"1.0.2"`) বাড়িয়ে নতুন `app-release.apk` বানালে ফোনে **Uninstall ছাড়াই** আপডেট হবে এবং সব ডেটা অক্ষুণ্ন থাকবে।
