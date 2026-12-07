import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Camera,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Eye,
  Home,
  MapPin,
  Mic,
  Pause,
  Play,
  Repeat2,
  Search,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { analyzeFrame, objectPositionText, warmupVisionModel } from "@/services/visionService";
import { captureFrame, startCamera, stopCamera } from "@/services/cameraService";
import { loadMemory, rememberObject, saveMemoryItems } from "@/services/memoryService";
import { checkVoiceAvailability, speakText, stopSpeaking, testVoice, installVoiceData } from "@/services/voiceService";
import { buildNavigationSteps, navigationSummary } from "@/services/navigationService";
import type {
  DetectedObject,
  HistoryEntry,
  HistoryKind,
  MemoryItem,
  SceneAnalysis,
  Screen,
} from "@/types/sightsync";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const HISTORY_KEY = "sightsync-history-v2";

const navItems: { id: Screen; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "understand", label: "Understand", icon: Eye },
  { id: "find", label: "Find", icon: Search },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "history", label: "History", icon: Clock3 },
];

const emptyScene: SceneAnalysis = {
  title: "Ready to understand the scene",
  objects: [],
  hazards: [],
  guidance: "Open the camera and analyze the current view.",
  modelConfidence: null,
  capturedAt: "",
};

function loadHistory(): HistoryEntry[] {
  try {
    const value = window.localStorage.getItem(HISTORY_KEY);
    if (!value) return [];
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // History is optional; the current session remains usable.
  }
}

function formatTime(value: string): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function readableModelConfidence(value: number | null): string {
  return value === null ? "No model result yet" : `${Math.round(value * 100)}% model confidence`;
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SightSync — See less. Understand more." },
      {
        name: "description",
        content: "A camera-first visual assistance companion with object understanding, memory, finding, navigation and voice guidance.",
      },
    ],
  }),
  component: SightSync,
});

