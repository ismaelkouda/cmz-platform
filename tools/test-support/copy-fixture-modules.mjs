import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import ts from 'typescript';

// Parcourt les imports relatifs, y compris ceux des dossiers déjà copiés.
export async function copyFixtureModules(
    sourceRoot,
    targetRoot,
    entrypoints,
    copiedDirectories = []
) {
    const modules = new Set(entrypoints);
    for (const module of modules) {
        const source = join(sourceRoot, module);
        const { importedFiles } = ts.preProcessFile(
            await readFile(source, 'utf8'),
            true,
            true
        );
        for (const { fileName } of importedFiles) {
            if (fileName.startsWith('./') || fileName.startsWith('../')) {
                modules.add(join(dirname(module), fileName));
            }
        }
        if (
            !copiedDirectories.some((directory) =>
                module.startsWith(`${directory}/`)
            )
        ) {
            const target = join(targetRoot, module);
            await mkdir(dirname(target), { recursive: true });
            await copyFile(source, target);
        }
    }
}
