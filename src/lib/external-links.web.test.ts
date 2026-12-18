import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Linking } from "react-native";

import { openExternal } from "./external-links.web";

jest.mock("@tauri-apps/api/core", () => ({
  isTauri: jest.fn(),
}));

jest.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: jest.fn(),
}));

const isTauriMock = isTauri as jest.MockedFunction<typeof isTauri>;
const openUrlMock = openUrl as jest.MockedFunction<typeof openUrl>;

describe("openExternal sur le web", () => {
  let openURLMock: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    openURLMock = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    openUrlMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("utilise le plugin natif pour ouvrir une vidéo dans Tauri", async () => {
    isTauriMock.mockReturnValue(true);
    const url = "https://youtu.be/abc123?t=30";

    await openExternal(url);

    expect(openUrlMock).toHaveBeenCalledWith(url);
    expect(openURLMock).not.toHaveBeenCalled();
  });

  it("conserve Linking dans un navigateur web", async () => {
    isTauriMock.mockReturnValue(false);
    const url = "https://example.com/source";

    await openExternal(url);

    expect(openURLMock).toHaveBeenCalledWith(url);
    expect(openUrlMock).not.toHaveBeenCalled();
  });
});
