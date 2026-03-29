# AI Rasm Tahlilchisi — Loyiha Haqida

## Nima qiladi?
Rasm yuklaysiz → Sun'iy intellekt rasmda nima borligini aniqlaydi, kim borligini taniydi va natijalarni O'zbekchada ko'rsatadi.

---

## Qanday ishlaydi?

```
Brauzer → Next.js (UI) → Node.js (API) → Python (AI)
```

1. Foydalanuvchi rasm yuklaydi yoki kameradan oladi
2. Next.js uni Node.js ga yuboradi
3. Node.js Python servisga yuboradi
4. Python YOLOv8 bilan rasmda obyektlarni aniqlaydi
5. Yuz tanish tekshiriladi
6. Natija O'zbekchaga tarjima qilinib qaytariladi
7. Ekranda bounding boxlar bilan ko'rsatiladi

---

## Texnologiyalar

**Frontend** — foydalanuvchi ko'radigan qism
- **Next.js 15** — React asosidagi framework
- **TypeScript** — xavfsiz JavaScript
- **Tailwind CSS** — stillar

**Backend** — o'rta qatlam
- **Node.js + Express** — API server
- **Multer** — rasm qabul qilish
- Faqat proxy vazifasi — frontenddan rasm olib, AI ga yuboradi

**AI Servis** — aqlli qism
- **YOLOv8s** (Ultralytics) — 600+ turli obyektni aniqlaydigan model
- **InsightFace** — yuz tanish (kim ekanligini biladi)
- **deep-translator** — inglizcha natijalarni O'zbekchaga tarjima qiladi
- **FastAPI** — Python API framework

---

## Asosiy imkoniyatlar

| Imkoniyat | Texnologiya |
|-----------|-------------|
| Obyekt aniqlash | YOLOv8s (600+ class) |
| Yuz tanish | InsightFace |
| O'zbek tili | deep-translator |
| Bounding box | HTML Canvas API |
| Real-time kamera | getUserMedia + setInterval |
| Shaxs ma'lumoti | KNOWN_PERSONS dict |

---

## Qiziqarli texnik qismlar

**Real-time tahlil** — kamera yoqilganda har 2.5 sekundda frame olinib backendga yuboriladi, natija video ustida chiziladi. Flood prevention uchun oldingi request tugamaguncha yangi yuborilmaydi.

**Yuz tanish** — InsightFace yuzdan 512 o'lchamli "embedding" (raqamlar to'plami) oladi va reference foto bilan cosine similarity hisoblab solishtiradi. 0.4 dan yuqori bo'lsa — tanildi.

**O'zbek tili** — YOLOv8 inglizcha label qaytaradi, `deep-translator` uni real vaqtda O'zbekchaga tarjima qiladi va cache da saqlaydi.

**3 qatlam sababi** — Frontend Python ga to'g'ridan-to'g'ri murojaat qilmaydi. Node.js o'rtada turadi — kelajakda auth, rate limiting, logging qo'shish oson bo'ladi.

---

## Hammasi tekin
- Hech qanday API to'lovi yo'q
- Hech qanday cloud kerak emas
- Hammasi local ishlaydi
