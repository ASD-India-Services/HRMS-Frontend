/**
 * BulkActions — Reusable import/export toolbar for list pages.
 * Shows Import and Export buttons that expand into inline panels.
 * Permission-gated via useHrmsPermissionsContext.
 */

import { HRMSTable } from '@/components/DataTable/HRMSTable';
import { useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import { useHrmsPermissionsContext } from '@/contexts/HrmsPermissionsContext';
import { Button } from '@/components/ui/Button';
import { Iconify } from '@/components/Iconify';

interface ImportResult {
  created: number;
  updated: number;
  errors: { row: number; message: string }[];
}

export interface BulkActionsProps {
  /** API endpoint for CSV export (GET) */
  exportEndpoint: string;
  /** API endpoint for CSV import (POST) — if omitted, import UI is hidden */
  importEndpoint?: string;
  /** CSV column headers for template download */
  csvHeaders: string;
  /** Filename for the exported CSV */
  exportFilename?: string;
  /** Permission required to export */
  exportPermission?: string;
  /** Permission required to import */
  importPermission?: string;
  /** Callback after successful import */
  onImportSuccess?: () => void;
  /** Render a template download control beside the page's primary action. */
  templateActionSlot?: boolean;
}

export function BulkActions({
  exportEndpoint,
  importEndpoint,
  csvHeaders,
  exportFilename = 'export.csv',
  exportPermission,
  importPermission,
  onImportSuccess,
  templateActionSlot = false,
}: BulkActionsProps) {
  const { hasPermission } = useHrmsPermissionsContext();
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [templateTarget, setTemplateTarget] = useState<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Permission checks
  const canExport = !exportPermission || hasPermission(exportPermission);
  const canImport = !importPermission || hasPermission(importPermission);
  const showImport = !!importEndpoint && canImport;

  useEffect(() => {
    if (!templateActionSlot || !showImport) return;
    const findTarget = () => {
      const target = document.querySelector<HTMLElement>('[data-template-action-slot]');
      setTemplateTarget((current) => current === target ? current : target);
    };
    findTarget();
    const observer = new MutationObserver(findTarget);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [templateActionSlot, showImport]);

  // If user can't do either action, render nothing
  if (!canExport && !showImport) return null;

  // ─── Export ────────────────────────────────────────────────────────────────

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const response = await api.get(exportEndpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', exportFilename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setExportError('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  // ─── Import ────────────────────────────────────────────────────────────────

  const importMutation = useMutation({
    mutationFn: async (csvFile: File) => {
      const formData = new FormData();
      formData.append('file', csvFile);
      const response = await api.post<ImportResult>(importEndpoint!, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    },
    onSuccess: (data) => {
      setImportResult(data);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onImportSuccess?.();
    },
  });

  // ─── Template Download ─────────────────────────────────────────────────────

  const handleDownloadTemplate = useCallback(() => {
    const blob = new Blob([csvHeaders + '\n'], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'import_template.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }, [csvHeaders]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setImportResult(null);
    importMutation.reset();
  };

  const handleUpload = () => {
    if (file) importMutation.mutate(file);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar Row */}
      <div className="flex w-full flex-wrap items-center gap-2">
        {/* Export Button */}
        {canExport && (
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon="download" />}
            onClick={handleExport}
            disabled={exporting}
            aria-label="Export CSV"
          >
            {exporting ? 'Exporting...' : 'Export CSV'}
          </Button>
        )}

        {/* Import Button */}
        {showImport && (
          <Button
            variant={showImportPanel ? 'soft' : 'outlined'}
            color={showImportPanel ? 'primary' : 'inherit'}
            startIcon={<Iconify icon="upload" />}
            onClick={() => {
              setShowImportPanel((v) => !v);
              setImportResult(null);
            }}
            aria-expanded={showImportPanel}
            aria-label="Import CSV"
          >
            Import CSV
          </Button>
        )}

        {/* Export Error */}
        {exportError && (
          <span className="text-sm text-error-main">{exportError}</span>
        )}
      </div>

      {showImport && templateActionSlot && templateTarget && createPortal(
          <Button
            variant="outlined"
            color="inherit"
            onClick={handleDownloadTemplate}
            aria-label="Download import template"
            title="Download import template"
            className="!h-9 !w-9 !min-w-0 !px-0"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 9.00195C19.175 9.01406 20.3529 9.11051 21.1213 9.8789C22 10.7576 22 12.1718 22 15.0002V16.0002C22 18.8286 22 20.2429 21.1213 21.1215C20.2426 22.0002 18.8284 22.0002 16 22.0002H16H8C5.17157 22.0002 3.75736 22.0002 2.87868 21.1215C2 20.2429 2 18.8286 2 16.0002V15.0002C2 12.1718 2 10.7576 2.87868 9.87889C3.64706 9.11051 4.82497 9.01406 7 9.00195" />
              <path strokeLinejoin="round" d="M12 2L12 15M15 11.5L12 15L9 11.5" />
            </svg>
          </Button>,
          templateTarget,
        )}

      {/* Import dialog */}
      {showImportPanel && showImport && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-primary/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !importMutation.isPending) setShowImportPanel(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="csv-import-title"
            className="w-full max-w-lg rounded-2xl border border-divider bg-surface-paper p-6 shadow-z20"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="csv-import-title" className="text-lg font-semibold text-ink-primary">Import CSV</h2>
                <p className="mt-1 text-sm text-ink-secondary">Choose a CSV file to upload. Use the template to check the required columns.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportPanel(false)}
                disabled={importMutation.isPending}
                aria-label="Close import dialog"
                className="rounded-md p-1 text-ink-secondary hover:bg-surface-neutral hover:text-ink-primary disabled:opacity-50"
              >
                <Iconify icon="close" width={20} />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Select CSV file to import"
            />
            <div className="flex flex-col items-center rounded-xl border border-dashed border-divider bg-surface-neutral px-5 py-7 text-center">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-paper text-primary-main shadow-z1">
                <Iconify icon="upload" width={22} />
              </span>
              <p className="max-w-full truncate text-sm font-medium text-ink-primary">{file?.name ?? 'No CSV file selected'}</p>
              <p className="mt-1 text-xs text-ink-secondary">CSV files only</p>
              <Button
                type="button"
                variant="outlined"
                color="inherit"
                className="mt-4"
                onClick={() => fileInputRef.current?.click()}
                disabled={importMutation.isPending}
              >
                {file ? 'Choose another file' : 'Choose CSV file'}
              </Button>
            </div>

          {/* Import Error */}
          {importMutation.isError && (
            <p className="mt-2 text-sm text-error-main">
              Upload failed. Please check your file format and try again.
            </p>
          )}

          {/* Import Results */}
          {importResult && (
            <div className="mt-3">
              <div className="flex flex-wrap gap-3">
                <span className="inline-flex items-center rounded-md bg-success-lighter px-2.5 py-1 text-xs font-medium text-success-dark">
                  Created: {importResult.created}
                </span>
                <span className="inline-flex items-center rounded-md bg-primary-lighter px-2.5 py-1 text-xs font-medium text-primary-dark">
                  Updated: {importResult.updated}
                </span>
                {importResult.errors.length > 0 && (
                  <span className="inline-flex items-center rounded-md bg-error-lighter px-2.5 py-1 text-xs font-medium text-error-dark">
                    Errors: {importResult.errors.length}
                  </span>
                )}
              </div>

              {importResult.errors.length > 0 && (
                <div className="mt-2 max-h-40 overflow-auto rounded-md border border-error-light">
                  <HRMSTable className="min-w-full divide-y divide-error-light text-xs">
                    <thead className="bg-error-lighter">
                      <tr>
                        <th className="px-3 py-1.5 text-left font-medium text-error-dark">Row</th>
                        <th className="px-3 py-1.5 text-left font-medium text-error-dark">Error</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-error-lighter">
                      {importResult.errors.map((err, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-1.5 text-error-dark">{err.row}</td>
                          <td className="px-3 py-1.5 text-error-dark">{err.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </HRMSTable>
                </div>
              )}
            </div>
          )}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outlined" color="inherit" onClick={() => setShowImportPanel(false)} disabled={importMutation.isPending}>
                Cancel
              </Button>
              <Button onClick={handleUpload} disabled={!file || importMutation.isPending}>
                {importMutation.isPending ? 'Uploading...' : 'Upload CSV'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
