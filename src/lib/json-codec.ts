import descriptor from "./bpnote_pb.json";
import {
  STANDARD_VERSION,
  type Artist,
  type BpnoteState,
  type MusicGenre,
  type MusicPart,
  type Source,
  type Trick,
  type TrickMetadata,
  type Version,
} from "./codec";

/**
 * Codec du standard JSON d'échange BypassNote.
 *
 * Miroir textuel du protobuf `BPNoteFile` (voir `bpnote_pb.json` et le schéma
 * `bpnote_file/bpnote.schema.json`) : mêmes noms de champs, enums écrits en
 * noms texte (`"TONIC_A"`, `"YOUTUBE"`) au lieu de leurs valeurs numériques.
 *
 * Les tables de conversion sont lues dans le descripteur protobuf généré :
 * ajouter un enum dans le `.proto` puis `npm run proto:json` met donc le codec
 * à jour sans autre intervention.
 */

/** URL stable du schéma, servie par le CDN jsDelivr depuis la branche `main`. */
export const JSON_SCHEMA_URL =
  "https://cdn.jsdelivr.net/gh/mapersmusic/BypassNote@main/src/lib/bpnote_file/bpnote.schema.json";

const nested = (descriptor as unknown as {
  nested: {
    Tonic: { values: Record<string, number> };
    Mode: { values: Record<string, number> };
    SourceType: { values: Record<string, number> };
  };
}).nested;

const TONIC_BY_NAME = nested.Tonic.values;
const MODE_BY_NAME = nested.Mode.values;
const SOURCE_TYPE_BY_NAME = nested.SourceType.values;

/** Valeur → nom, en gardant le premier nom déclaré quand des alias partagent la valeur. */
function namesByValue(values: Record<string, number>): Record<number, string> {
  const result: Record<number, string> = {};

  for (const [name, value] of Object.entries(values)) {
    if (result[value] === undefined) {
      result[value] = name;
    }
  }

  return result;
}

const TONIC_BY_VALUE = namesByValue(TONIC_BY_NAME);
const MODE_BY_VALUE = namesByValue(MODE_BY_NAME);
const SOURCE_TYPE_BY_VALUE = namesByValue(SOURCE_TYPE_BY_NAME);

const UINT32_MAX = 4_294_967_295;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;

function fail(message: string): never {
  throw new Error(`JSON BypassNote : ${message}`);
}

function asObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${path} doit être un objet.`);
  }

  return value as Record<string, unknown>;
}

function checkKeys(obj: Record<string, unknown>, allowed: string[], path: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      fail(`${path} : propriété inconnue « ${key} ».`);
    }
  }
}

function requireKey(obj: Record<string, unknown>, key: string, path: string): void {
  if (obj[key] === undefined) {
    fail(`${path} : « ${key} » est requis.`);
  }
}

function asInteger(
  value: unknown,
  path: string,
  { min = 0, max = Number.MAX_SAFE_INTEGER }: { min?: number; max?: number } = {},
): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    fail(`${path} doit être un entier.`);
  }

  if (value < min) {
    fail(`${path} doit être ≥ ${min}.`);
  }

  if (value > max) {
    fail(`${path} doit être ≤ ${max}.`);
  }

  return value;
}

function asString(value: unknown, path: string): string {
  if (typeof value !== "string") {
    fail(`${path} doit être une chaîne.`);
  }

  return value;
}

function asEnum(value: unknown, names: Record<string, number>, path: string): number {
  if (typeof value !== "string" || !(value in names)) {
    fail(`${path} : valeur d'enum inconnue « ${String(value)} ».`);
  }

  return names[value];
}

function asArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    fail(`${path} doit être un tableau.`);
  }

  return value;
}

function optionalInteger(
  value: unknown,
  path: string,
  range: { min?: number; max?: number } = {},
): number {
  return value === undefined ? 0 : asInteger(value, path, range);
}

function versionFromJson(value: unknown): Version {
  const obj = asObject(value, "version");

  checkKeys(obj, ["major", "minor"], "version");

  return {
    major: optionalInteger(obj.major, "version.major", { max: UINT32_MAX }),
    minor: optionalInteger(obj.minor, "version.minor", { max: UINT32_MAX }),
  };
}

