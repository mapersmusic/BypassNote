import { Linking } from "react-native";

/** Ouvre une URL avec l'application système par défaut sur mobile. */
export async function openExternal(url: string): Promise<void> {
  await Linking.openURL(url);
}
