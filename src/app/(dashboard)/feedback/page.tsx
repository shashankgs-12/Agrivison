"use client";

import { useRef, useState } from "react";
import { CheckCircle2, ImagePlus, MessageSquareText, Send, Sparkles, Trash2 } from "lucide-react";

// Base64 expands the file by about  one third. Keep the JSON request under Vercel's body limit.
const MAX_IMAGE_SIZE = 3 * 1024 * 1024;

export default function FeedbackPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<"ISSUE" | "APPRECIATION">("ISSUE");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageType, setImageType] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const selectImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("Choose a JPEG, PNG, WebP, or GIF image."); return;
    }
    if (file.size > MAX_IMAGE_SIZE) { setError("Images must be 4 MB or smaller."); return; }
    const reader = new FileReader();
    reader.onload = () => { setImage(String(reader.result)); setImageType(file.type); setError(""); };
    reader.readAsDataURL(file);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, description, image, imageType }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to send feedback.");
      setSent(true); setDescription(""); setImage(null); setImageType(null);
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "Unable to send feedback."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-7 pb-8">
      <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 p-7 text-white shadow-xl shadow-emerald-950/10 md:p-10">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20"><MessageSquareText className="h-6 w-6" /></div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">Your voice shapes AgriVision</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">Send us feedback</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/80">Tell us about a problem you faced or something you enjoyed. Our team reviews every submission.</p>
      </div>

      {sent ? <div role="status" className="flex items-start gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"><CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" /><div><p className="font-bold">Thanks for helping us improve.</p><p className="mt-1 text-sm opacity-80">Your feedback has been sent to the AgriVision team.</p><button className="mt-3 text-sm font-bold underline underline-offset-4" onClick={() => setSent(false)}>Send another</button></div></div> : (
        <form onSubmit={submit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-8 dark:border-slate-800 dark:bg-slate-900">
          <fieldset><legend className="mb-3 text-sm font-bold text-slate-900 dark:text-white">What would you like to share?</legend><div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setType("ISSUE")} className={`rounded-2xl border p-4 text-left transition ${type === "ISSUE" ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/15 dark:bg-emerald-950/40" : "border-slate-200 hover:border-slate-300 dark:border-slate-700"}`}><span className="block text-lg">🛠️</span><span className="mt-2 block text-sm font-bold text-slate-900 dark:text-white">Report an issue</span><span className="mt-1 block text-xs text-slate-500">Something isn’t working</span></button>
            <button type="button" onClick={() => setType("APPRECIATION")} className={`rounded-2xl border p-4 text-left transition ${type === "APPRECIATION" ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/15 dark:bg-emerald-950/40" : "border-slate-200 hover:border-slate-300 dark:border-slate-700"}`}><span className="block text-lg">💚</span><span className="mt-2 block text-sm font-bold text-slate-900 dark:text-white">Share appreciation</span><span className="mt-1 block text-xs text-slate-500">Tell us what you liked</span></button>
          </div></fieldset>

          <div><label htmlFor="feedback-description" className="mb-2 block text-sm font-bold text-slate-900 dark:text-white">{type === "ISSUE" ? "Describe the issue" : "What did you appreciate?"}</label><textarea id="feedback-description" required minLength={5} maxLength={5000} rows={6} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={type === "ISSUE" ? "What happened? What were you trying to do?" : "What made your experience better?"} className="w-full resize-y rounded-2xl border border-slate-200 bg-white p-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-900"/><div className="mt-1 text-right text-xs text-slate-600">{description.length}/5000</div></div>

          <div><p className="mb-2 text-sm font-bold text-slate-900 dark:text-white">Screenshot <span className="font-normal text-slate-600">(optional)</span></p><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => selectImage(event.target.files?.[0])} />{image ? <div className="relative w-fit"><img src={image} alt="Feedback attachment preview" className="max-h-56 max-w-full rounded-2xl border border-slate-200 object-contain dark:border-slate-700"/><button type="button" aria-label="Remove image" onClick={() => { setImage(null); setImageType(null); if (fileRef.current) fileRef.current.value = ""; }} className="absolute -right-2 -top-2 rounded-full bg-white p-2 text-slate-900 shadow"><Trash2 className="h-4 w-4"/></button></div> : <button type="button" onClick={() => fileRef.current?.click()} className="flex min-h-28 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-sm text-slate-600 transition hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"><ImagePlus className="mb-2 h-6 w-6 text-emerald-600"/><span className="font-semibold">Add an image</span><span className="mt-1 text-xs text-slate-600">JPEG, PNG, WebP or GIF · up to 3 MB</span></button>}</div>

          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"><p className="flex items-center gap-2 text-xs text-slate-500"><Sparkles className="h-4 w-4 text-emerald-600"/>Your feedback is only visible to our team.</p><button type="submit" disabled={busy || description.trim().length < 5} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Sending…" : "Submit feedback"}<Send className="h-4 w-4"/></button></div>
        </form>
      )}
    </div>
  );
}