function trickFromJson(value: unknown, path: string): Trick {
  const obj = asObject(value, path);

  checkKeys(obj, ["id", "description"], path);
  requireKey(obj, "id", path);
  requireKey(obj, "description", path);

  return {
    id: asInteger(obj.id, `${path}.id`),
    description: asString(obj.description, `${path}.description`),
  };
}

function namedEntityFromJson<T extends MusicGenre | MusicPart | Artist>(
  value: unknown,
  path: string,
): T {
  const obj = asObject(value, path);

  checkKeys(obj, ["id", "name"], path);
  requireKey(obj, "id", path);
  requireKey(obj, "name", path);

  return { id: asInteger(obj.id, `${path}.id`), name: asString(obj.name, `${path}.name`) } as T;
}

function sourceFromJson(value: unknown, path: string): Source {
  const obj = asObject(value, path);

  checkKeys(obj, ["id", "type", "data", "title", "key", "bpm"], path);
  for (const required of ["id", "type", "data", "bpm"]) {
    requireKey(obj, required, path);
  }

  // Une source peut ne pas avoir de gamme : `key` est alors absente ou null,
  // comme un champ message non renseigné dans le mapping JSON du protobuf.
  let key: Source["key"] = null;

  if (obj.key !== undefined && obj.key !== null) {
    const keyObject = asObject(obj.key, `${path}.key`);

    checkKeys(keyObject, ["tonic", "mode"], `${path}.key`);
    requireKey(keyObject, "tonic", `${path}.key`);
    requireKey(keyObject, "mode", `${path}.key`);

    key = {
      tonic: asEnum(keyObject.tonic, TONIC_BY_NAME, `${path}.key.tonic`),
      mode: asEnum(keyObject.mode, MODE_BY_NAME, `${path}.key.mode`),
    };
  }

  return {
    id: asInteger(obj.id, `${path}.id`),
    type: asEnum(obj.type, SOURCE_TYPE_BY_NAME, `${path}.type`),
    data: asString(obj.data, `${path}.data`),
    title: obj.title === undefined ? "" : asString(obj.title, `${path}.title`),
    key,
    bpm: asInteger(obj.bpm, `${path}.bpm`, { max: UINT32_MAX }),
  };
}

function trickMetadataFromJson(value: unknown, path: string): TrickMetadata {
  const obj = asObject(value, path);

  checkKeys(
    obj,
    ["trickId", "musicGenreId", "musicPartId", "artistId", "sourceId", "timestamp"],
    path,
  );
  requireKey(obj, "trickId", path);

  return {
    trickId: asInteger(obj.trickId, `${path}.trickId`),
    musicGenreId: optionalInteger(obj.musicGenreId, `${path}.musicGenreId`, { max: UINT32_MAX }),
    musicPartId: optionalInteger(obj.musicPartId, `${path}.musicPartId`, { max: UINT32_MAX }),
    artistId: optionalInteger(obj.artistId, `${path}.artistId`),
    sourceId: optionalInteger(obj.sourceId, `${path}.sourceId`),
    // `timestamp` est un sint32 : les timecodes négatifs sont acceptés.
    timestamp: optionalInteger(obj.timestamp, `${path}.timestamp`, {
      min: INT32_MIN,
      max: INT32_MAX,
    }),
  };
}

/** Convertit un état applicatif en objet JSON conforme au standard d'échange. */
export function stateToJson(state: BpnoteState): Record<string, unknown> {
  const json: Record<string, unknown> = {
    $schema: JSON_SCHEMA_URL,
    version: state.version ?? STANDARD_VERSION,
    author: state.author ?? "",
  };

  // Les collections vides sont omises pour garder le fichier lisible.
  if (state.tricks.length > 0) {
    json.tricks = state.tricks.map((trick) => ({ id: trick.id, description: trick.description }));
  }

  if (state.musicGenres.length > 0) {
    json.musicGenres = state.musicGenres.map((genre) => ({ id: genre.id, name: genre.name }));
  }

  if (state.musicParts.length > 0) {
    json.musicParts = state.musicParts.map((part) => ({ id: part.id, name: part.name }));
  }

  if (state.artists.length > 0) {
    json.artists = state.artists.map((artist) => ({ id: artist.id, name: artist.name }));
  }

  if (state.sources.length > 0) {
    json.sources = state.sources.map(sourceToJson);
  }

  if (state.trickMetadatas.length > 0) {
    json.trickMetadatas = state.trickMetadatas.map((metadata) => ({ ...metadata }));
  }

  return json;
}

