import { STANDARD_VERSION, type BpnoteState } from "./codec";
import {
  JSON_SCHEMA_URL,
  jsonToState,
  parseJson,
  serializeJson,
  stateToJson,
  utf8ByteLength,
} from "./json-codec";

const EMPTY: BpnoteState = {
  version: STANDARD_VERSION,
  tricks: [],
  musicGenres: [],
  musicParts: [],
  artists: [],
  sources: [],
  trickMetadatas: [],
  author: "",
};

const FULL: BpnoteState = {
  version: { major: 0, minor: 3 },
  author: "toi",
  tricks: [{ id: 1, description: "le trick" }],
  musicGenres: [{ id: 2, name: "Drum & Bass" }],
  musicParts: [{ id: 3, name: "Intro" }],
  artists: [{ id: 1, name: "Producteur" }],
  sources: [
    {
      id: 1,
      type: 2,
      data: "https://youtu.be/abc",
      title: "Le breakdown",
      key: { tonic: 9, mode: 5 },
      bpm: 128,
    },
  ],
  trickMetadatas: [
    { trickId: 1, musicGenreId: 0, musicPartId: 0, artistId: 1, sourceId: 1, timestamp: 42 },
  ],
};

describe("stateToJson", () => {
  it("écrit l'en-tête $schema et les enums en noms texte", () => {
    const json = stateToJson(FULL) as Record<string, any>;

    expect(json.$schema).toBe(JSON_SCHEMA_URL);
    expect(json.version).toEqual({ major: 0, minor: 3 });
    expect(json.author).toBe("toi");
    expect(json.sources[0].type).toBe("YOUTUBE");
    expect(json.sources[0].key).toEqual({ tonic: "TONIC_A", mode: "MODE_AEOLIAN" });
    expect(json.tricks).toEqual([{ id: 1, description: "le trick" }]);
    expect(json.trickMetadatas).toEqual([
      { trickId: 1, musicGenreId: 0, musicPartId: 0, artistId: 1, sourceId: 1, timestamp: 42 },
    ]);
  });

  it("omet les collections vides et le titre vide", () => {
    const json = stateToJson({
      ...EMPTY,
      sources: [{ id: 1, type: 1, data: "https://example.com", title: "", key: { tonic: 0, mode: 0 }, bpm: 0 }],
    }) as Record<string, any>;

    expect(json.tricks).toBeUndefined();
    expect(json.artists).toBeUndefined();
    expect(json.sources[0].title).toBeUndefined();
    expect(json.sources[0].type).toBe("URL");
    expect(json.sources[0].key).toEqual({ tonic: "TONIC_C", mode: "MODE_MAJOR" });
  });

  it("résout les alias de ton en premier nom déclaré", () => {
    const json = stateToJson({
      ...EMPTY,
      sources: [{ id: 1, type: 2, data: "abc", title: "", key: { tonic: 1, mode: 5 }, bpm: 120 }],
    }) as Record<string, any>;

    // TONIC_C_SHARP et TONIC_D_FLAT partagent la valeur 1.
    expect(json.sources[0].key.tonic).toBe("TONIC_C_SHARP");
  });

  it("défaut le type de source absent à URL", () => {
    const json = stateToJson({
      ...EMPTY,
      sources: [{ id: 1, type: 0, data: "abc", title: "", key: { tonic: 0, mode: 0 }, bpm: 120 }],
    }) as Record<string, any>;

    expect(json.sources[0].type).toBe("URL");
  });

  it("exporte une source sans tonalité avec key null", () => {
    const json = stateToJson({
      ...EMPTY,
      sources: [{ id: 7, type: 2, data: "abc", title: "", bpm: 120 }],
    }) as Record<string, any>;

    expect(json.sources[0].key).toBeNull();
  });

  it("refuse l'export d'un type de source inconnu", () => {
    expect(() =>
      stateToJson({
        ...EMPTY,
        sources: [{ id: 3, type: 99, data: "abc", title: "", key: { tonic: 0, mode: 0 }, bpm: 120 }],
      }),
    ).toThrow("type de source inconnu (99)");
  });
});

