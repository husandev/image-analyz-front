'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';

interface Detection {
  label: string;
  label_en: string;
  confidence: number;
  bbox?: number[];
}

interface AnalysisResult {
  summary: string;
  detections: Detection[];
  count: number;
  message?: string;
}

const COLORS = [
  '#6366f1', '#ec4899', '#f59e0b', '#10b981',
  '#3b82f6', '#ef4444', '#8b5cf6', '#14b8a6',
];

function getColor(label: string) {
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = label.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

function drawDetections(canvas: HTMLCanvasElement, video: HTMLVideoElement, detections: Detection[]) {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  detections.forEach((det) => {
    if (!det.bbox || det.bbox.length < 4) return;
    const [x1, y1, x2, y2] = det.bbox;
    const color = getColor(det.label_en);

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, canvas.width / 300);
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

    const fontSize = Math.max(12, canvas.width / 60);
    ctx.font = `bold ${fontSize}px sans-serif`;
    const text = `${det.label} ${(det.confidence * 100).toFixed(0)}%`;
    const textWidth = ctx.measureText(text).width;
    const padding = 4;

    ctx.fillStyle = color;
    ctx.fillRect(x1, y1 - fontSize - padding * 2, textWidth + padding * 2, fontSize + padding * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x1 + padding, y1 - padding);
  });
}

