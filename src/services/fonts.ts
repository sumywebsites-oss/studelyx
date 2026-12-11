const BUNDLED_FONT_STACKS: Record<string, string> = {
  'Press Start 2P': '"Press Start 2P", "Inter Variable", sans-serif',
  Inter: '"Inter Variable", ui-sans-serif, sans-serif',
  Roboto: '"Roboto Variable", ui-sans-serif, sans-serif',
  Montserrat: '"Montserrat Variable", ui-sans-serif, sans-serif',
  "Comic Sans MS": '"Comic Sans MS", "Comic Sans", cursive',
  "Studelyx Custom": '"Studelyx Custom", "Inter Variable", ui-sans-serif, sans-serif',
};

export function resolveAppFontFamily(fontFamily?: string) {
  if (!fontFamily || fontFamily === "System") return undefined;
  return BUNDLED_FONT_STACKS[fontFamily] ?? fontFamily;
}