describe("jsonToState", () => {
  it("convertit l'instance d'exemple du standard en état", () => {
    const state = jsonToState({
      $schema: "./bpnote.schema.json",
      version: { major: 0, minor: 3 },
      author: "toi",
      artists: [{ id: 1, name: "Producteur" }],
      sources: [
        {
          id: 1,
          type: "YOUTUBE",
          data: "https://youtu.be/…",
          title: "Le breakdown",
          key: { tonic: "TONIC_A", mode: "MODE_AEOLIAN" },
          bpm: 128,
        },
      ],
      tricks: [{ id: 1, description: "le trick" }],
      trickMetadatas: [{ trickId: 1, artistId: 1, sourceId: 1, timestamp: 42 }],
    });

    expect(state.version).toEqual({ major: 0, minor: 3 });
    expect(state.author).toBe("toi");
    expect(state.artists).toEqual([{ id: 1, name: "Producteur" }]);
    expect(state.tricks).toEqual([{ id: 1, description: "le trick" }]);
    expect(state.sources).toEqual([
      {
        id: 1,
        type: 2,
        data: "https://youtu.be/…",
        title: "Le breakdown",
        key: { tonic: 9, mode: 5 },
        bpm: 128,
      },
    ]);
    expect(state.trickMetadatas).toEqual([
      { trickId: 1, musicGenreId: 0, musicPartId: 0, artistId: 1, sourceId: 1, timestamp: 42 },
    ]);
  });

  it("applique les valeurs par défaut aux champs absents", () => {
    const state = jsonToState({});

    expect(state).toEqual(EMPTY);
  });

  it("accepte un timestamp négatif (sint32)", () => {
    const state = jsonToState({ trickMetadatas: [{ trickId: 1, timestamp: -12 }] });

    expect(state.trickMetadatas[0].timestamp).toBe(-12);
  });

  it("rejette une propriété inconnue à la racine", () => {
    expect(() => jsonToState({ tricks: [], surprise: true })).toThrow(
      "racine : propriété inconnue « surprise »",
    );
  });

  it("rejette une racine qui n'est pas un objet", () => {
    expect(() => jsonToState([1, 2])).toThrow("racine doit être un objet");
  });

  it("rejette un enum inconnu", () => {
    expect(() =>
      jsonToState({
        sources: [
          { id: 1, type: "VIMEO", data: "abc", key: { tonic: "TONIC_A", mode: "MODE_AEOLIAN" }, bpm: 120 },
        ],
      }),
    ).toThrow("sources[0].type : valeur d'enum inconnue « VIMEO »");
  });

  it("importe une source sans key ou avec key null (gamme non définie)", () => {
    const sansKey = jsonToState({
      sources: [{ id: 1, type: "URL", data: "abc", bpm: 120 }],
    });
    const nullKey = jsonToState({
      sources: [{ id: 1, type: "URL", data: "abc", key: null, bpm: 120 }],
    });

    expect(sansKey.sources[0].key).toBeNull();
    expect(nullKey.sources[0].key).toBeNull();
  });

  it("rejette une key incomplète", () => {
    expect(() =>
      jsonToState({
        sources: [{ id: 1, type: "URL", data: "abc", key: { tonic: "TONIC_A" }, bpm: 120 }],
      }),
    ).toThrow("sources[0].key : « mode » est requis");
  });

  it("rejette un trick sans description", () => {
    expect(() => jsonToState({ tricks: [{ id: 1 }] })).toThrow(
      "tricks[0] : « description » est requis",
    );
  });

  it("rejette un identifiant non entier ou négatif", () => {
    expect(() => jsonToState({ tricks: [{ id: -1, description: "x" }] })).toThrow(
      "tricks[0].id doit être ≥ 0",
    );
    expect(() => jsonToState({ tricks: [{ id: 1.5, description: "x" }] })).toThrow(
      "tricks[0].id doit être un entier",
    );
  });

  it("rejette un champ requis avec le mauvais type", () => {
    expect(() => jsonToState({ author: 42 })).toThrow("author doit être une chaîne");
    expect(() => jsonToState({ tricks: {} })).toThrow("tricks doit être un tableau");
  });

  it("rejette une métadonnée sans trickId", () => {
    expect(() => jsonToState({ trickMetadatas: [{ timestamp: 3 }] })).toThrow(
      "trickMetadatas[0] : « trickId » est requis",
    );
  });
});

describe("aller-retour", () => {
  it("serializeJson puis parseJson restitue l'état complet", () => {
    const restored = parseJson(serializeJson(FULL));

    expect(restored).toEqual(FULL);
  });

  it("parseJson signale un texte JSON invalide", () => {
    expect(() => parseJson("{ pas du json")).toThrow("JSON BypassNote : texte illisible");
  });

  it("fait l'aller-retour d'une source sans gamme", () => {
    const state: BpnoteState = {
      ...EMPTY,
      sources: [{ id: 1, type: 2, data: "abc", title: "", key: null, bpm: 120 }],
    };

    expect(parseJson(serializeJson(state))).toEqual(state);
  });
});

describe("utf8ByteLength", () => {
  it("compte les octets UTF-8, pas les caractères", () => {
    expect(utf8ByteLength("abc")).toBe(3);
    expect(utf8ByteLength("é")).toBe(2);
    expect(utf8ByteLength("🔥")).toBe(4);
    expect(utf8ByteLength("")).toBe(0);
  });
});
