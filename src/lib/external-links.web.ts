import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Linking } from "react-native";

/**
 * Ouvre une URL dans l'application système par défaut.
 *
 * Dans la WebView Tauri, `Linking.openURL` peut tenter d'ouvrir une nouvelle
 * fenêtre interne au lieu du navigateur de l'utilisateur. Le plugin natif
 * contourne ce comportement ; un navigateur classique garde `Linking`.
 */
export async function openExternal(url: string): Promise<void> {
  if (isTauri()) {
    await openUrl(url);
    return;
  }

  await Linking.openURL(url);
}
