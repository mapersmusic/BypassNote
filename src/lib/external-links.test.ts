import { Linking } from "react-native";

import { openExternal } from "./external-links";

describe("openExternal sur mobile", () => {
  it("conserve Linking", async () => {
    const openURLMock = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const url = "https://example.com/source";

    try {
      await openExternal(url);

      expect(openURLMock).toHaveBeenCalledWith(url);
    } finally {
      openURLMock.mockRestore();
    }
  });
});
