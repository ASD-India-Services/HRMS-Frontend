import { ButtonLink } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Iconify } from '@/components/Iconify';
import { Can } from '@/components/Can';
import { useAnnouncements } from '@/hooks/useAnnouncements';
import { useHRSettings } from '@/hooks/useHRSettings';
import { formatDate } from '@/utils/formatters';

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function AnnouncementsWidget() {
  const { data: hrSettings } = useHRSettings();
  const showOnDashboard = hrSettings?.announcement_settings?.show_on_dashboard ?? true;

  const { data, isLoading } = useAnnouncements({
    status: 'active',
    page: 1,
    page_size: 4,
  });

  if (!showOnDashboard) return null;

  const items = data?.results ?? [];

  return (
    <Can permissions={['announcements.view']}>
      <Card>
        <CardHeader
          title="Company Announcements"
          action={
            <ButtonLink
              to="/announcements"
              variant="text"
              size="small"
              endIcon={<Iconify icon="arrow-right" />}
            >
              View All
            </ButtonLink>
          }
        />
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <div className="h-12 animate-pulse rounded bg-surface-neutral" />
              <div className="h-12 animate-pulse rounded bg-surface-neutral" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex items-center justify-between rounded-lg bg-surface-neutral p-3 text-xs text-ink-secondary">
              <span>No active announcements right now.</span>
              <ButtonLink to="/announcements" variant="text" size="small">
                Open Board
              </ButtonLink>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.slice(0, 3).map((item) => (
                <ButtonLink
                  key={item.id}
                  to={`/announcements?view=${item.id}`}
                  variant="text"
                  color="inherit"
                  className="!h-auto !w-full !justify-between !rounded-lg bg-surface-neutral !p-3 text-left hover:bg-grey-200/70"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <div className="flex items-center gap-2">
                      {item.is_pinned && (
                        <span className="rounded bg-primary-lighter px-1.5 py-0.5 text-[10px] font-semibold text-primary-dark">
                          Pinned
                        </span>
                      )}
                      <span className="truncate text-xs font-semibold text-ink-primary">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-normal text-ink-secondary">
                      {stripHtml(item.description || '')}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-normal text-ink-disabled">
                    {item.expire_date ? `Exp ${formatDate(item.expire_date)}` : formatDate(item.created_at)}
                  </span>
                </ButtonLink>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Can>
  );
}
