import * as Clipboard from "expo-clipboard";
import { readText } from "@tauri-apps/plugin-clipboard-manager";

import { isTauri, readClipboardText } from "./clipboard";

jest.mock("expo-clipboard", () => ({
  getStringAsync: jest.fn(),
}));

jest.mock("@tauri-apps/plugin-clipboard-manager", () => ({
  readText: jest.fn(),
}));

const expoMock = Clipboard.getStringAsync as jest.Mock;
const tauriMock = readText as jest.Mock;

const globalScope = globalThis as { window?: unknown };

afterEach(() => {
  delete globalScope.window;
  expoMock.mockReset();
  tauriMock.mockReset();
});

describe("isTauri", () => {
  it("retourne false hors webview desktop", () => {
    expect(isTauri()).toBe(false);
  });

  it("retourne true quand __TAURI_INTERNALS__ est présent", () => {
    globalScope.window = { __TAURI_INTERNALS__: {} };

    expect(isTauri()).toBe(true);
  });

  it("retourne false si window existe sans internal Tauri", () => {
    globalScope.window = {};

    expect(isTauri()).toBe(false);
  });
});

describe("readClipboardText", () => {
  it("utilise expo-clipboard hors Tauri", async () => {
    expoMock.mockResolvedValue("{\"tricks\":[]}");

    await expect(readClipboardText()).resolves.toBe("{\"tricks\":[]}");
    expect(expoMock).toHaveBeenCalledTimes(1);
    expect(tauriMock).not.toHaveBeenCalled();
  });

  it("utilise le plugin natif Tauri dans la webview desktop", async () => {
    globalScope.window = { __TAURI_INTERNALS__: {} };
    tauriMock.mockResolvedValue("{\"tricks\":[]}");

    await expect(readClipboardText()).resolves.toBe("{\"tricks\":[]}");
    expect(tauriMock).toHaveBeenCalledTimes(1);
    expect(expoMock).not.toHaveBeenCalled();
  });

  it("propage les erreurs de lecture natives", async () => {
    globalScope.window = { __TAURI_INTERNALS__: {} };
    tauriMock.mockRejectedValue(new Error("presse-papiers indisponible"));

    await expect(readClipboardText()).rejects.toThrow("presse-papiers indisponible");
  });
});
