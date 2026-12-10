/**
 * Pagination — Page navigation component for DataTable
 *
 * Renders pagination controls including:
 * - "Showing X to Y of Z results" summary text
 * - Page size selector dropdown
 * - Previous/Next page buttons
 * - Page number buttons for small total page counts
 *
 * Requirements: 3.2
 */

import { useMemo, useState } from 'react';
import { Iconify } from '@/components/Iconify';

export interface PaginationProps {
  /** Current page number (1-based) */
  page: number;
  /** Number of items per page */
  pageSize: number;
  /** Total number of items across all pages */
  totalCount: number;
  /** Available page size options */
  pageSizeOptions?: number[];
  /** Callback when page changes */
  onPageChange: (page: number) => void;
  /** Callback when page size changes */
  onPageSizeChange: (size: number) => void;
}

export function Pagination({
  page,
  pageSize,
  totalCount,
  pageSizeOptions = [10, 20, 25, 50, 100],
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(totalCount / pageSize)),
    [totalCount, pageSize]
  );

  const computedPageSizeOptions = useMemo(() => {
    const optionsSet = new Set(pageSizeOptions);
    if (pageSize && pageSize > 0) {
      optionsSet.add(pageSize);
    }
    return Array.from(optionsSet).sort((a, b) => a - b);
  }, [pageSizeOptions, pageSize]);

  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalCount);

  const isFirstPage = page <= 1;
  const isLastPage = page >= totalPages;
  const [pageSizeOpen, setPageSizeOpen] = useState(false);

  // Generate page numbers to display
  const pageNumbers = useMemo(() => {
    // Show page buttons only when total pages <= 7
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    // For larger page counts, show first, last, and pages around current
    const pages: (number | 'ellipsis')[] = [];

    if (page <= 3) {
      pages.push(1, 2, 3, 4, 'ellipsis', totalPages);
    } else if (page >= totalPages - 2) {
      pages.push(1, 'ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', totalPages);
    }

    return pages;
  }, [page, totalPages]);

  return (
    <div className="flex flex-col gap-4 bg-surface-paper px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-sm text-ink-secondary">
        {totalCount === 0 ? 'No results' : <>Showing <span className="font-medium">{startItem}</span> to <span className="font-medium">{endItem}</span> of <span className="font-medium">{totalCount}</span> results</>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
        <nav className="flex items-center gap-2" aria-label="Pagination">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={isFirstPage}
            aria-label="Previous page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-divider bg-white text-ink-secondary transition-colors hover:border-primary-main hover:text-primary-main disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Iconify icon="arrow-left" width={26} />
          </button>

          {pageNumbers.map((pageNum, idx) => pageNum === 'ellipsis' ? (
            <span key={`ellipsis-${idx}`} className="px-1 text-lg text-ink-secondary" aria-hidden="true">…</span>
          ) : (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-label={`Page ${pageNum}`}
              aria-current={pageNum === page ? 'page' : undefined}
              className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border bg-white px-2 text-sm transition-colors ${pageNum === page ? 'border-primary-main text-primary-main' : 'border-divider text-ink-secondary hover:border-primary-main hover:text-primary-main'}`}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={isLastPage}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-divider bg-white text-ink-secondary transition-colors hover:border-primary-main hover:text-primary-main disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Iconify icon="arrow-right" width={26} />
          </button>
        </nav>

        <div className="relative">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={pageSizeOpen}
            aria-label={`Rows per page: ${pageSize}`}
            onClick={() => setPageSizeOpen((open) => !open)}
            onBlur={(event) => {
              if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) {
                setPageSizeOpen(false);
              }
            }}
            className="flex h-8 min-w-[96px] items-center justify-between gap-2 rounded-md border border-divider bg-white px-2.5 text-xs text-ink-secondary hover:border-primary-main focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-main"
          >
            <span>{pageSize}/Page</span>
            <Iconify icon="chevron-down" width={22} className={`transition-transform ${pageSizeOpen ? 'rotate-180' : ''}`} />
          </button>
          {pageSizeOpen && (
            <div role="listbox" aria-label="Rows per page" className="absolute right-0 top-full z-50 mt-1 max-h-60 min-w-full overflow-y-auto rounded-lg border border-divider bg-white p-1 shadow-z4">
              {computedPageSizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  role="option"
                  aria-selected={size === pageSize}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onPageSizeChange(size);
                    setPageSizeOpen(false);
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-primary-lighter ${size === pageSize ? 'bg-primary-lighter font-medium text-primary-darker' : 'text-ink-primary'}`}
                >
                  {size}/Page
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
