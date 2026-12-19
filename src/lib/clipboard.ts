import * as Clipboard from "expo-clipboard";
import { readText } from "@tauri-apps/plugin-clipboard-manager";

/**
 * Accès au presse-papiers multi-environnements.
 *
 * Sur desktop Tauri (WebView2 / WebKit), l'API web `navigator.clipboard` est
 * bloquée par les permissions de la webview : on passe donc par le plugin
 * natif Tauri, qui lit le presse-papiers depuis le backend Rust. Sur web et
 * mobile, `expo-clipboard` utilise l'API Clipboard du navigateur / du système.
 */

/** Vrai quand l'app tourne dans une webview Tauri (desktop). */
export function isTauri(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
  );
}

/** Lit le texte actuellement dans le presse-papiers. */
export async function readClipboardText(): Promise<string> {
  if (isTauri()) {
    return readText();
  }

  return Clipboard.getStringAsync();
}
