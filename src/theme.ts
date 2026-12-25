export type GrokTheme = {
  kind: "light" | "dark";
  bg: { base: string };
  text: { primary: string; secondary: string; tertiary: string };
  font: { family: string };
};

const MACARON_THEME: GrokTheme = {
  kind: "light",
  bg: { base: "#FFF7FB" },
  text: {
    primary: "#5A3A48",
    secondary: "#8A6A78",
    tertiary: "#B08998",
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