function DetectionList({ detections }: { detections: Detection[] }) {
  if (!detections || detections.length === 0) {
    return <p className="text-gray-500 text-sm">Hech qanday obyekt aniqlanmadi.</p>;
  }

  const grouped = Object.values(
    detections.reduce((acc, det) => {
      const key = det.label_en;
      if (!acc[key]) {
        acc[key] = { label: det.label, label_en: det.label_en, count: 1, maxConf: det.confidence };
      } else {
        acc[key].count += 1;
        acc[key].maxConf = Math.max(acc[key].maxConf, det.confidence);
      }
      return acc;
    }, {} as Record<string, { label: string; label_en: string; count: number; maxConf: number }>)
  ).sort((a, b) => b.maxConf - a.maxConf);

  return (
    <ul className="space-y-2">
      {grouped.map((det, i) => (
        <li key={i} className="flex items-center justify-between bg-gray-800 rounded-xl px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: getColor(det.label_en) }} />
            {det.count > 1 && (
              <span className="bg-indigo-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">{det.count}x</span>
            )}
            <div className="flex flex-col">
              <span className="font-medium">{det.label}</span>
              <span className="text-xs text-gray-500">{det.label_en}</span>
            </div>
          </div>
          <span className="text-indigo-400 text-sm font-semibold">{(det.maxConf * 100).toFixed(1)}%</span>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [realtimeActive, setRealtimeActive] = useState(false);
  const [realtimeDetections, setRealtimeDetections] = useState<Detection[]>([]);
  const [realtimeSummary, setRealtimeSummary] = useState<string>('');

  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const realtimeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const analyzingRef = useRef(false);

  // Draw bounding boxes on static image
  useEffect(() => {
    if (!result || !preview || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new window.Image();
    img.src = preview;
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);

      result.detections.forEach((det) => {
        if (!det.bbox || det.bbox.length < 4) return;
        const [x1, y1, x2, y2] = det.bbox;
        const color = getColor(det.label_en);

        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, img.naturalWidth / 300);
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

        const fontSize = Math.max(12, img.naturalWidth / 60);
        ctx.font = `bold ${fontSize}px sans-serif`;
        const text = `${det.label} ${(det.confidence * 100).toFixed(0)}%`;
        const textWidth = ctx.measureText(text).width;
        const padding = 4;

        ctx.fillStyle = color;
        ctx.fillRect(x1, y1 - fontSize - padding * 2, textWidth + padding * 2, fontSize + padding * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(text, x1 + padding, y1 - padding);
      });
    };
  }, [result, preview]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (realtimeIntervalRef.current) clearInterval(realtimeIntervalRef.current);
    };
  }, []);

  const analyzeFrame = useCallback(async () => {
    if (analyzingRef.current || !videoRef.current || !overlayCanvasRef.current) return;
    analyzingRef.current = true;

    const video = videoRef.current;
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = video.videoWidth;
    tmpCanvas.height = video.videoHeight;
    tmpCanvas.getContext('2d')?.drawImage(video, 0, 0);

    tmpCanvas.toBlob(async (blob) => {
      if (!blob) { analyzingRef.current = false; return; }
      try {
        const formData = new FormData();
        formData.append('image', new File([blob], 'frame.jpg', { type: 'image/jpeg' }));
        const res = await fetch('/api/analyze', { method: 'POST', body: formData });
        const data: AnalysisResult = await res.json();
        if (res.ok) {
          setRealtimeDetections(data.detections);
          setRealtimeSummary(data.summary);
          if (overlayCanvasRef.current && videoRef.current) {
            drawDetections(overlayCanvasRef.current, videoRef.current, data.detections);
          }
        }
      } catch { /* ignore frame errors */ }
      analyzingRef.current = false;
    }, 'image/jpeg', 0.8);
  }, []);

  const startRealtime = useCallback(() => {
    setRealtimeActive(true);
    setRealtimeDetections([]);
    setRealtimeSummary('');
    realtimeIntervalRef.current = setInterval(analyzeFrame, 2500);
  }, [analyzeFrame]);

  const stopRealtime = useCallback(() => {
    setRealtimeActive(false);
    if (realtimeIntervalRef.current) clearInterval(realtimeIntervalRef.current);
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    setRealtimeDetections([]);
    setRealtimeSummary('');
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setPreview(null);
      setResult(null);
      setError(null);
      setFile(null);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 100);
    } catch {
      setError('Kameraga ruxsat berilmadi');
    }
  };

  const stopCamera = () => {
    stopRealtime();
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    stopRealtime();
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const captured = new File([blob], 'camera.jpg', { type: 'image/jpeg' });
      setFile(captured);
      setPreview(URL.createObjectURL(blob));
      stopCamera();
    }, 'image/jpeg', 0.95);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setResult(null);
    setError(null);
    setPreview(URL.createObjectURL(selected));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (!dropped) return;
    setFile(dropped);
    setResult(null);
    setError(null);
    setPreview(URL.createObjectURL(dropped));
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch('/api/analyze', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tahlil muvaffaqiyatsiz tugadi');
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    stopCamera();
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <main className="min-h-screen bg-gray-950 text-white flex flex-col items-center py-16 px-4">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">AI Rasm Tahlilchisi</h1>
          <p className="text-gray-400 text-sm">Rasm yuklang — sun'iy intellekt obyektlarni aniqlaydi</p>
        </div>

        {/* Camera view */}
        {cameraActive && (
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-black">
              <video ref={videoRef} autoPlay playsInline className="w-full rounded-2xl" />
              {/* Overlay canvas for realtime detections */}
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full rounded-2xl"
                style={{ pointerEvents: 'none' }}
              />
              {/* Realtime indicator */}
              {realtimeActive && (
                <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600/90 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                  <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  LIVE
                </div>
              )}
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-3 px-4">
                {!realtimeActive ? (
                  <>
                    <button
                      onClick={startRealtime}
                      className="bg-red-600 hover:bg-red-500 text-white font-bold px-5 py-2.5 rounded-full transition-colors text-sm"
                    >
                      ▶ Real-time
                    </button>
                    <button
                      onClick={capturePhoto}
                      className="bg-white text-black font-bold px-5 py-2.5 rounded-full hover:bg-gray-200 transition-colors text-sm"
                    >
                      Suratga olish
                    </button>
                    <button
                      onClick={stopCamera}
                      className="bg-gray-800 text-white px-4 py-2.5 rounded-full hover:bg-gray-700 transition-colors text-sm"
                    >
                      Yopish
                    </button>
                  </>
                ) : (
                  <button
                    onClick={stopRealtime}
                    className="bg-red-600 hover:bg-red-500 text-white font-bold px-6 py-2.5 rounded-full transition-colors text-sm"
                  >
                    ■ To'xtatish
                  </button>
                )}
              </div>
            </div>

            {/* Realtime results */}
            {realtimeActive && (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3">
                {realtimeSummary && (
                  <div className="bg-indigo-950/50 border border-indigo-800 rounded-xl px-4 py-3">
                    <p className="text-indigo-200 text-sm">{realtimeSummary}</p>
                  </div>
                )}
                {realtimeDetections.length === 0 ? (
                  <p className="text-gray-500 text-sm text-center">Tahlil qilinmoqda...</p>
                ) : (
                  <DetectionList detections={realtimeDetections} />
                )}
              </div>
            )}
          </div>
        )}

        {/* Upload Area */}
        {!cameraActive && (
          <div
            className="border-2 border-dashed border-gray-700 rounded-2xl p-8 text-center cursor-pointer hover:border-indigo-500 transition-colors"
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => !result && inputRef.current?.click()}
          >
            {result && preview ? (
              <canvas ref={canvasRef} className="rounded-xl" style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} />
            ) : preview ? (
              <div className="relative w-full h-64">
                <Image src={preview} alt="Ko'rinish" fill className="object-contain rounded-xl" />
              </div>
            ) : (
              <div className="space-y-3 text-gray-500">
                <div className="text-5xl">📷</div>
                <p className="text-sm">Rasmni shu yerga tashlang yoki tanlash uchun bosing</p>
                <p className="text-xs">Qo'llab-quvvatlanadi: JPG, PNG, WEBP, GIF — max 10MB</p>
              </div>
            )}
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </div>
        )}

        {/* Camera button */}
        {!file && !cameraActive && (
          <button
            onClick={startCamera}
            className="w-full flex items-center justify-center gap-2 border border-gray-700 hover:border-indigo-500 text-gray-400 hover:text-white text-sm font-medium py-3 rounded-xl transition-colors"
          >
            <span>📹</span> Kameradan olish
          </button>
        )}

        {/* Actions */}
        {file && (
          <div className="flex gap-3">
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors"
            >
              {loading ? 'Tahlil qilinmoqda...' : 'Rasmni Tahlil Qilish'}
            </button>
            <button
              onClick={handleReset}
              className="px-5 py-3 rounded-xl border border-gray-700 hover:border-gray-500 text-gray-400 hover:text-white transition-colors"
            >
              Tozalash
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-900/40 border border-red-700 text-red-300 rounded-xl px-5 py-4 text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">Aniqlash Natijalari</h2>
            {result.summary && (
              <div className="bg-indigo-950/50 border border-indigo-800 rounded-xl px-4 py-3">
                <p className="text-indigo-200 text-sm leading-relaxed">{result.summary}</p>
              </div>
            )}
            {result.message && <p className="text-gray-400 text-sm">{result.message}</p>}
            <DetectionList detections={result.detections} />
          </div>
        )}
      </div>
    </main>
  );
}