function SightSync() {
  const [screen, setScreen] = useState<Screen>("home");
  const [memory, setMemory] = useState<MemoryItem[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [scene, setScene] = useState<SceneAnalysis>(emptyScene);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [targetItem, setTargetItem] = useState<MemoryItem | null>(null);
  const [navigationObject, setNavigationObject] = useState<DetectedObject | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceReady, setVoiceReady] = useState(false);
  const [visionReady, setVisionReady] = useState(false);
  const [visionLoading, setVisionLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [navPaused, setNavPaused] = useState(false);
  const [autoOpenCamera, setAutoOpenCamera] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const startingCameraRef = useRef(false);

  useEffect(() => {
    setMemory(loadMemory());
    setHistory(loadHistory());
    void checkVoiceAvailability().then(setVoiceReady);

    return () => {
      stopCamera(streamRef.current);
      recognitionRef.current?.stop();
      void stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (screen !== "understand" || !autoOpenCamera) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setAutoOpenCamera(false);
      await openCamera();
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [screen, autoOpenCamera]);

  const addHistory = (kind: HistoryKind, title: string, detail: string) => {
    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      title,
      detail,
      time: new Date().toISOString(),
    };

    setHistory((current) => {
      const next = [entry, ...current].slice(0, 40);
      saveHistory(next);
      return next;
    });
  };

  const speak = (text: string, track = true) => {
    const clean = text.trim();
    if (!clean) return;

    if (voiceEnabled) {
      void speakText(clean).then((success) => {
        if (success) setVoiceReady(true);
        else setVoiceReady(false);
      });
    }

    if (track) addHistory("voice", "Voice guidance", clean);
    setNotice(clean);
  };

  const openCamera = async () => {
    if (startingCameraRef.current || cameraActive) return true;

    const video = videoRef.current;
    if (!video) {
      setCameraError("Camera view is still loading. Please try again.");
      return false;
    }

    startingCameraRef.current = true;
    setCameraError("");
    setNotice("Requesting camera access…");

    try {
      stopCamera(streamRef.current);
      const stream = await startCamera(video);
      streamRef.current = stream;
      setCameraActive(true);
      setVisionLoading(true);
      setNotice("Camera is live. Preparing the vision engine…");
      void warmupVisionModel()
        .then(() => {
          setVisionReady(true);
          setNotice("Vision ready. Point the camera at something and tap Analyze Scene.");
        })
        .catch((error) => {
          console.error("SightSync vision model warmup failed", error);
          setVisionReady(false);
          setNotice("Vision engine could not load. Check internet access and try Analyze Scene again.");
        })
        .finally(() => setVisionLoading(false));
      return true;
    } catch (error) {
      console.error("SightSync camera error", error);
      setCameraError(
        "Camera could not be opened. Allow camera permission for SightSync and try again.",
      );
      setNotice("Camera access is required for scene understanding.");
      return false;
    } finally {
      startingCameraRef.current = false;
    }
  };

  const closeCamera = async () => {
    stopCamera(streamRef.current);
    streamRef.current = null;
    setCameraActive(false);
    setIsScanning(false);
  };

  const analyzeScene = async () => {
    if (!cameraActive) {
      const opened = await openCamera();
      if (!opened) return;
    }

    const video = videoRef.current;
    if (!video) return;

    setIsScanning(true);
    setNotice("Capturing the current view and loading visual understanding if needed…");

    try {
      const frame = await captureFrame(video);
      setNotice("Frame captured. Running local vision analysis…");
      const result = await Promise.race([
        analyzeFrame(frame.dataUrl, frame.width, frame.height),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error("VISION_TIMEOUT")), 45000),
        ),
      ]);
      setScene(result);
      setSelectedObjectId(result.objects[0]?.id ?? null);

      addHistory(
        "scan",
        "Scene analyzed",
        result.objects.length > 0
          ? result.objects.map((object) => object.label).join(", ")
          : "No clear objects detected.",
      );

      if (result.hazards.length > 0) {
        addHistory("hazard", "Potential obstacle", result.hazards[0]!);
      }

      const voiceText = result.hazards[0]
        ? `${result.hazards[0]}. ${result.guidance}`
        : result.guidance;

      setNotice(voiceText);
      if (voiceEnabled) speak(voiceText, false);
    } catch (error) {
      console.error("SightSync vision error", error);
      const message = error instanceof Error && error.message === "VISION_TIMEOUT"
        ? "Vision analysis took too long. The first scan may still be downloading the model. Wait a moment and try again."
        : "Vision analysis failed. Check internet access for the first model download, then try again.";
      setNotice(message);
      addHistory("scan", "Scene analysis failed", message);
    } finally {
      setIsScanning(false);
    }
  };

  const selectedObject =
    scene.objects.find((object) => object.id === selectedObjectId) ?? scene.objects[0] ?? null;

  const rememberSelectedObject = () => {
    if (!selectedObject) {
      setNotice("Analyze a scene first, then choose an object to remember.");
      return;
    }

    const next = rememberObject(selectedObject, scene.title, memory);
    setMemory(next);
    addHistory(
      "memory",
      `${selectedObject.label} remembered`,
      `${selectedObject.label} was last seen ${objectPositionText(selectedObject)} in ${scene.title.toLowerCase()}.`,
    );
    setNotice(`${selectedObject.label} saved to Memory.`);
  };

  const findTarget = async (item: MemoryItem) => {
    setTargetItem(item);
    setScreen("understand");
    setAutoOpenCamera(true);
    setNotice(`Ready to look for ${item.item.toLowerCase()}.`);
  };

  const scanForTarget = async () => {
    if (!targetItem) return;

    if (!cameraActive) {
      const opened = await openCamera();
      if (!opened) return;
    }

    const video = videoRef.current;
    if (!video) return;

    setIsScanning(true);
    setNotice(`Looking for ${targetItem.item.toLowerCase()}…`);

    try {
      const frame = await captureFrame(video);
      setNotice(`Frame captured. Looking for ${targetItem.item.toLowerCase()}…`);
      const result = await Promise.race([
        analyzeFrame(frame.dataUrl, frame.width, frame.height),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error("VISION_TIMEOUT")), 45000),
        ),
      ]);
      setScene(result);

      const target = result.objects.find(
        (object) =>
          object.label.toLowerCase() === targetItem.item.toLowerCase() ||
          object.label.toLowerCase().includes(targetItem.item.toLowerCase()) ||
          targetItem.item.toLowerCase().includes(object.label.toLowerCase()),
      );

      if (!target) {
        setNavigationObject(null);
        setNotice(`${targetItem.item} was not detected in the current view. Move the camera slowly and scan again.`);
        addHistory("search", `Searching for ${targetItem.item}`, "The object was not detected in the current view.");
        return;
      }

      setNavigationObject(target);
      setSelectedObjectId(target.id);
      const detail = `${target.label} found ${objectPositionText(target)}.`;
      setNotice(`${target.label} found ${objectPositionText(target)}.`);
      addHistory("search", `${target.label} found`, detail);
      speak(`${target.label} found ${objectPositionText(target)}.`, false);
    } catch (error) {
      console.error("SightSync find error", error);
      setNotice("The object search failed. Please scan again.");
    } finally {
      setIsScanning(false);
    }
  };

  const startNavigation = () => {
    if (!navigationObject) {
      setNotice("Find the object in the current camera view before starting guidance.");
      return;
    }

    setNavPaused(false);
    setScreen("navigate");
    const summary = navigationSummary(navigationObject);
    addHistory("navigation", `Guidance started for ${navigationObject.label}`, summary);
    speak(summary, false);
  };

  const searchMemory = (value = query) => {
    const normalized = value.trim().toLowerCase();
    if (!normalized) {
      setNotice("Type an object name or use the microphone.");
      return;
    }

    const found = memory.find((entry) =>
      normalized.includes(entry.item.toLowerCase()) ||
      entry.item.toLowerCase().includes(normalized),
    );

    if (!found) {
      setNotice(`No saved ${value.trim()} was found in Memory.`);
      addHistory("search", "Memory search", `No saved match for “${value.trim()}”.`);
      return;
    }

    setTargetItem(found);
    setNotice(`${found.item} was last seen ${found.position} in ${found.place.toLowerCase()}.`);
    addHistory("search", `${found.item} selected`, `Last seen ${found.position} in ${found.place.toLowerCase()}.`);
  };

  const startListening = () => {
    const Recognition =
      (window as Window & { SpeechRecognition?: SpeechRecognitionConstructor }).SpeechRecognition ??
      (window as Window & { webkitSpeechRecognition?: SpeechRecognitionConstructor }).webkitSpeechRecognition;

    if (!Recognition) {
      setNotice("Voice input is not supported here. Type the object name instead.");
      return;
    }

    recognitionRef.current?.stop();
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      setQuery(transcript);
      setIsListening(false);
      addHistory("voice", "Voice request", transcript);
      searchMemory(transcript);
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => {
      setIsListening(false);
      setNotice("I could not hear that. Please try again.");
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    setNotice("Listening… say an object name such as “bottle”.");
    recognition.start();
  };

  const clearLocalData = () => {
    window.localStorage.removeItem(HISTORY_KEY);
    window.localStorage.removeItem("sightsync-memory-v2");
    setMemory([]);
    setHistory([]);
    setTargetItem(null);
    setNavigationObject(null);
    setScene(emptyScene);
    setNotice("Local Memory and History cleared.");
  };

  const navigateTo = async (next: Screen) => {
    if (next !== "understand") await closeCamera();
    setScreen(next);
    setNotice("");
  };

  return (
    <main className="min-h-dvh bg-ink px-3 py-3 text-foreground sm:px-8 sm:py-8">
      <div className="ss-app-shell relative mx-auto flex min-h-[calc(100dvh-1.5rem)] w-full max-w-[430px] flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-panel shadow-2xl sm:min-h-[840px] sm:rounded-3xl">
        <div className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-cyan/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-64 rounded-full bg-violet/20 blur-3xl" />

        <header className="relative border-b border-white/10 bg-white/[0.03] px-5 pb-4 pt-5">
          <div className="flex items-center justify-between">
            <button
              className="flex min-h-11 items-center gap-2.5 text-left"
              onClick={() => void navigateTo("home")}
              aria-label="Go to SightSync home"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-cyan/15 text-cyan ring-1 ring-cyan/30">
                <Eye className="size-5" />
              </span>
              <span>
                <span className="block text-lg font-semibold leading-none tracking-tight">SightSync</span>
                <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">Visual companion</span>
              </span>
            </button>
            <span className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground">
              <span className="ss-pulse size-1.5 rounded-full bg-cyan" />
              <span className="text-cyan">Live</span>
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <StatusPill color="cyan" label={visionLoading ? "Vision Loading" : visionReady ? "Vision Ready" : "Vision Setup"} />
            <StatusPill color="azure" label={cameraActive ? "Camera Live" : "Camera Ready"} />
            <StatusPill color="violet" label={!voiceEnabled ? "Voice Off" : voiceReady ? "Voice Ready" : "Voice Setup"} />
          </div>
        </header>

        <section className="relative flex-1 overflow-y-auto pb-3">
          {screen === "home" && (
            <HomeScreen
              memoryCount={memory.length}
              onStart={() => {
                setScreen("understand");
                setAutoOpenCamera(true);
              }}
              onVoice={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);

                if (!next) {
                  void stopSpeaking();
                  setVoiceReady(false);
                  setNotice("Voice guidance paused.");
                  return;
                }

                void checkVoiceAvailability().then(async (available) => {
                  setVoiceReady(available);

                  if (available) {
                    setNotice("Voice guidance enabled. Testing the speaker…");
                    await testVoice();
                    setNotice("Voice guidance enabled.");
                  } else {
                    setNotice("No English voice is installed. Opening Android voice settings.");
                    await installVoiceData();
                  }
                });
              }}
              onNavigate={navigateTo}
              voiceEnabled={voiceEnabled}
            />
          )}

          {screen === "understand" && (
            <UnderstandScreen
              videoRef={videoRef}
              cameraActive={cameraActive}
              cameraError={cameraError}
              isScanning={isScanning}
              visionReady={visionReady}
              voiceEnabled={voiceEnabled}
              voiceReady={voiceReady}
              scene={scene}
              notice={notice}
              selectedObjectId={selectedObjectId}
              onSelectObject={setSelectedObjectId}
              onStartCamera={openCamera}
              onStopCamera={closeCamera}
              onScan={analyzeScene}
              onSpeak={() => {
                const text =
                  scene.objects.length > 0 || scene.hazards.length > 0
                    ? scene.hazards[0]
                      ? `${scene.hazards[0]}. ${scene.guidance}`
                      : scene.guidance
                    : "SightSync voice is working. I am ready to describe the scene.";
                speak(text);
              }}
              onRemember={rememberSelectedObject}
              targetItem={targetItem}
              navigationObject={navigationObject}
              onFindTarget={scanForTarget}
              onGuide={startNavigation}
            />
          )}

          {screen === "find" && (
            <FindScreen
              memory={memory}
              query={query}
              setQuery={setQuery}
              targetItem={targetItem}
              isListening={isListening}
              onListen={startListening}
              onSearch={() => searchMemory()}
              onFind={findTarget}
            />
          )}

          {screen === "navigate" && (
            <NavigateScreen
              target={navigationObject}
              paused={navPaused}
              onRepeat={() => {
                if (navigationObject) speak(navigationSummary(navigationObject));
              }}
              onPause={() => {
                setNavPaused((value) => !value);
                setNotice(navPaused ? "Guidance resumed." : "Guidance paused.");
              }}
              onEnd={() => {
                addHistory("navigation", "Guidance ended", "The guidance session was ended by the user.");
                setNavPaused(false);
                setScreen("home");
                setNotice("Guidance session ended.");
              }}
            />
          )}

          {screen === "memory" && (
            <MemoryScreen
              memory={memory}
              query={query}
              setQuery={setQuery}
              targetItem={targetItem}
              isListening={isListening}
              onListen={startListening}
              onSearch={() => searchMemory()}
              onFind={findTarget}
              onClear={clearLocalData}
            />
          )}

          {screen === "history" && <HistoryScreen history={history} />}
        </section>

        {notice && screen !== "home" && (
          <div className="mx-5 mb-2 flex items-start gap-2 rounded-xl border border-cyan/20 bg-cyan/10 px-3 py-2 text-xs text-cyan">
            <Sparkles className="mt-0.5 size-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <nav className="relative border-t border-white/10 bg-ink/60 px-1.5 pb-2 pt-1.5 backdrop-blur-xl" aria-label="Primary navigation">
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-white/[0.03] p-1.5">
            {navItems.map(({ id, label, icon: Icon }) => (
              <Button
                key={id}
                variant="ghost"
                onClick={() => void navigateTo(id)}
                aria-current={screen === id ? "page" : undefined}
                className={`min-h-14 flex-col gap-1 rounded-xl px-1 py-2.5 text-[10px] font-medium ${
                  screen === id
                    ? "bg-cyan/15 text-cyan hover:bg-cyan/20 hover:text-cyan"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                }`}
              >
                <Icon className="size-4" />
                <span>{label}</span>
              </Button>
            ))}
          </div>
        </nav>
      </div>
    </main>
  );
}

