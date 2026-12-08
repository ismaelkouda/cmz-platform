import { Service } from '@angular/core';
import { ExcelExportPort, ExportOptions } from '@cmz/shared-domain';
import { buildXlsx } from './xlsx-writer';

/** Adaptateur navigateur — export `.xlsx` natif, sans mise en forme (legacy `ExcelExportService`). */
@Service()
export class BrowserExcelExportAdapter implements ExcelExportPort {
    async exportToExcel(options: ExportOptions): Promise<void> {
        const { fileName, columns, data, sheetName = 'Export' } = options;

        if (!data.length || !columns.length) {
            return;
        }

        const rows = data.map((item) =>
            columns.map((col) => {
                const value = this.getNestedValue(item, col.field);
                return col.transform ? col.transform(value, item) : value;
            })
        );
        const bytes = buildXlsx(sheetName, [
            columns.map((col) => col.header),
            ...rows,
        ]);
        this.downloadBlob(bytes, `${fileName}_${Date.now()}.xlsx`);
    }

    private getNestedValue(
        obj: Record<string, unknown>,
        path: string
    ): unknown {
        return path.split('.').reduce<unknown>((acc, part) => {
            if (acc && typeof acc === 'object' && part in acc) {
                return (acc as Record<string, unknown>)[part];
            }
            return undefined;
        }, obj);
    }

    private downloadBlob(buffer: BlobPart, filename: string): void {
        const blob = new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
    }
}
