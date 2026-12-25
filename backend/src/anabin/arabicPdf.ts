const TASHKEEL = /[\u064B-\u065F\u0670]/g;

const FORMS: Record<string, string> = {
  "\u0621": "\uFE80",
  "\u0622": "\uFE81\uFE82",
  "\u0623": "\uFE83\uFE84",
  "\u0624": "\uFE85\uFE86",
  "\u0625": "\uFE87\uFE88",
  "\u0626": "\uFE89\uFE8A\uFE8B\uFE8C",
  "\u0627": "\uFE8D\uFE8E",
  "\u0628": "\uFE8F\uFE90\uFE91\uFE92",
  "\u0629": "\uFE93\uFE94",
  "\u062A": "\uFE95\uFE96\uFE97\uFE98",
  "\u062B": "\uFE99\uFE9A\uFE9B\uFE9C",
  "\u062C": "\uFE9D\uFE9E\uFE9F\uFEA0",
  "\u062D": "\uFEA1\uFEA2\uFEA3\uFEA4",
  "\u062E": "\uFEA5\uFEA6\uFEA7\uFEA8",
  "\u062F": "\uFEA9\uFEAA",
  "\u0630": "\uFEAB\uFEAC",
  "\u0631": "\uFEAD\uFEAE",
  "\u0632": "\uFEAF\uFEB0",
  "\u0633": "\uFEB1\uFEB2\uFEB3\uFEB4",
  "\u0634": "\uFEB5\uFEB6\uFEB7\uFEB8",
  "\u0635": "\uFEB9\uFEBA\uFEBB\uFEBC",
  "\u0636": "\uFEBD\uFEBE\uFEBF\uFEC0",
  "\u0637": "\uFEC1\uFEC2\uFEC3\uFEC4",
  "\u0638": "\uFEC5\uFEC6\uFEC7\uFEC8",
  "\u0639": "\uFEC9\uFECA\uFECB\uFECC",
  "\u063A": "\uFECD\uFECE\uFECF\uFED0",
  "\u0640": "\u0640",
  "\u0641": "\uFED1\uFED2\uFED3\uFED4",
  "\u0642": "\uFED5\uFED6\uFED7\uFED8",
  "\u0643": "\uFED9\uFEDA\uFEDB\uFEDC",
  "\u0644": "\uFEDD\uFEDE\uFEDF\uFEE0",
  "\u0645": "\uFEE1\uFEE2\uFEE3\uFEE4",
  "\u0646": "\uFEE5\uFEE6\uFEE7\uFEE8",
  "\u0647": "\uFEE9\uFEEA\uFEEB\uFEEC",
  "\u0648": "\uFEED\uFEEE",
  "\u0649": "\uFEEF\uFEF0",
  "\u064A": "\uFEF1\uFEF2\uFEF3\uFEF4",
};

const LAM_ALEF: Record<string, string> = {
  "\u0622": "\uFEF5\uFEF6",
  "\u0623": "\uFEF7\uFEF8",
  "\u0625": "\uFEF9\uFEFA",
  "\u0627": "\uFEFB\uFEFC",
};

const RIGHT_JOINING = new Set(["\u0622", "\u0623", "\u0624", "\u0625", "\u0627", "\u0629", "\u062F", "\u0630", "\u0631", "\u0632", "\u0648", "\u0649"]);
const DUAL_JOINING = new Set(Object.keys(FORMS).filter((char) => (FORMS[char] || "").length === 4 || char === "\u0640"));

function isArabicChar(char: string) {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(char);
}

function joinsToNext(char: string) {
  return DUAL_JOINING.has(char);
}

function joinsToPrev(char: string) {
  return DUAL_JOINING.has(char) || RIGHT_JOINING.has(char);
}

function formIndex(prevJoins: boolean, nextJoins: boolean, forms: string) {
  if (forms.length === 1) {
    return 0;
  }
  if (forms.length === 2) {
    return prevJoins ? 1 : 0;
  }
  if (prevJoins && nextJoins) {
    return 3;
  }
  if (prevJoins) {
    return 1;
  }
  if (nextJoins) {
    return 2;
  }
  return 0;
}

export function reshapeArabic(value: string) {
  const chars = [...value.replace(TASHKEEL, "")];
  const shaped: string[] = [];

  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] || "";
    const next = chars[index + 1] || "";
    const prev = shaped.length ? chars[index - 1] || "" : "";

    if (char === "\u0644" && LAM_ALEF[next]) {
      const ligature = LAM_ALEF[next] || "";
      const prevJoins = joinsToNext(prev);
      shaped.push(ligature[prevJoins ? 1 : 0] || next);
      index += 1;
      continue;
    }

    const forms = FORMS[char];
    if (!forms) {
      shaped.push(char);
      continue;
    }

    const prevJoins = joinsToNext(prev) && joinsToPrev(char);
    const nextJoins = joinsToPrev(next) && joinsToNext(char);
    shaped.push(forms[formIndex(prevJoins, nextJoins, forms)] || char);
  }

  return shaped.join("");
}

function isArabicPhraseChar(char: string) {
  return isArabicChar(char) || char === " " || char === "،" || char === "؛" || char === "؟";
}

export function visualPdfText(value: string) {
  const chars = [...reshapeArabic(value)];
  const visual: string[] = [];

  for (let index = 0; index < chars.length; ) {
    const char = chars[index] || "";
    if (!isArabicChar(char)) {
      visual.push(char);
      index += 1;
      continue;
    }

    let end = index + 1;
    while (end < chars.length) {
      const current = chars[end] || "";
      if (isArabicChar(current)) {
        end += 1;
        continue;
      }
      if (isArabicPhraseChar(current)) {
        let look = end + 1;
        while (look < chars.length && isArabicPhraseChar(chars[look] || "") && !isArabicChar(chars[look] || "")) {
          look += 1;
        }
        if (look < chars.length && isArabicChar(chars[look] || "")) {
          end = look;
          continue;
        }
      }
      break;
    }

    visual.push(...chars.slice(index, end).reverse());
    index = end;
  }

  return visual.join("");
}

export function containsArabic(value: string) {
  return [...value].some((char) => isArabicChar(char));
}

export type ScriptRun = {
  text: string;
  arabic: boolean;
};

export function splitScriptRuns(value: string): ScriptRun[] {
  const runs: ScriptRun[] = [];
  for (const char of value) {
    const arabic = isArabicChar(char);
    const last = runs[runs.length - 1];
    if (last && last.arabic === arabic) {
      last.text += char;
    } else {
      runs.push({ text: char, arabic });
    }
  }
  return runs;
}