function StatusPill({ color, label }: { color: "cyan" | "azure" | "violet"; label: string }) {
  const styles =
    color === "cyan"
      ? "bg-cyan/10 text-cyan ring-cyan/25"
      : color === "azure"
        ? "bg-azure/10 text-azure ring-azure/25"
        : "bg-violet/10 text-violet ring-violet/25";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${styles}`}>
      <span className={`ss-pulse size-1.5 rounded-full ${color === "cyan" ? "bg-cyan" : color === "azure" ? "bg-azure" : "bg-violet"}`} />
      {label}
    </span>
  );
}

function HomeScreen({
  memoryCount,
  onStart,
  onVoice,
  onNavigate,
  voiceEnabled,
}: {
  memoryCount: number;
  onStart: () => void;
  onVoice: () => void;
  onNavigate: (screen: Screen) => void;
  voiceEnabled: boolean;
}) {
  return (
    <div className="ss-enter px-5 py-6">
      <div className="pt-4">
        <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-cyan">See less. Understand more.</div>
        <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight">Understand the world around you.</h1>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Use the camera to identify everyday objects, remember where they were seen, find them again and receive short voice guidance.
        </p>
      </div>

      <Button onClick={onStart} className="mt-7 h-14 w-full rounded-2xl bg-cyan text-base font-semibold text-ink hover:bg-cyan/90">
        <Camera />
        START ASSIST
        <ArrowRight className="ml-auto" />
      </Button>

      <Button onClick={onVoice} variant="ghost" className="mt-2 h-11 w-full rounded-xl bg-white/5 text-foreground ring-1 ring-white/10 hover:bg-white/10">
        <Volume2 />
        VOICE {voiceEnabled ? "ON" : "OFF"}
      </Button>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <QuickAction icon={Eye} label="Understand" onClick={() => onNavigate("understand")} />
        <QuickAction icon={Search} label="Find object" onClick={() => onNavigate("find")} />
        <QuickAction icon={Brain} label={`Memory · ${memoryCount}`} onClick={() => onNavigate("memory")} />
        <QuickAction icon={Clock3} label="History" onClick={() => onNavigate("history")} />
      </div>

      <div className="mt-5 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
        <div className="flex items-center gap-2 text-cyan">
          <Sparkles className="size-4" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em]">How it works</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] text-muted-foreground">
          <Step number="01" label="Scan" />
          <Step number="02" label="Understand" />
          <Step number="03" label="Guide" />
        </div>
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, onClick }: { icon: typeof Eye; label: string; onClick: () => void }) {
  return (
    <Button onClick={onClick} variant="ghost" className="h-16 justify-start rounded-xl bg-white/[0.03] text-sm text-foreground ring-1 ring-white/10 hover:bg-white/[0.08]">
      <Icon className="size-4 text-cyan" />
      {label}
      <ChevronRight className="ml-auto size-4 text-muted-foreground" />
    </Button>
  );
}

function Step({ number, label }: { number: string; label: string }) {
  return (
    <div className="rounded-xl bg-white/5 px-2 py-3 ring-1 ring-white/10">
      <div className="font-mono text-[10px] text-cyan">{number}</div>
      <div className="mt-1 font-medium text-foreground">{label}</div>
    </div>
  );
}

function UnderstandScreen({
  videoRef,
  cameraActive,
  cameraError,
  isScanning,
  visionReady,
  voiceEnabled,
  voiceReady,
  scene,
  notice,
  selectedObjectId,
  onSelectObject,
  onStartCamera,
  onStopCamera,
  onScan,
  onSpeak,
  onRemember,
  targetItem,
  navigationObject,
  onFindTarget,
  onGuide,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  cameraActive: boolean;
  cameraError: string;
  isScanning: boolean;
  visionReady: boolean;
  voiceEnabled: boolean;
  voiceReady: boolean;
  scene: SceneAnalysis;
  notice: string;
  selectedObjectId: string | null;
  onSelectObject: (id: string) => void;
  onStartCamera: () => void | Promise<boolean>;
  onStopCamera: () => void | Promise<void>;
  onScan: () => void | Promise<void>;
  onSpeak: () => void;
  onRemember: () => void;
  targetItem: MemoryItem | null;
  navigationObject: DetectedObject | null;
  onFindTarget: () => void | Promise<void>;
  onGuide: () => void;
}) {
  return (
    <div className="ss-enter px-5 py-5">
      <ScreenHeading eyebrow="Live scene" title="Understand" description="Point the camera at your surroundings and analyze the current view." icon={Eye} />

      <div className="relative mt-5 overflow-hidden rounded-2xl bg-black ring-1 ring-cyan/25">
        <video ref={videoRef} autoPlay playsInline muted className={`block aspect-[4/3] h-auto w-full object-cover ${cameraActive ? "opacity-100" : "opacity-0"}`} />

        {!cameraActive && (
          <div className="absolute inset-0 grid place-items-center bg-ink/95">
            <div className="text-center">
              <Camera className="mx-auto size-12 text-cyan/70" />
              <p className="mt-3 text-sm font-medium">Camera is off</p>
              <p className="mt-1 text-xs text-muted-foreground">Open the camera to see the live scene.</p>
            </div>
          </div>
        )}

        {cameraActive && (
          <>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/15" />
            <span className="absolute left-3 top-3 z-10 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.15em] text-cyan ring-1 ring-cyan/30">Live camera</span>
            {isScanning && <span className="ss-sweep pointer-events-none absolute inset-x-0 top-0 z-10 h-10 bg-gradient-to-b from-cyan/40 to-transparent" />}
            <span className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-cyan">{isScanning ? "Analyzing" : "Camera ready"}</span>
            <div className="absolute right-3 top-3 z-10 flex gap-1.5">
              <span className={`rounded-full bg-black/60 px-2 py-1 font-mono text-[9px] uppercase tracking-wider ring-1 ${visionReady ? "text-cyan ring-cyan/20" : "text-muted-foreground ring-white/10"}`}>Vision</span>
              <span className={`rounded-full bg-black/60 px-2 py-1 font-mono text-[9px] uppercase tracking-wider ring-1 ${voiceReady ? "text-violet ring-violet/20" : "text-muted-foreground ring-white/10"}`}>Voice</span>
            </div>
          </>
        )}
      </div>

      {cameraError && <p className="mt-2 text-xs leading-relaxed text-alert">{cameraError}</p>}

      {targetItem && (
        <div className="mt-4 rounded-2xl bg-violet/10 p-4 ring-1 ring-violet/25">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-violet">Find object</div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{targetItem.item}</h2>
              <p className="mt-1 text-xs text-muted-foreground">Scan the current view to locate it.</p>
            </div>
            <Button onClick={onFindTarget} disabled={isScanning} className="h-10 rounded-xl bg-violet px-4 text-ink hover:bg-violet/90">{isScanning ? "SCANNING" : "FIND"}</Button>
          </div>
          {navigationObject && (
            <div className="mt-3 rounded-xl bg-white/5 px-3 py-2.5 text-sm text-foreground ring-1 ring-white/10">
              {navigationObject.label} detected {objectPositionText(navigationObject)}.
            </div>
          )}
          {navigationObject && (
            <Button onClick={onGuide} className="mt-2 h-11 w-full rounded-xl bg-cyan text-ink hover:bg-cyan/90">
              <MapPin />
              GUIDE ME
            </Button>
          )}
        </div>
      )}

      <div className="mt-4 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan">Scene result</span>
          <span className="text-[10px] text-muted-foreground">{readableModelConfidence(scene.modelConfidence)}</span>
        </div>
        <h2 className="mt-3 text-2xl font-semibold">{scene.title}</h2>
        <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          <span className="rounded-full bg-white/5 px-2.5 py-1 ring-1 ring-white/10">{scene.objects.length} objects</span>
          <span className="rounded-full bg-white/5 px-2.5 py-1 ring-1 ring-white/10">{scene.hazards.length} alerts</span>
          {scene.capturedAt && <span className="rounded-full bg-white/5 px-2.5 py-1 ring-1 ring-white/10">{formatTime(scene.capturedAt)}</span>}
        </div>

        {scene.objects.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {scene.objects.map((object) => (
              <button
                key={object.id}
                onClick={() => onSelectObject(object.id)}
                className={`rounded-lg px-3 py-2 text-sm ring-1 transition ${
                  selectedObjectId === object.id
                    ? "bg-cyan/15 text-cyan ring-cyan/30"
                    : "bg-white/5 text-foreground ring-white/10 hover:bg-white/10"
                }`}
              >
                {object.label}
                <span className="ml-2 font-mono text-[9px] opacity-70">{Math.round(object.score * 100)}%</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No object detections yet. Analyze the current camera frame.</p>
        )}

        {scene.hazards.length > 0 ? (
          <div className="mt-4 space-y-2">
            {scene.hazards.map((hazard) => (
              <div key={hazard} className="flex items-start gap-2.5 rounded-xl bg-alert/10 px-3.5 py-3 text-alert ring-1 ring-alert/25">
                <CircleAlert className="mt-0.5 size-5 shrink-0" />
                <span className="text-sm font-medium">{hazard}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-success/10 px-3.5 py-3 text-sm text-success ring-1 ring-success/20">
            No potential obstacle was flagged by the current object detector.
          </div>
        )}

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{notice || scene.guidance}</p>
      </div>

      {(!visionReady || (voiceEnabled && !voiceReady)) && (
        <div className="mt-3 rounded-xl bg-violet/10 px-3.5 py-3 text-xs text-violet ring-1 ring-violet/20">
          {!visionReady && <div>Vision engine is still preparing. The first model download requires internet access.</div>}
          {!voiceReady && <div className={!visionReady ? "mt-1" : ""}>Voice is not ready yet. Install/enable the Android speech engine, then use SPEAK again.</div>}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button onClick={cameraActive ? onStopCamera : onStartCamera} variant="ghost" className="h-12 rounded-xl bg-white/5 text-foreground ring-1 ring-white/10 hover:bg-white/10">
          <Camera />
          {cameraActive ? "STOP CAMERA" : "OPEN CAMERA"}
        </Button>
        <Button onClick={onScan} disabled={isScanning} className="h-12 rounded-xl bg-cyan text-ink hover:bg-cyan/90">
          <Sparkles />
          {isScanning ? "ANALYZING…" : "ANALYZE SCENE"}
        </Button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button onClick={onSpeak} variant="ghost" className="h-12 rounded-xl bg-white/5 text-foreground ring-1 ring-white/10 hover:bg-white/10">
          <Volume2 /> SPEAK
        </Button>
        <Button onClick={onRemember} disabled={!selectedObjectId} variant="ghost" className="h-12 rounded-xl bg-white/5 text-foreground ring-1 ring-white/10 hover:bg-white/10 disabled:opacity-40">
          <Brain /> REMEMBER
        </Button>
      </div>
    </div>
  );
}

function FindScreen({
  memory,
  query,
  setQuery,
  targetItem,
  isListening,
  onListen,
  onSearch,
  onFind,
}: {
  memory: MemoryItem[];
  query: string;
  setQuery: (value: string) => void;
  targetItem: MemoryItem | null;
  isListening: boolean;
  onListen: () => void;
  onSearch: () => void;
  onFind: (item: MemoryItem) => void;
}) {
  return (
    <div className="ss-enter px-5 py-5">
      <ScreenHeading eyebrow="Object finder" title="Find" description="Choose something you remembered and scan the current view for it." icon={Search} />

      <div className="mt-5 flex gap-2">
        <input
          aria-label="Search memory"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onSearch();
          }}
          placeholder="Where is my bottle?"
          className="h-12 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-cyan"
        />
        <Button onClick={onListen} size="icon" aria-label="Use voice search" className={`size-12 rounded-xl ${isListening ? "bg-violet text-ink" : "bg-white/5 text-foreground ring-1 ring-white/10 hover:bg-white/10"}`}>
          <Mic className={isListening ? "ss-pulse" : ""} />
        </Button>
        <Button onClick={onSearch} size="icon" aria-label="Search memory" className="size-12 rounded-xl bg-cyan text-ink hover:bg-cyan/90">
          <Search />
        </Button>
      </div>

      {memory.length === 0 ? (
        <div className="mt-5 rounded-2xl bg-white/[0.03] p-5 text-center ring-1 ring-white/10">
          <Brain className="mx-auto size-8 text-cyan/70" />
          <p className="mt-3 text-sm font-medium">Nothing remembered yet</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Analyze a scene, select an object, then press Remember.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {memory.map((item) => (
            <button
              key={item.id}
              onClick={() => onFind(item)}
              className={`flex w-full items-center gap-3 rounded-xl p-3.5 text-left ring-1 transition ${targetItem?.id === item.id ? "bg-cyan/10 ring-cyan/25" : "bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]"}`}
            >
              <span className="grid size-10 place-items-center rounded-xl bg-white/5 text-cyan ring-1 ring-white/10"><MapPin className="size-5" /></span>
              <span>
                <span className="block text-sm font-medium">{item.item}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Last seen {item.position} · {item.place}</span>
              </span>
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NavigateScreen({ target, paused, onRepeat, onPause, onEnd }: { target: DetectedObject | null; paused: boolean; onRepeat: () => void; onPause: () => void; onEnd: () => void }) {
  const steps = target ? buildNavigationSteps(target) : ["Find an object before starting guidance."];

  return (
    <div className="ss-enter px-5 py-5">
      <ScreenHeading eyebrow="Object guidance" title="Navigate" description="Follow one short instruction at a time and keep the target in view." icon={MapPin} />

      <div className="mt-5 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Target</span>
          <span className="text-[10px] text-cyan">Camera-based guidance</span>
        </div>

        <h2 className="mt-3 text-2xl font-semibold">{target?.label ?? "No target"}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{target ? navigationSummary(target) : "Return to Find and scan for an object."}</p>

        <div className="mt-5 space-y-2">
          {steps.map((step, index) => (
            <div key={step} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-3 ring-1 ring-white/10">
              <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${index === 0 ? "bg-cyan text-ink" : "bg-white/5 text-muted-foreground"}`}>
                {index + 1}
              </span>
              <span className="text-sm leading-relaxed">{step}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-3 rounded-xl bg-azure/10 px-3.5 py-3 text-azure ring-1 ring-azure/25">
          <ArrowRight className="size-5 shrink-0" />
          <span className="text-sm font-medium">{paused ? "Guidance paused" : target ? navigationSummary(target) : "Waiting for a target"}</span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button onClick={onRepeat} variant="ghost" className="h-11 rounded-xl bg-white/5 text-xs text-foreground ring-1 ring-white/10 hover:bg-white/10"><Repeat2 /> Repeat</Button>
          <Button onClick={onPause} variant="ghost" className="h-11 rounded-xl bg-white/5 text-xs text-foreground ring-1 ring-white/10 hover:bg-white/10">{paused ? <Play /> : <Pause />}{paused ? "Resume" : "Pause"}</Button>
          <Button onClick={onEnd} variant="ghost" className="h-11 rounded-xl bg-white/5 text-xs text-alert ring-1 ring-white/10 hover:bg-alert/10"><Square /> End</Button>
        </div>
      </div>
    </div>
  );
}

