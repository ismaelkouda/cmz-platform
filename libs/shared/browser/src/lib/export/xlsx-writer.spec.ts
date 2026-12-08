// @vitest-environment jsdom
import { crc32 as zlibCrc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildXlsx } from './xlsx-writer';

/**
 * Le fichier est relu ici sans l'écrivain : zip parcouru octet par octet
 * (en-têtes locaux, répertoire central, fin de répertoire), CRC recalculé par
 * `node:zlib`, XML relu par le `DOMParser` strict de jsdom.
 */
const PARTS = [
    '[Content_Types].xml',
    '_rels/.rels',
    'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels',
    'xl/worksheets/sheet1.xml',
];

interface Entry {
    name: string;
    method: number;
    crc: number;
    data: Uint8Array;
}

function readZip(bytes: Uint8Array): Entry[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    expect(at + view.getUint32(end + 12, true)).toBe(end);
    const entries: Entry[] = [];
    for (let i = 0; i < count; i++) {
        expect(view.getUint32(at, true)).toBe(0x02014b50);
        const nameLength = view.getUint16(at + 28, true);
        const name = new TextDecoder().decode(
            bytes.subarray(at + 46, at + 46 + nameLength)
        );
        const crc = view.getUint32(at + 16, true);
        const size = view.getUint32(at + 24, true);
        const local = view.getUint32(at + 42, true);
        expect(view.getUint32(local, true)).toBe(0x04034b50);
        expect(view.getUint32(local + 14, true)).toBe(crc);
        expect(view.getUint32(local + 18, true)).toBe(size);
        expect(view.getUint32(local + 22, true)).toBe(size);
        expect(view.getUint32(at + 20, true)).toBe(size);
        const start = local + 30 + view.getUint16(local + 26, true);
        entries.push({
            name,
            method: view.getUint16(local + 8, true),
            crc,
            data: bytes.subarray(start, start + size),
        });
        at += 46 + nameLength;
    }
    return entries;
}

const raw = (bytes: Uint8Array, name: string) =>
    new TextDecoder().decode(readZip(bytes).find((e) => e.name === name)?.data);

function part(bytes: Uint8Array, name: string): Document {
    const doc = new DOMParser().parseFromString(
        raw(bytes, name),
        'application/xml'
    );
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    return doc;
}

/** Cellules de la feuille : référence → { type, texte ou valeur }. */
function cells(
    bytes: Uint8Array
): Map<string, { t: string | null; text: string }> {
    const doc = part(bytes, 'xl/worksheets/sheet1.xml');
    expect(doc.getElementsByTagName('f')).toHaveLength(0);
    return new Map(
        Array.from(doc.getElementsByTagName('c')).map((c) => [
            c.getAttribute('r') ?? '',
            { t: c.getAttribute('t'), text: c.textContent ?? '' },
        ])
    );
}

const sheetName = (bytes: Uint8Array) =>
    part(bytes, 'xl/workbook.xml')
        .getElementsByTagName('sheet')[0]
        .getAttribute('name');

describe('buildXlsx', () => {
    const file = buildXlsx('Feuille', [
        ['Nom', 'Âge'],
        ['Awa', 31],
    ]);

    it('produit un zip stored à 5 parties, répertoire central cohérent', () => {
        const entries = readZip(file);
        expect(entries.map((e) => e.name)).toEqual(PARTS);
        for (const entry of entries) expect(entry.method).toBe(0);
    });

    it('chaque entrée porte le CRC32 recalculé indépendamment', () => {
        for (const entry of readZip(file)) {
            expect(entry.crc).toBe(zlibCrc32(entry.data));
        }
    });

    it('chaque partie est un XML bien formé', () => {
        for (const name of PARTS) part(file, name);
    });

    it('écrit le texte en inlineStr et les nombres en valeur numérique', () => {
        const c = cells(
            buildXlsx('x', [['texte', 42, '42', -1.5, Number.NaN]])
        );
        expect(c.get('A1')).toEqual({ t: 'inlineStr', text: 'texte' });
        expect(c.get('B1')).toEqual({ t: null, text: '42' });
        expect(c.get('C1')).toEqual({ t: 'inlineStr', text: '42' });
        expect(c.get('D1')).toEqual({ t: null, text: '-1.5' });
        expect(c.get('E1')).toEqual({ t: 'inlineStr', text: 'NaN' });
    });

    it('échappe & < > " et apostrophe', () => {
        const value = `a & b < c > d " e ' f`;
        const escaped = buildXlsx('x', [[value]]);
        expect(cells(escaped).get('A1')?.text).toBe(value);
        expect(raw(escaped, 'xl/worksheets/sheet1.xml')).toContain(
            'a &#38; b &#60; c &#62; d &#34; e &#39; f'
        );
        expect(sheetName(buildXlsx(`l'été & co`, [['x']]))).toBe(`l'été & co`);
    });

    it('retire les caractères interdits en XML 1.0, garde tabulation et sauts de ligne', () => {
        const cleaned = buildXlsx('x', [
            ['a\u0000b\u0008c\u000bd\u001fe\tf\ng\rh'],
        ]);
        expect(raw(cleaned, 'xl/worksheets/sheet1.xml')).toContain(
            '>abcde\tf\ng\rh<'
        );
        // Tout lecteur XML normalise \r en \n (XML 1.0, §2.11).
        expect(cells(cleaned).get('A1')?.text).toBe('abcde\tf\ng\nh');
    });

    it('tronque une cellule à 32 767 caractères', () => {
        const text = cells(buildXlsx('x', [['é'.repeat(40_000)]])).get(
            'A1'
        )?.text;
        expect(text).toBe('é'.repeat(32_767));
    });

    it('nom de feuille : sans []:*?/\\, 31 caractères au plus, « Export » si vide', () => {
        expect(sheetName(buildXlsx('a[b]c:d*e?f/g\\h', [['x']]))).toBe(
            'abcdefgh'
        );
        expect(sheetName(buildXlsx('n'.repeat(40), [['x']]))).toBe(
            'n'.repeat(31)
        );
        expect(sheetName(buildXlsx('[]', [['x']]))).toBe('Export');
    });

    it('nomme les colonnes au-delà de Z (AA, AB… ZZ, AAA)', () => {
        const refs = Array.from(
            cells(buildXlsx('x', [Array(703).fill(1)])).keys()
        );
        expect(refs.slice(24, 28)).toEqual(['Y1', 'Z1', 'AA1', 'AB1']);
        expect(refs.slice(700)).toEqual(['ZY1', 'ZZ1', 'AAA1']);
    });

    it('laisse vide la cellule d’une valeur nulle ou indéfinie', () => {
        const c = cells(buildXlsx('x', [['a', null, undefined, 'd']]));
        expect(Array.from(c.keys())).toEqual(['A1', 'D1']);
    });

    it('écrit une date en texte ISO, une date invalide en texte vide', () => {
        const c = cells(
            buildXlsx('x', [
                [new Date(Date.UTC(2026, 11, 8, 9, 30)), new Date(Number.NaN)],
            ])
        );
        expect(c.get('A1')).toEqual({
            t: 'inlineStr',
            text: '2026-12-08T09:30:00.000Z',
        });
        expect(c.get('B1')).toEqual({ t: 'inlineStr', text: '' });
    });

    it('garde en TEXTE une valeur qui commence par =', () => {
        const c = cells(buildXlsx('x', [['=SUM(A1:A2)', '=1+1']]));
        expect(c.get('A1')).toEqual({ t: 'inlineStr', text: '=SUM(A1:A2)' });
        expect(c.get('B1')).toEqual({ t: 'inlineStr', text: '=1+1' });
    });
});
