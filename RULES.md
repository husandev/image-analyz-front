# AI Image Analyzer — Rules

## Paths
| Servis | Path |
|--------|------|
| **Frontend** | `/Users/husandadajonov/PROJECTS/PERSONAL/image-analyz-front` |
| **Backend** | `/Users/husandadajonov/PROJECTS/PERSONAL/image-analyz-back` |
| **AI** | `/Users/husandadajonov/PROJECTS/PERSONAL/image-analyz-ai` |

## Start Commands
```bash
# Frontend
cd /Users/husandadajonov/PROJECTS/PERSONAL/image-analyz-front && npm run dev

# Backend
cd /Users/husandadajonov/PROJECTS/PERSONAL/image-analyz-back && npm run dev

# AI
lsof -ti:8000 | xargs kill -9 2>/dev/null
cd /Users/husandadajonov/PROJECTS/PERSONAL/image-analyz-ai
venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```

## Ports
- Frontend: `3000`
- Backend: `5001` (5000 macOS AirPlay tomonidan band)
- AI: `8000`

---

# Frontend — Rules (Next.js)

## Architecture

```
Browser → Next.js :3000 → Node.js :5001 → Python FastAPI :8000
```

## Stack
- Next.js 15, TypeScript, Tailwind CSS
- `'use client'` — barcha hook ishlatadigan komponentlarda majburiy

## Key Files

```
app/
├── page.tsx              # Asosiy UI: upload, kamera, real-time, bounding box, natijalar
├── layout.tsx            # lang="uz", translate="no", suppressHydrationWarning
└── api/analyze/route.ts  # Node.js backendga proxy (maxDuration=120, timeout=110s)
.env.local                # BACKEND_URL=http://localhost:5001
```

## Features (hozirgi holat)
- Rasm yuklash (drag & drop yoki click)
- Kameradan suratga olish
- **Real-time tahlil** — har 2.5 sekundda frame yuboriladi, video ustida overlay canvas
- Bounding box — har detection uchun rangli to'rtburchak + label chiziladi
- O'zbek tili UI

## Canvas / Bounding Box
- `canvasRef` — static rasm uchun (tahlildan keyin rasm ustiga chiziladi)
- `overlayCanvasRef` — real-time kamera uchun (video ustida absolute positioned)
- `getColor(label)` — label_en dan deterministik rang oladi
- bbox format: `[x1, y1, x2, y2]` piksel koordinatalar

## Real-time
- `realtimeIntervalRef` — `setInterval` (2500ms)
- `analyzingRef` — flood prevention (oldingi request tugamaguncha yangi yubormaydi)
- `stopRealtime()` — intervalni tozalab, overlay canvas ni clear qiladi

## API Response format
```json
{
  "summary": "Rasmda 1 ta odam aniqlandi.",
  "detections": [
    { "label": "Odam", "label_en": "Person", "confidence": 0.92, "bbox": [x1, y1, x2, y2] }
  ],
  "count": 1,
  "message": "1 ta obyekt aniqlandi"
}
```

## Rules
- Frontend hech qachon Python servisiga to'g'ridan-to'g'ri murojaat qilmaydi
- `'use client'` unutilsa hydration error chiqadi
- Input `ref={inputRef}` upload div ichida bo'lishi shart (hydration uchun)
- Timeout: `maxDuration=120`, fetch `AbortSignal.timeout(110000)` — moondream sekin

## Start
```bash
npm run dev   # http://localhost:3000
```
