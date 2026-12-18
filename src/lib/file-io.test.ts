import { Platform } from "react-native";
import { getDocumentAsync } from "expo-document-picker";

import { encode, STANDARD_VERSION, type BpnoteState } from "./codec";
import { pickImportFiles, shareJson } from "./file-io";
import { serializeJson } from "./json-codec";

const mockFileBytes = new Map<string, Uint8Array>();
const mockFileTexts = new Map<string, string>();
const mockFileWrites = new Map<string, Uint8Array | string>();

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(),
}));

jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    exists = false;

    constructor(...segments: string[]) {
      this.uri = segments.join("/");
    }

    bytes() {
      const bytes = mockFileBytes.get(this.uri);

      if (!bytes) {
        return Promise.reject(new Error(`Fichier introuvable : ${this.uri}`));
      }

      return Promise.resolve(new Uint8Array(bytes));
    }

    text() {
      const text = mockFileTexts.get(this.uri);

      if (text === undefined) {
        return Promise.reject(new Error(`Fichier introuvable : ${this.uri}`));
      }

      return Promise.resolve(text);
    }

    create() {
      this.exists = true;
    }

    write(content: Uint8Array | string) {
      mockFileWrites.set(this.uri, content);
    }

    delete() {
      this.exists = false;
    }
  }

  return { File, Paths: { cache: "cache" } };
});

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(),
}));

const getDocumentMock = getDocumentAsync as jest.Mock;

const EMPTY: BpnoteState = {
  version: { major: 0, minor: 1 },
  tricks: [],
  musicGenres: [],
  musicParts: [],
  artists: [],
  sources: [],
  trickMetadatas: [],
  author: "",
};

const FIRST: BpnoteState = {
  ...EMPTY,
  tricks: [{ id: 1, description: "Trick A" }],
  sources: [{ id: 1, type: 2, data: "abc123", title: "Source A", bpm: 120 }],
};

const SECOND: BpnoteState = {
  ...EMPTY,
  tricks: [{ id: 2, description: "Trick B" }],
  musicGenres: [{ id: 1, name: "Genre B" }],
  artists: [{ id: 1, name: "Artiste B" }],
};

/** État JSON-compatible : la source porte une Key, requis par le standard. */
const JSON_STATE: BpnoteState = {
  ...EMPTY,
  tricks: [{ id: 3, description: "Trick JSON" }],
  sources: [
    {
      id: 2,
      type: 2,
      data: "abc123",
      title: "Source JSON",
      key: { tonic: 9, mode: 5 },
      bpm: 128,
    },
  ],
};