function sourceToJson(source: Source): Record<string, unknown> {
  // Le codec `.bpnote` défaut le type à URL quand il est absent (0).
  const type = source.type ? SOURCE_TYPE_BY_VALUE[source.type] : SOURCE_TYPE_BY_VALUE[1];

  if (type === undefined) {
    fail(`source #${source.id} : type de source inconnu (${source.type}).`);
  }

  // Une source sans gamme s'exporte avec `key: null`, comme le mapping JSON
  // du protobuf (toObject avec defaults) qui écrit null pour un message absent.
  let key: { tonic: string; mode: string } | null = null;

  if (source.key) {
    const tonic = TONIC_BY_VALUE[source.key.tonic];
    const mode = MODE_BY_VALUE[source.key.mode];

    if (tonic === undefined || mode === undefined) {
      fail(`source #${source.id} : tonalité inconnue.`);
    }

    key = { tonic, mode };
  }

  return {
    id: source.id,
    type,
    data: source.data ?? "",
    ...(source.title ? { title: source.title } : {}),
    key,
    bpm: source.bpm ?? 0,
  };
}

/**
 * Convertit un objet JSON d'échange en état applicatif.
 * Lève une erreur explicite dès qu'un champ ne respecte pas le standard.
 */
export function jsonToState(value: unknown): BpnoteState {
  const root = asObject(value, "racine");

  checkKeys(
    root,
    [
      "$schema",
      "version",
      "author",
      "tricks",
      "musicGenres",
      "musicParts",
      "artists",
      "sources",
      "trickMetadatas",
    ],
    "racine",
  );

  const state: BpnoteState = {
    version: STANDARD_VERSION,
    tricks: [],
    musicGenres: [],
    musicParts: [],
    artists: [],
    sources: [],
    trickMetadatas: [],
    author: "",
  };

  if (root.version !== undefined) {
    state.version = versionFromJson(root.version);
  }

  if (root.author !== undefined) {
    state.author = asString(root.author, "author");
  }

  if (root.tricks !== undefined) {
    state.tricks = asArray(root.tricks, "tricks").map((item, index) =>
      trickFromJson(item, `tricks[${index}]`),
    );
  }

  if (root.musicGenres !== undefined) {
    state.musicGenres = asArray(root.musicGenres, "musicGenres").map((item, index) =>
      namedEntityFromJson<MusicGenre>(item, `musicGenres[${index}]`),
    );
  }

  if (root.musicParts !== undefined) {
    state.musicParts = asArray(root.musicParts, "musicParts").map((item, index) =>
      namedEntityFromJson<MusicPart>(item, `musicParts[${index}]`),
    );
  }

  if (root.artists !== undefined) {
    state.artists = asArray(root.artists, "artists").map((item, index) =>
      namedEntityFromJson<Artist>(item, `artists[${index}]`),
    );
  }

  if (root.sources !== undefined) {
    state.sources = asArray(root.sources, "sources").map((item, index) =>
      sourceFromJson(item, `sources[${index}]`),
    );
  }

  if (root.trickMetadatas !== undefined) {
    state.trickMetadatas = asArray(root.trickMetadatas, "trickMetadatas").map((item, index) =>
      trickMetadataFromJson(item, `trickMetadatas[${index}]`),
    );
  }

  return state;
}

/** Sérialise l'état en texte JSON indenté, prêt à être écrit dans un `.json`. */
export function serializeJson(state: BpnoteState): string {
  return `${JSON.stringify(stateToJson(state), null, 2)}\n`;
}

/** Parse un texte JSON puis le convertit en état applicatif. */
export function parseJson(text: string): BpnoteState {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch (error) {
    fail(`texte illisible (${(error as Error).message}).`);
  }

  return jsonToState(value);
}

/**
 * Nombre d'octets UTF-8 d'une chaîne.
 *
 * Réimplémenté à la main car `TextEncoder` n'est pas garanti dans tous les
 * runtimes Hermes utilisés par l'app native.
 */
export function utf8ByteLength(text: string): number {
  let bytes = 0;

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;

    if (codePoint < 0x80) {
      bytes += 1;
    } else if (codePoint < 0x800) {
      bytes += 2;
    } else if (codePoint < 0x10000) {
      bytes += 3;
    } else {
      bytes += 4;
    }
  }

  return bytes;
}