function MemoryScreen({ memory, query, setQuery, targetItem, isListening, onListen, onSearch, onFind, onClear }: { memory: MemoryItem[]; query: string; setQuery: (value: string) => void; targetItem: MemoryItem | null; isListening: boolean; onListen: () => void; onSearch: () => void; onFind: (item: MemoryItem) => void; onClear: () => void }) {
  return (
    <div className="ss-enter px-5 py-5">
      <ScreenHeading eyebrow="Saved surroundings" title="Memory" description="Objects you explicitly remember stay on this device." icon={Brain} />

      <div className="mt-5 flex gap-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") onSearch(); }} placeholder="Where is my bottle?" className="h-12 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-cyan" />
        <Button onClick={onListen} size="icon" className={`size-12 rounded-xl ${isListening ? "bg-violet text-ink" : "bg-white/5 text-foreground ring-1 ring-white/10"}`}><Mic /></Button>
        <Button onClick={onSearch} size="icon" className="size-12 rounded-xl bg-cyan text-ink"><Search /></Button>
      </div>

      {memory.length === 0 ? (
        <div className="mt-5 rounded-2xl bg-white/[0.03] p-5 text-center ring-1 ring-white/10">
          <Brain className="mx-auto size-8 text-cyan/70" />
          <p className="mt-3 text-sm font-medium">Memory is empty</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Your saved objects will appear here after you remember them.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {memory.map((item) => (
            <button key={item.id} onClick={() => onFind(item)} className={`flex w-full items-center gap-3 rounded-xl p-3.5 text-left ring-1 ${targetItem?.id === item.id ? "bg-cyan/10 ring-cyan/25" : "bg-white/[0.03] ring-white/10"}`}>
              <span className="grid size-10 place-items-center rounded-xl bg-white/5 text-cyan ring-1 ring-white/10"><Brain className="size-5" /></span>
              <span className="min-w-0"><span className="block text-sm font-medium">{item.item}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">Last seen {item.position} · {item.place}</span></span>
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}

      <Button onClick={onClear} variant="ghost" className="mt-4 h-10 w-full rounded-xl text-xs text-muted-foreground ring-1 ring-white/10 hover:bg-white/5">CLEAR LOCAL MEMORY & HISTORY</Button>
    </div>
  );
}

function HistoryScreen({ history }: { history: HistoryEntry[] }) {
  const icons: Record<HistoryKind, typeof Eye> = { scan: Camera, hazard: CircleAlert, search: Search, navigation: MapPin, voice: Volume2, memory: Brain };

  return (
    <div className="ss-enter px-5 py-5">
      <ScreenHeading eyebrow="Activity log" title="History" description="Recent scene analysis, memory, search, guidance and voice activity." icon={Clock3} />
      {history.length === 0 ? (
        <div className="mt-5 rounded-2xl bg-white/[0.03] p-5 text-center ring-1 ring-white/10"><Clock3 className="mx-auto size-8 text-cyan/70" /><p className="mt-3 text-sm font-medium">No activity yet</p></div>
      ) : (
        <div className="mt-5 space-y-0">
          {history.map((entry, index) => {
            const Icon = icons[entry.kind];
            return (
              <div key={entry.id} className="relative flex gap-3 pb-5">
                <div className="relative flex flex-col items-center">
                  <span className={`relative z-10 grid size-9 place-items-center rounded-xl ${entry.kind === "hazard" ? "bg-alert/15 text-alert ring-1 ring-alert/25" : "bg-cyan/10 text-cyan ring-1 ring-cyan/20"}`}><Icon className="size-4" /></span>
                  {index < history.length - 1 && <span className="absolute top-9 h-full w-px bg-white/10" />}
                </div>
                <div className="min-w-0 pt-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-sm font-medium">{entry.title}</span><span className="font-mono text-[10px] text-muted-foreground">{formatTime(entry.time)}</span></div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{entry.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ScreenHeading({ eyebrow, title, description, icon: Icon }: { eyebrow: string; title: string; description: string; icon: typeof Eye }) {
  return (
    <div>
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan"><Icon className="size-4" />{eyebrow}</div>
      <div className="mt-3 flex items-start gap-3">
        <button onClick={() => window.history.back()} className="mt-1 grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-muted-foreground ring-1 ring-white/10 sm:hidden" aria-label="Go back"><ArrowLeft className="size-4" /></button>
        <div><h1 className="text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p></div>
      </div>
    </div>
  );
}
