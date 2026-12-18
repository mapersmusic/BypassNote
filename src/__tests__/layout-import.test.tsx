import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { readClipboardText } from "@/lib/clipboard";
import type { BpnoteState } from "@/lib/codec";
import { pickImportFiles } from "@/lib/file-io";

import RootLayout from "../app/_layout";

const EMPTY_STATE: BpnoteState = {
  version: { major: 0, minor: 1 },
  tricks: [],
  musicGenres: [],
  musicParts: [],
  artists: [],
  sources: [],
  trickMetadatas: [],
  author: "",
};

jest.mock("expo-font", () => ({
  useFonts: () => [true, null],
}));

jest.mock("expo-router", () => ({
  Stack: () => null,
  router: { push: jest.fn() },
  usePathname: () => "/",
}));

jest.mock("@/hooks/use-breakpoint", () => ({
  useIsWide: () => false,
  useIsCompact: () => true,
}));

jest.mock("@/lib/autosave", () => ({
  AUTOSAVE_DELAY_MS: 800,
  clearAutosave: jest.fn(),
  loadAutosave: jest.fn(async () => null),
  saveAutosave: jest.fn(),
}));

jest.mock("@/lib/file-io", () => ({
  pickImportFiles: jest.fn(),
  shareBpnote: jest.fn(),
  shareJson: jest.fn(),
}));

jest.mock("@/lib/clipboard", () => ({
  readClipboardText: jest.fn(),
}));

jest.mock("../components/HexPanel", () => ({ HexPanel: () => null }));
jest.mock("../components/ModulesPanel", () => ({ ModulesPanel: () => null }));
jest.mock("../components/ExportPanel", () => ({ ExportPanel: () => null }));

const pickMock = pickImportFiles as jest.Mock;
const clipboardMock = readClipboardText as jest.Mock;

describe("RootLayout — import", () => {
  beforeEach(() => {
    pickMock.mockReset();
    pickMock.mockResolvedValue({ files: [], merged: EMPTY_STATE });
    clipboardMock.mockReset();
  });

  it("déclenche l'import depuis le bouton de la barre d'actions", async () => {
    pickMock.mockResolvedValue({
      files: ["import.bpnote"],
      merged: {
        ...EMPTY_STATE,
        tricks: [{ id: 1, description: "Trick importé" }],
      },
    });

    render(<RootLayout />);

    // En dessous de 960 px, les actions sont repliées dans le menu burger.
    fireEvent.press(screen.getByLabelText("Ouvrir le menu"));
    fireEvent.press(screen.getByText("Importer"));
    fireEvent.press(screen.getByText("Importer des fichiers…"));

    await waitFor(() => expect(pickMock).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByText("Importé : import.bpnote")).toBeTruthy(),
    );
  });

  it("importe le JSON du presse-papiers depuis le menu Importer", async () => {
    clipboardMock.mockResolvedValue(
      JSON.stringify({ tricks: [{ id: 1, description: "Trick copié" }] }),
    );

    render(<RootLayout />);

    fireEvent.press(screen.getByLabelText("Ouvrir le menu"));
    fireEvent.press(screen.getByText("Importer"));
    fireEvent.press(screen.getByText("Coller du JSON"));

    await waitFor(() => expect(clipboardMock).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByText("JSON importé du presse-papiers.")).toBeTruthy(),
    );
  });
});
