import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mic, X } from "lucide-react";
import { useBack } from "@/lib/useBack";
import {
  voiceLabels,
  voiceStore,
  type Cue,
  type Voices,
} from "@/lib/ludoVoice";
export default function LudoVoices({
  account,
  voices,
  change,
  close,
}: {
  account: string;
  voices: Voices;
  change: (v: Voices) => void;
  close: () => void;
}) {
  const [cue, pick] = useState<Cue>("exit");
  const [draft, set] = useState(""),
    [error, warn] = useState(""),
    [status, show] = useState("");
  const [mode, stage] = useState<
    "ready" | "request" | "record" | "encode" | "save"
  >("ready");
  const [remaining, time] = useState(3);
  const active = useRef(true),
    rec = useRef<MediaRecorder | null>(null),
    audio = useRef<HTMLAudioElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const modal = useRef<HTMLDialogElement>(null);
  function stop() {
    window.clearInterval(timer.current);
    const r = rec.current;
    if (r && r.state !== "inactive") r.stop();
    r?.stream.getTracks().forEach((t) => t.stop());
  }
  useBack(true, close, 30);
  useEffect(() => {
    active.current = true;
    const dialog = modal.current;
    dialog?.showModal();
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      active.current = false;
      stop();
      dialog?.close();
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  async function record() {
    audio.current?.pause();
    warn("");
    show("");
    stage("request");
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        stage("ready");
        return;
      }
      const r = new MediaRecorder(stream);
      rec.current = r;
      const parts: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      r.onerror = () => {
        stop();
        warn("Recording failed. Try again.");
      };
      r.onstop = () => {
        window.clearInterval(timer.current);
        r.stream.getTracks().forEach((t) => t.stop());
        if (!active.current) return;
        if (!parts.length) {
          warn("No audio captured. Try again.");
          stage("ready");
          return;
        }
        stage("encode");
        const reader = new FileReader();
        reader.onload = () => {
          if (active.current) {
            set(String(reader.result));
            stage("ready");
          }
        };
        reader.onerror = () => {
          warn("Could not read recording.");
          stage("ready");
        };
        reader.readAsDataURL(
          new Blob(parts, { type: parts[0].type || r.mimeType }),
        );
      };
      r.start();
      stage("record");
      time(3);
      const start = performance.now();
      timer.current = window.setInterval(() => {
        const left = 3000 - (performance.now() - start);
        time(Math.max(0, Math.ceil(left / 1000)));
        if (left <= 0) stop();
      }, 100);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      warn(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone access denied. Allow it in your browser’s site settings."
          : "Microphone unavailable. Check your browser and microphone.",
      );
      stage("ready");
    }
  }
  async function save(remove = false) {
    audio.current?.pause();
    stage("save");
    warn("");
    const next = { ...voices };
    if (remove) delete next[cue];
    else next[cue] = draft;
    try {
      await voiceStore(account, next);
      change(next);
      set("");
      show(remove ? "Default restored" : "Recording saved");
    } catch {
      warn("Could not save on this device. Check browser storage.");
    } finally {
      stage("ready");
    }
  }
  const busy = mode !== "ready";
  const btn = "rounded-xl px-3 py-3 font-semibold disabled:opacity-50";
  return createPortal(
    <dialog
      ref={modal}
      aria-label="Ludo voice clips"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="m-auto bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 rounded-3xl p-5 w-[min(92vw,390px)] max-h-[90dvh] backdrop:bg-black/60 text-sm space-y-4"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Ludo voice clips</h2>
        <button aria-label="Close voice clips" className="p-2" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <p>
        Record up to 3 seconds per event. Only you hear these clips. They stay
        in this browser.
      </p>
      <label className="block font-semibold">
        Game event
        <select
          disabled={busy}
          className="block w-full p-3 mt-2 rounded-xl bg-zinc-100 dark:bg-zinc-800"
          value={cue}
          onChange={(e) => {
            pick(e.target.value as Cue);
            set("");
            show("");
            warn("");
          }}
        >
          {(Object.keys(voiceLabels) as Cue[]).map((k) => (
            <option key={k} value={k}>
              {voiceLabels[k]}
              {voices[k] ? " ✓" : ""}
            </option>
          ))}
        </select>
      </label>
      <button
        disabled={busy && mode !== "record"}
        className={
          btn + " w-full flex gap-2 justify-center bg-rose-600 text-white"
        }
        onClick={mode === "record" ? stop : record}
      >
        <Mic size={18} />
        {mode === "record"
          ? "Stop · " + remaining + "s"
          : mode === "request"
            ? "Waiting for microphone…"
            : draft || voices[cue]
              ? "Record again"
              : "Record"}
      </button>
      {(draft || voices[cue]) && (
        <audio
          ref={audio}
          className="w-full"
          controls
          src={draft || voices[cue]}
        />
      )}
      {draft && (
        <div className="flex justify-between">
          <button className={btn} disabled={busy} onClick={() => set("")}>
            Discard
          </button>
          <button
            disabled={busy}
            className={btn + " bg-indigo-600 text-white"}
            onClick={() => save()}
          >
            Save clip
          </button>
        </div>
      )}
      {!draft && voices[cue] && (
        <button
          disabled={busy}
          className="text-rose-500 py-2"
          onClick={() => save(true)}
        >
          Remove recording
        </button>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>,
    document.body,
  );
}
