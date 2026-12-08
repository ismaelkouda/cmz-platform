/**
 * Écrivain `.xlsx` natif minimal : une feuille, texte en `inlineStr`, nombres
 * en `<v>`, AUCUNE mise en forme (l'utilisateur met en forme dans Excel).
 * Archive zip sans compression (stored), avec CRC32 et répertoire central.
 */
const encoder = new TextEncoder();

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (const byte of bytes) {
        crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

/** Retire les contrôles interdits en XML 1.0 (sauf \t \n \r), tronque, échappe. */
function xmlText(value: string, max: number): string {
    return Array.from(value)
        .filter((ch) => ch >= ' ' || '\t\n\r'.includes(ch))
        .join('')
        .slice(0, max)
        .replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** Colonne 0 → A, 25 → Z, 26 → AA. */
function column(index: number): string {
    let name = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
        name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    }
    return name;
}

/** Texte en `inlineStr` (jamais une formule, même avec `=`), nombre en `<v>`. */
function cell(value: unknown, ref: string): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number' && Number.isFinite(value)) {
        return `<c r="${ref}"><v>${value}</v></c>`;
    }
    let text = String(value);
    if (value instanceof Date) {
        text = Number.isNaN(value.getTime()) ? '' : value.toISOString();
    }
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlText(text, 32_767)}</t></is></c>`;
}

const row = (values: unknown[], r: number) =>
    `<row r="${r + 1}">${values.map((v, c) => cell(v, column(c) + (r + 1))).join('')}</row>`;

/** Champs zip en petit-boutiste ; `sizes` donne la taille de chacun (2 ou 4). */
function le(sizes: string, ...values: number[]): Uint8Array {
    const out = new Uint8Array([...sizes].reduce((n, s) => n + Number(s), 0));
    const view = new DataView(out.buffer);
    let at = 0;
    values.forEach((value, i) => {
        if (sizes[i] === '4') view.setUint32(at, value, true);
        else view.setUint16(at, value, true);
        at += Number(sizes[i]);
    });
    return out;
}

/** Version 2.0, aucun drapeau, stored, 00:00 le 1980-01-01. */
const HEAD = [20, 0, 0, 0, 0x21];

function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
    const local: Uint8Array[] = [];
    const central: Uint8Array[] = [];
    const entries = Object.entries(files);
    let offset = 0;
    for (const [path, content] of entries) {
        const name = encoder.encode(path);
        const data = encoder.encode(content);
        const size = data.length;
        const entry = [...HEAD, crc32(data), size, size, name.length, 0];
        const tail = [0, 0, 0, 0, offset]; // commentaire, disque, attributs, position
        local.push(le('42222244422', 0x04034b50, ...entry), name, data);
        central.push(
            le('42222224442222244', 0x02014b50, 20, ...entry, ...tail),
            name
        );
        offset += 30 + name.length + size;
    }
    const cdSize = central.reduce((n, part) => n + part.length, 0);
    const n = entries.length;
    const end = le('42222442', 0x06054b50, 0, 0, n, n, cdSize, offset, 0);
    const out = new Uint8Array(offset + cdSize + end.length);
    let at = 0;
    for (const part of [...local, ...central, end]) {
        out.set(part, at);
        at += part.length;
    }
    return out;
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PKG = 'http://schemas.openxmlformats.org/package/2006';
const REL =
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** Classeur d'une feuille ; `rows[0]` est la ligne d'en-tête. */
export function buildXlsx(
    sheetName: string,
    rows: unknown[][]
): Uint8Array<ArrayBuffer> {
    const name = xmlText(sheetName.replace(/[[\]:*?/\\]/g, ''), 31) || 'Export';
    return zip({
        '[Content_Types].xml': `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/></Types>`,
        '_rels/.rels': `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
        'xl/workbook.xml': `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
        'xl/worksheets/sheet1.xml': `${XML}<worksheet xmlns="${MAIN}"><sheetData>${rows.map(row).join('')}</sheetData></worksheet>`,
    });
}
