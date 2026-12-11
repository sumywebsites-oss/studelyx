const latin = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const cyrillic = "йцукенгшщзхъфывапролджэячсмитьбю";
const ukrainian = "йцукенгшщзхїфівапролджєячсмитьбю";

const translitPairs: Array<[string, string]> = [
  ["shch", "щ"], ["sch", "щ"], ["zh", "ж"], ["kh", "х"], ["ts", "ц"], ["ch", "ч"], ["sh", "ш"], ["yu", "ю"], ["ya", "я"], ["ye", "є"], ["yi", "ї"],
  ["a", "а"], ["b", "б"], ["v", "в"], ["h", "г"], ["g", "ґ"], ["d", "д"], ["e", "е"], ["z", "з"], ["y", "и"], ["i", "і"], ["j", "й"], ["k", "к"], ["l", "л"], ["m", "м"], ["n", "н"], ["o", "о"], ["p", "п"], ["r", "р"], ["s", "с"], ["t", "т"], ["u", "у"], ["f", "ф"],
];

function swapKeyboard(value: string, from: string, to: string) {
  return [...value].map((character) => {
    const index = from.indexOf(character);
    return index < 0 ? character : to[index] ?? character;
  }).join("");
}

export function normalizeSearchText(value: unknown) {
  return String(value ?? "")
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ё]/g, "е")
    .replace(/[^a-zа-яґєії0-9]+/gi, " ")
    .trim();
}

function latinToCyrillic(value: string) {
  let result = value;
  for (const [latinPart, cyrillicPart] of translitPairs) result = result.replaceAll(latinPart, cyrillicPart);
  return result;
}

function cyrillicToLatin(value: string) {
  let result = value;
  for (const [latinPart, cyrillicPart] of translitPairs) result = result.replaceAll(cyrillicPart, latinPart);
  return result;
}

function editDistance(left: string, right: string) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    let diagonal = previous[0]; previous[0] = row;
    for (let column = 1; column <= right.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(previous[column] + 1, previous[column - 1] + 1, diagonal + (left[row - 1] === right[column - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return previous[right.length];
}

function wordMatchScore(sourceWord: string, queryWord: string) {
  if (sourceWord === queryWord) return 30;
  if (sourceWord.startsWith(queryWord)) return 22;
  if (queryWord.length > 2 && sourceWord.includes(queryWord)) return 15;
  if (sourceWord.length > 2 && queryWord.includes(sourceWord)) return 9;
  const allowance = queryWord.length >= 8 ? 2 : queryWord.length >= 4 ? 1 : 0;
  return allowance && Math.abs(sourceWord.length - queryWord.length) <= allowance && editDistance(sourceWord, queryWord) <= allowance ? 8 : 0;
}

export function searchScore(haystack: unknown, query: string) {
  const source = normalizeSearchText(haystack);
  const raw = query.toLocaleLowerCase().slice(0, 240);
  const normalized = normalizeSearchText(raw);
  if (!source || !normalized) return 0;
  const variants = new Set([
    normalized,
    normalizeSearchText(swapKeyboard(raw, latin, cyrillic)),
    normalizeSearchText(swapKeyboard(raw, cyrillic, latin)),
    normalizeSearchText(swapKeyboard(raw, latin, ukrainian)),
    normalizeSearchText(swapKeyboard(raw, ukrainian, latin)),
    normalizeSearchText(latinToCyrillic(normalized)),
    normalizeSearchText(cyrillicToLatin(normalized)),
  ]);
  let best = 0;
  for (const variant of variants) {
    if (!variant) continue;
    const words = variant.split(" ").filter(Boolean);
    const sourceWords = source.split(" ").filter(Boolean);
    const matches = words.map((word) => Math.max(0, ...sourceWords.map((part) => wordMatchScore(part, word))));
    if (matches.some((score) => score === 0)) continue;
    const exact = source === variant ? 100 : 0;
    const prefix = source.startsWith(variant) ? 45 : 0;
    const initials = sourceWords.map((word) => word[0]).join("");
    const acronym = variant.length > 1 && initials.includes(variant.replace(/\s/g, "")) ? 35 : 0;
    best = Math.max(best, exact + prefix + acronym + matches.reduce((sum, score) => sum + score, 0) + Math.max(1, 20 - Math.max(0, source.indexOf(words[0] ?? ""))));
  }
  return best;
}
