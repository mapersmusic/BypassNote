import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { COLLECTIONS } from "@/constants/collections";
import { openExternal } from "@/lib/external-links";

import { CollectionTable } from "./CollectionTable";

jest.mock("@/lib/external-links", () => ({
  openExternal: jest.fn(() => Promise.resolve()),
}));

jest.mock("@/lib/store", () => ({
  useBpnote: () => ({
    state: {
      version: { major: 0, minor: 1 },
      tricks: [{ id: 1, description: "Trick test" }],
      musicGenres: [],
      musicParts: [],
      artists: [],
      sources: [{ id: 1, type: 2, data: "abc123", title: "Vidéo test" }],
      trickMetadatas: [],
      author: "",
    },
  }),
}));

describe("CollectionTable", () => {
  it("ouvre le lien d’une vidéo via le service externe", () => {
    render(
      <CollectionTable
        collection={COLLECTIONS.find((item) => item.id === "sources")!}
        onAdd={jest.fn()}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByLabelText("Ouvrir la source"));

    expect(openExternal).toHaveBeenCalledWith("https://youtu.be/abc123");
  });

  it("réserve moins de largeur pour l'ID et laisse le nom prendre l'espace disponible", () => {
    render(
      <CollectionTable
        collection={COLLECTIONS.find((item) => item.id === "tricks")!}
        onAdd={jest.fn()}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    const idCell = StyleSheet.flatten(screen.getByText("#1").parent?.parent?.props.style);
    const nameCell = StyleSheet.flatten(screen.getByText("Trick test").parent?.parent?.props.style);

    expect(idCell.width).toBe(56);
    expect(idCell.flexGrow).toBe(0);
    expect(nameCell.minWidth).toBe(92);
    expect(nameCell.flexGrow).toBe(1);
    expect(nameCell.flexBasis).toBe(0);
  });
});
