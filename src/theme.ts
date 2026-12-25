export type GrokTheme = {
  kind: "light" | "dark";
  bg: { base: string };
  text: { primary: string; secondary: string; tertiary: string };
  font: { family: string };
};

const MACARON_THEME: GrokTheme = {
  kind: "light",
  bg: { base: "#FDFBF7" },
  text: {
    primary: "#3F3A4A",
    secondary: "#6B6580",
    tertiary: "#9A94A8",
  },
  font: {
    family:
      "'ui-rounded', 'Hiragino Maru Gothic ProN', 'Yuanti SC', 'YouYuan', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
  },
};

/** Soft light macaron palette used by the standalone web build. */
export function useGrokTheme(): GrokTheme {
  return MACARON_THEME;
}
