import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { ImportPanel } from "./ImportPanel";

function renderPanel(overrides: Partial<ComponentProps<typeof ImportPanel>> = {}) {
  const props: ComponentProps<typeof ImportPanel> = {
    visible: true,
    onPickFiles: jest.fn(),
    onPasteJson: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };

  render(<ImportPanel {...props} />);

  return props;
}

describe("ImportPanel", () => {
  it("propose l'import de fichiers et le collage du JSON", () => {
    renderPanel();

    expect(screen.getByText("Importer des fichiers…")).toBeTruthy();
    expect(screen.getByText("Coller du JSON")).toBeTruthy();
  });

  it("remonte les deux choix de l'utilisateur", () => {
    const onPickFiles = jest.fn();
    const onPasteJson = jest.fn();

    renderPanel({ onPickFiles, onPasteJson });

    fireEvent.press(screen.getByText("Importer des fichiers…"));
    expect(onPickFiles).toHaveBeenCalledTimes(1);
    expect(onPasteJson).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText("Coller du JSON"));
    expect(onPasteJson).toHaveBeenCalledTimes(1);
  });

  it("remonte la fermeture", () => {
    const onClose = jest.fn();

    renderPanel({ onClose });

    fireEvent.press(screen.getByLabelText("Fermer"));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByText("Annuler"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
