"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Download, RotateCcw, Image as ImageIcon, GalleryVertical } from "lucide-react";
import { FILTERS, FRAMES, toCss, capture, compose } from "@/lib/photo";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const card = "rounded-3xl border-4 border-ink bg-white p-4 shadow-[0_12px_30px_-10px_rgba(39,33,74,.45)]";
const chip = (on) =>
  `rounded-full border-2 border-ink px-4 py-2 text-sm font-bold ${on ? "bg-butter shadow-[0_3px_0_#27214a]" : "bg-white hover:bg-mint"}`;
const primary =
  "flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-cherry px-8 py-3 text-lg font-extrabold text-white shadow-[0_5px_0_#27214a] active:translate-y-1 active:shadow-none";

export default function PhotoBooth() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const run = useRef(0);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState(4);
  const [filter, setFilter] = useState(FILTERS[0]);
  const [count, setCount] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(0);
  const [taken, setTaken] = useState(0);
  const [shots, setShots] = useState(null);
  const [frame, setFrame] = useState(FRAMES[0]);
  const [caption, setCaption] = useState("");
  const [showDate, setShowDate] = useState(true);
  const [date, setDate] = useState("");
  const done = shots !== null;

  // Camera runs only while shooting, so its light goes off on the result screen.
  useEffect(() => {
    if (done) return;
    let stream;
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error("Camera access needs HTTPS or localhost and a modern browser.");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        videoRef.current.srcObject = stream;
      } catch (e) {
        if (cancelled) return;
        setError(
          e.name === "NotAllowedError"
            ? "Camera permission was denied. Allow it from the icon in your address bar or your browser settings, then try again."
            : e.name === "NotFoundError"
              ? "No camera was found. Connect one, then try again."
              : e.name === "NotReadableError"
                ? "Your camera is busy. Close other apps using it, then try again."
                : e.message
        );
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      run.current++;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [done, attempt]);

  useEffect(() => {
    if (!shots) return;
    let stale = false;
    document.fonts.ready.then(() => {
      if (stale || !canvasRef.current) return;
      const font = getComputedStyle(document.body).fontFamily;
      compose(canvasRef.current, shots, frame, caption.trim(), showDate ? date : "", font);
    });
    return () => { stale = true; };
  }, [shots, frame, caption, showDate, date]);

  async function start() {
    const id = ++run.current;
    const results = [];
    setBusy(true);
    setTaken(0);
    for (let i = 0; i < mode; i++) {
      for (let n = 3; n > 0; n--) {
        setCount(n);
        await sleep(1000);
        if (id !== run.current) return;
      }
      setCount(null);
      setFlash((f) => f + 1);
      results.push(capture(videoRef.current, filter.steps));
      setTaken(i + 1);
      await sleep(700);
      if (id !== run.current) return;
    }
    setDate(new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }));
    setShots(results);
    setBusy(false);
    setFlash(0);
  }

  function download() {
    canvasRef.current.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `snapbooth-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-center font-display text-5xl text-cherry sm:text-6xl">Snap Booth</h1>

      {!done ? (
        <div className="mx-auto max-w-2xl space-y-5">
          <div className={card}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setStatus("ready")}
                className="h-full w-full -scale-x-100 object-cover"
                style={{ filter: toCss(filter.steps) }}
              />
              {status !== "ready" && (
                <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink p-6 text-center text-white">
                  {status === "error" ? (
                    <>
                      <CameraOff size={40} />
                      <p className="max-w-sm">{error}</p>
                      <button className={chip(true) + " text-ink"} onClick={() => setAttempt((a) => a + 1)}>Try again</button>
                    </>
                  ) : (
                    <p>Waiting for your camera. Choose “Allow” if your browser asks.</p>
                  )}
                </div>
              )}
              {count && (
                <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center font-display text-[9rem] text-white [text-shadow:0_6px_0_#c9304f]">
                  {count}
                </div>
              )}
              {flash > 0 && <div key={flash} className="flash pointer-events-none absolute inset-0 bg-white" />}
              {busy && (
                <p className="absolute bottom-3 right-3 rounded-full bg-butter px-3 py-1 text-sm font-bold">
                  {taken} of {mode} taken
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Filter">
            {FILTERS.map((f) => (
              <button key={f.name} disabled={busy} aria-pressed={filter === f} className={chip(filter === f)} onClick={() => setFilter(f)}>
                {f.name}
              </button>
            ))}
          </div>

          <div className="flex justify-center gap-2" role="group" aria-label="Capture mode">
            {[[1, "Single photo", ImageIcon], [4, "4-photo strip", GalleryVertical]].map(([n, label, Icon]) => (
              <button key={n} disabled={busy} aria-pressed={mode === n} className={chip(mode === n) + " flex items-center gap-2"} onClick={() => setMode(n)}>
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>

          <button className={primary + " mx-auto"} disabled={busy || status !== "ready"} onClick={start}>
            <Camera /> {busy ? "Smile!" : "Start"}
          </button>
        </div>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-2">
          <div className={card + " flex justify-center"}>
            <canvas ref={canvasRef} aria-label="Your finished photo" className="max-h-[75vh] max-w-full rounded-lg shadow-lg" />
          </div>
          <div className={card + " space-y-5"}>
            <fieldset>
              <legend className="mb-2 font-extrabold">Frame color</legend>
              <div className="flex flex-wrap gap-2">
                {FRAMES.map((f) => (
                  <button key={f.name} aria-pressed={frame === f} className={chip(frame === f) + " flex items-center gap-2"} onClick={() => setFrame(f)}>
                    <span className="h-4 w-4 rounded-full border border-ink" style={{ background: f.bg }} />
                    {f.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block font-extrabold">
              Caption
              <input
                value={caption}
                maxLength={32}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Best day ever"
                className="mt-2 block w-full rounded-full border-2 border-ink px-4 py-2 font-normal"
              />
            </label>
            <label className="flex items-center gap-2 font-bold">
              <input type="checkbox" checked={showDate} onChange={(e) => setShowDate(e.target.checked)} className="h-5 w-5 accent-cherry" />
              Add date stamp
            </label>
            <div className="flex flex-wrap gap-3">
              <button className={primary} onClick={download}><Download /> Download PNG</button>
              <button className={chip(false) + " flex items-center gap-2"} onClick={() => { setShots(null); setTaken(0); }}>
                <RotateCcw size={18} /> Retake
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
