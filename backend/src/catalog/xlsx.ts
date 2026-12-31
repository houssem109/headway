import path from "node:path";
import { inflateRawSync } from "node:zlib";

/** Minimal ZIP and XLSX readers, enough for the one-time import. */
export function readZip(zip: Buffer): Map<string, Buffer> {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("This file is not a valid ZIP or XLSX archive.");

  const files = new Map<string, Buffer>();
  const count = zip.readUInt16LE(end + 10);
  let offset = zip.readUInt32LE(end + 16);
  for (let i = 0; i < count; i += 1) {
    const method = zip.readUInt16LE(offset + 10);
    const size = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30) + zip.readUInt16LE(offset + 32);
    const local = zip.readUInt32LE(offset + 42);
    const name = zip.toString("utf8", offset + 46, offset + 46 + nameLength).replace(/\\/g, "/");
    offset += 46 + nameLength + extraLength;
    if (name.endsWith("/")) continue;

    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    if (method !== 0 && method !== 8) throw new Error(`Unsupported compression in ${name}.`);
    files.set(name, method === 8 ? inflateRawSync(data) : data);
  }
  return files;
}

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };

function decode(text: string) {
  return text
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
      if (code[0] !== "#") return ENTITIES[code] ?? whole;
      return String.fromCodePoint(code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1)));
    })
    .replace(/_x([0-9a-f]{4})_/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

function attr(tag: string, name: string) {
  return decode(new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1] ?? "");
}

function textOf(xml: string) {
  return [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
    .map((match) => decode(match[1] ?? ""))
    .join("");
}

export type Sheet = { columns: string[]; rows: Record<string, string>[] };

export function readWorkbook(file: Buffer): Map<string, Sheet> {
  const files = readZip(file);
  const read = (name: string) => {
    const content = files.get(name);
    if (!content) throw new Error(`The workbook is missing ${name}.`);
    return content.toString("utf8");
  };

  const shared = files.has("xl/sharedStrings.xml")
    ? [...read("xl/sharedStrings.xml").matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1] ?? ""))
    : [];
  const targets = new Map(
    [...read("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s([^>]*)>/g)].map((m) => [
      attr(m[1] ?? "", "Id"),
      attr(m[1] ?? "", "Target"),
    ]),
  );

  const sheets = new Map<string, Sheet>();
  for (const match of read("xl/workbook.xml").matchAll(/<sheet\s([^>]*)>/g)) {
    const tag = match[1] ?? "";
    const target = targets.get(attr(tag, "r:id")) ?? "";
    const xml = read(target.startsWith("/") ? target.slice(1) : path.posix.join("xl", target));

    const rows: Map<string, string>[] = [];
    for (const row of xml.matchAll(/<row(?:\s[^>]*)?(?<!\/)>([\s\S]*?)<\/row>/g)) {
      const cells = new Map<string, string>();
      for (const cell of (row[1] ?? "").matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const head = cell[1] ?? "";
        const body = cell[2] ?? "";
        const type = attr(head, "t");
        const raw = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
        const value =
          type === "inlineStr" ? textOf(body) : type === "s" ? (shared[Number(raw)] ?? "") : decode(raw);
        if (value !== "") cells.set(attr(head, "r").replace(/\d+/, ""), value);
      }
      if (cells.size) rows.push(cells);
    }

    const [header = new Map<string, string>(), ...rest] = rows;
    sheets.set(attr(tag, "name"), {
      columns: [...header.values()],
      rows: rest.map((cells) => Object.fromEntries([...header].map(([col, name]) => [name, cells.get(col) ?? ""]))),
    });
  }
  return sheets;
}
