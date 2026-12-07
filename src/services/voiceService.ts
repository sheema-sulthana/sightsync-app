import { Capacitor } from "@capacitor/core";

let lastSpeech = "";

function isClient(): boolean {
  return typeof window !== "undefined";
}

function isNative(): boolean {
  return isClient() && Capacitor.isNativePlatform();
}

/**
 * Browser speech fallback.
 */
function browserSpeak(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    volume?: number;
    lang?: string;
  },
): boolean {
  if (!isClient() || !("speechSynthesis" in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = options?.lang ?? "en-US";
    utterance.rate = options?.rate ?? 0.95;
    utterance.pitch = options?.pitch ?? 1;
    utterance.volume = options?.volume ?? 1;

    window.speechSynthesis.speak(utterance);

    return true;
  } catch (error) {
    console.error("[SightSync TTS] Browser speech failed:", error);
    return false;
  }
}

/**
 * Load native TTS only after the application is running
 * inside the Android WebView.
 *
 * The plugin import is intentionally hidden from SSR.
 */
async function getNativeTTS(): Promise<any | null> {
  if (!isNative()) {
    return null;
  }

  try {
    // IMPORTANT:
    // This module must never be evaluated during SSR.
    const loader = new Function(
      "return import('@capacitor-community/text-to-speech')",
    );

    const module = await loader();

    return module.TextToSpeech ?? null;
  } catch (error) {
    console.error("[SightSync TTS] Native plugin load failed:", error);
    return null;
  }
}

/**
 * Speak text.
 */
export async function speakText(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    volume?: number;
    lang?: string;
  },
): Promise<boolean> {
  const cleanText = text?.trim();

  if (!cleanText) {
    return false;
  }

  lastSpeech = cleanText;

  // Never execute speech logic during SSR.
  if (!isClient()) {
    return false;
  }

  try {
    // Android / Capacitor
    if (isNative()) {
      const tts = await getNativeTTS();

      if (tts) {
        await tts.speak({
          text: cleanText,
          lang: options?.lang ?? "en-US",
          rate: options?.rate ?? 0.95,
          pitch: options?.pitch ?? 1,
          volume: options?.volume ?? 1,
          category: "ambient",
          queueStrategy: 0,
        });

        console.log("[SightSync TTS] Native speech:", cleanText);

        return true;
      }

      console.warn(
        "[SightSync TTS] Native plugin unavailable. Using browser speech.",
      );
    }

    // Browser fallback
    return browserSpeak(cleanText, options);
  } catch (error) {
    console.error("[SightSync TTS] Speech failed:", error);

    return browserSpeak(cleanText, options);
  }
}

/**
 * Stop current speech.
 */
export async function stopSpeaking(): Promise<void> {
  if (!isClient()) {
    return;
  }

  try {
    if (isNative()) {
      const tts = await getNativeTTS();

      if (tts) {
        await tts.stop();
      }
    }
  } catch (error) {
    console.error("[SightSync TTS] Native stop failed:", error);
  }

  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch (error) {
    console.error("[SightSync TTS] Browser stop failed:", error);
  }
}

/**
 * Repeat the last spoken message.
 */
export async function repeatLastSpeech(): Promise<boolean> {
  if (!lastSpeech) {
    return false;
  }

  return speakText(lastSpeech);
}

/**
 * Test TTS.
 */
export async function testVoice(): Promise<boolean> {
  return speakText(
    "SightSync voice guidance is working. I am ready to assist you.",
  );
}

/**
 * Check whether voice output is available.
 */
export async function checkVoiceAvailability(): Promise<boolean> {
  if (!isClient()) {
    return false;
  }

  try {
    if (isNative()) {
      const tts = await getNativeTTS();

      if (!tts) {
        return "speechSynthesis" in window;
      }

      if (typeof tts.isLanguageSupported === "function") {
        try {
          const result = await tts.isLanguageSupported({
            lang: "en-US",
          });

          return Boolean(result?.supported);
        } catch {
          // Continue because some Android TTS engines
          // do not reliably expose this method.
        }
      }

      return true;
    }

    return "speechSynthesis" in window;
  } catch (error) {
    console.error(
      "[SightSync TTS] Availability check failed:",
      error,
    );

    return false;
  }
}

/**
 * Open Android's voice-data installation screen.
 */
export async function installVoiceData(): Promise<boolean> {
  if (!isClient() || !isNative()) {
    return false;
  }

  try {
    const tts = await getNativeTTS();

    if (!tts || typeof tts.openInstall !== "function") {
      return false;
    }

    await tts.openInstall();

    return true;
  } catch (error) {
    console.error(
      "[SightSync TTS] Voice-data installation failed:",
      error,
    );

    return false;
  }
}
