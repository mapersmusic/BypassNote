import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Versions minimales corrigeant les avis de sécurité npm connus.
 * Ces overrides empêchent aussi `npm audit fix --force` de rétrograder Expo,
 * Jest ou React Native Testing Library vers des versions incompatibles.
 */
const MINIMUM_FIXED_VERSIONS: Record<string, string> = {
  "cross-spawn": "7.1.2",
  "decode-uri-component": "0.5.1",
  "markdown-it": "14.3.3",
  "node-forge": "1.4.1",
  sharp: "0.35.5",
  uuid: "11.1.1",
  zod: "4.6.6",
};

const MINIMUM_WS_VERSIONS: Record<string, string> = {
  "react-native": "7.5.16",
  "react-devtools-core": "7.5.16",
  metro: "7.5.16",
  "@react-native/dev-middleware": "7.5.16",
  "@expo/cli": "8.23.4",
  jsdom: "8.23.4",
};

type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  engines?: Record<string, string>;
  overrides?: Record<string, string | Record<string, string>>;
  scripts?: Record<string, string>;
};

function parseVersion(value: string): number[] {
  const match = value.match(/\d+\.\d+\.\d+/);
  if (!match) {
    return [];
  }

  return match[0].split(".").map(Number);
}

function compareVersions(left: number[], right: number[]): number {
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }

  return 0;
}

describe("overrides de sécurité npm", () => {
  const packageJson = JSON.parse(
    readFileSync(join(process.cwd(), "package.json"), "utf8"),
  ) as PackageJson;

  it.each(Object.entries(MINIMUM_FIXED_VERSIONS))(
    "épingle %s à une version corrigée (>= %s)",
    (name, minimum) => {
      const override = packageJson.overrides?.[name];
      const version = parseVersion(typeof override === "string" ? override : "");

      expect(override).toBeDefined();
      expect(version).toHaveLength(3);
      expect(compareVersions(version, parseVersion(minimum))).toBeGreaterThanOrEqual(0);
    },
  );

  it("met à jour Capacitor pour tar corrigé sans override tar", () => {
    const cliVersion = packageJson.dependencies?.["@capacitor/cli"] ?? "";
    const assetsVersion = packageJson.devDependencies?.["@capacitor/assets"] ?? "";

    expect(
      compareVersions(parseVersion(cliVersion), parseVersion("8.7.1")),
    ).toBeGreaterThanOrEqual(0);
    expect(
      compareVersions(parseVersion(assetsVersion), parseVersion("4.0.0")),
    ).toBeGreaterThanOrEqual(0);
    expect(packageJson.overrides?.tar).toBeUndefined();
    expect(packageJson.engines?.node).toBe(">=22");
  });

  it("épingle ws dans chaque famille de dépendants", () => {
    for (const [parent, minimum] of Object.entries(MINIMUM_WS_VERSIONS)) {
      const parentOverride = packageJson.overrides?.[parent];
      const override =
        typeof parentOverride === "object" && parentOverride !== null
          ? parentOverride.ws
          : undefined;
      const version = parseVersion(override ?? "");

      expect(override).toBeDefined();
      expect(compareVersions(version, parseVersion(minimum))).toBeGreaterThanOrEqual(0);
    }
  });

  it("configure un audit bloquant les vulnérabilités élevées et critiques", () => {
    const audit = packageJson.scripts?.audit ?? "";

    expect(audit).toContain("npm audit");
    expect(audit).toContain("--audit-level=high");
  });

  it.each(["tests.yml", "tauri-build.yml"])(
    "exécute l'audit dans le workflow %s",
    (workflow) => {
      const content = readFileSync(
        join(process.cwd(), ".github", "workflows", workflow),
        "utf8",
      );

      expect(content).toContain("npm run audit");
    },
  );

  it("versionne package-lock.json pour permettre npm ci et le cache CI", () => {
    const gitignore = readFileSync(join(process.cwd(), ".gitignore"), "utf8");

    expect(gitignore).not.toMatch(/^\s*package-lock\.json\s*$/m);
    expect(existsSync(join(process.cwd(), "package-lock.json"))).toBe(true);
  });

  it.each(["tests.yml", "tauri-build.yml"])(
    "installe les dépendances avec npm ci dans le workflow %s",
    (workflow) => {
      const content = readFileSync(
        join(process.cwd(), ".github", "workflows", workflow),
        "utf8",
      );

      expect(content).toContain("npm ci");
    },
  );

  it("ne dépend pas de l'action ArtiomTr, absente de la branche de base", () => {
    const content = readFileSync(
      join(process.cwd(), ".github", "workflows", "tests.yml"),
      "utf8",
    );

    expect(content).not.toContain("ArtiomTr/jest-coverage-report-action");
  });
});