describe("pickImportFiles", () => {
  beforeEach(() => {
    getDocumentMock.mockReset();
    mockFileBytes.clear();
    mockFileTexts.clear();
    mockFileWrites.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("fusionne plusieurs fichiers .bpnote et ignore les autres extensions", async () => {
    mockFileBytes.set("file:///a.bpnote", encode(FIRST));
    mockFileBytes.set("file:///b.bpnote", encode(SECOND));
    getDocumentMock.mockResolvedValue({
      canceled: false,
      assets: [
        { name: "a.bpnote", uri: "file:///a.bpnote" },
        { name: "notes.txt", uri: "file:///notes.txt" },
        { name: "b.bpnote", uri: "file:///b.bpnote" },
      ],
    });

    const { files, merged } = await pickImportFiles(EMPTY);

    expect(files).toEqual(["a.bpnote", "b.bpnote"]);
    expect(merged.version).toEqual(STANDARD_VERSION);
    expect(merged.tricks).toEqual([
      { id: 1, description: "Trick A" },
      { id: 2, description: "Trick B" },
    ]);
    expect(merged.sources).toHaveLength(1);
    expect(merged.sources[0]).toMatchObject(FIRST.sources[0]);
    expect(merged.musicGenres).toEqual(SECOND.musicGenres);
    expect(merged.artists).toEqual(SECOND.artists);
    expect(mockFileBytes.get("file:///notes.txt")).toBeUndefined();
  });

  it("importe un fichier .json aux côtés des .bpnote", async () => {
    mockFileBytes.set("file:///a.bpnote", encode(FIRST));
    mockFileTexts.set("file:///b.json", serializeJson(JSON_STATE));
    getDocumentMock.mockResolvedValue({
      canceled: false,
      assets: [
        { name: "a.bpnote", uri: "file:///a.bpnote" },
        { name: "b.json", uri: "file:///b.json" },
      ],
    });

    const { files, merged } = await pickImportFiles(EMPTY);

    expect(files).toEqual(["a.bpnote", "b.json"]);
    expect(merged.tricks).toEqual([
      { id: 1, description: "Trick A" },
      { id: 3, description: "Trick JSON" },
    ]);
    expect(merged.sources).toHaveLength(2);
    expect(merged.sources[1]).toMatchObject({
      id: 2,
      type: 2,
      key: { tonic: 9, mode: 5 },
      bpm: 128,
    });
  });

  it("retourne l'état courant quand la sélection est annulée", async () => {
    const current: BpnoteState = {
      ...EMPTY,
      tricks: [{ id: 1, description: "Déjà présent" }],
    };
    getDocumentMock.mockResolvedValue({ canceled: true, assets: null });

    const result = await pickImportFiles(current);

    expect(result.files).toEqual([]);
    expect(result.merged).toBe(current);
  });

  it("signale une sélection sans fichier importable", async () => {
    getDocumentMock.mockResolvedValue({
      canceled: false,
      assets: [{ name: "notes.txt", uri: "file:///notes.txt" }],
    });

    await expect(pickImportFiles(EMPTY)).rejects.toThrow(
      "Aucun fichier .bpnote ou .json dans la sélection.",
    );
  });

  it("signale un JSON invalide avec une erreur explicite", async () => {
    mockFileTexts.set("file:///mauvais.json", "{ pas du json");
    getDocumentMock.mockResolvedValue({
      canceled: false,
      assets: [{ name: "mauvais.json", uri: "file:///mauvais.json" }],
    });

    await expect(pickImportFiles(EMPTY)).rejects.toThrow("JSON BypassNote : texte illisible");
  });

  it("lit les fichiers via fetch sur le web", async () => {
    const bytes = encode(FIRST);
    const fetchMock = jest.fn(async () => ({
      arrayBuffer: async () => Uint8Array.from(bytes).buffer,
    }));
    const originalFetch = globalThis.fetch;
    const platform = jest.replaceProperty(Platform, "OS", "web");

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      getDocumentMock.mockResolvedValue({
        canceled: false,
        assets: [{ name: "web.bpnote", uri: "blob:web" }],
      });

      const { files, merged } = await pickImportFiles(EMPTY);

      expect(fetchMock).toHaveBeenCalledWith("blob:web");
      expect(files).toEqual(["web.bpnote"]);
      expect(merged.tricks).toEqual(FIRST.tricks);
    } finally {
      platform.restore();
      globalThis.fetch = originalFetch;
    }
  });

  it("lit les .json via fetch sur le web", async () => {
    const fetchMock = jest.fn(async () => ({
      text: async () => serializeJson(JSON_STATE),
    }));
    const originalFetch = globalThis.fetch;
    const platform = jest.replaceProperty(Platform, "OS", "web");

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      getDocumentMock.mockResolvedValue({
        canceled: false,
        assets: [{ name: "web.json", uri: "blob:web-json" }],
      });

      const { files, merged } = await pickImportFiles(EMPTY);

      expect(fetchMock).toHaveBeenCalledWith("blob:web-json");
      expect(files).toEqual(["web.json"]);
      expect(merged.tricks).toEqual(JSON_STATE.tricks);
    } finally {
      platform.restore();
      globalThis.fetch = originalFetch;
    }
  });
});

describe("shareJson", () => {
  beforeEach(() => {
    mockFileWrites.clear();
  });

  it("écrit un fichier .json sérialisé dans le cache", async () => {
    await shareJson(JSON_STATE, "mon-export");

    expect(mockFileWrites.get("cache/mon-export.json")).toBe(serializeJson(JSON_STATE));
  });

  it("assainit le nom du fichier", async () => {
    await shareJson(JSON_STATE, "mon export !");

    expect(mockFileWrites.has("cache/mon_export.json")).toBe(true);
  });
});
