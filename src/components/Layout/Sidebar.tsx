/**
 * Sidebar Navigation
 *
 * Minimal-style collapsible sidebar with Iconify icons, expandable nav groups,
 * and active state highlighting. Responsive behavior:
 * - Desktop (lg+): always visible, collapsible to icon-only mode
 * - Tablet (md): icon-only mode by default
 * - Mobile (<md): hamburger menu with overlay
 *
 * Collapsed state UX:
 * - Icons centered with hover tooltip showing label
 * - Thin divider lines between groups
 * - Larger click targets for icons
 *
 * Requirements: 16.1, 16.2, 16.3, 16.4
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { usePermissions, useUser } from '@platform/auth-sdk';
import { useHrmsPermissionsContext } from '@/contexts/HrmsPermissionsContext';
import type { AccessibilityFeatureKey } from '@/hooks/useHrmsPermissions';
import { getFilteredNavigation, navigationConfig, type NavGroup } from '@/config/navigation';
import { Iconify } from '@/components/Iconify';
import { IconButton } from '@/components/ui/Button';
import { NavIcon } from './NavIcon';
import digiHrmsMark from '@/assets/Icon just logo.png';
import digiHrmsWordmark from '@/assets/Icon.png';

interface SidebarProps {
  isOpen: boolean;
  isCollapsed: boolean;
  onClose: () => void;
  onToggleCollapse: () => void;
}

/** Shared item styles (expanded and mini). */
const itemBase = 'group relative flex items-center transition-colors duration-150';
const itemActive = 'bg-grey-100 text-ink-primary font-bold';
const itemIdle = 'text-black font-medium hover:bg-grey-100 hover:text-black';
const itemExpanded = `${itemBase} gap-4 rounded-lg px-3 min-h-11 text-sm`;
const itemMini = `${itemBase} mx-auto h-11 w-11 justify-center rounded-lg`;

/** Hover tooltip shown in mini mode. */
function MiniTooltip({ label }: { label: string }) {
  return (
    <span className="pointer-events-none absolute left-full z-50 ml-3 hidden items-center whitespace-nowrap rounded-lg bg-grey-800 px-2.5 py-1.5 text-xs font-medium text-primary-contrast shadow-z8 group-hover:flex">
      {label}
    </span>
  );
}

export function Sidebar({ isOpen, isCollapsed, onClose, onToggleCollapse }: SidebarProps) {
  const { hasFeature } = usePermissions();
  const { role } = useUser();
  const { hasPermission, canAccessFeature, roleName } = useHrmsPermissionsContext();
  const location = useLocation();

  // Admin roles bypass permission and feature checks (full access)
  const normalizedRole = (roleName || role || '').toLowerCase().trim();
  const isAdmin =
    normalizedRole === 'org_admin' ||
    normalizedRole === 'admin' ||
    normalizedRole === 'administrator' ||
    normalizedRole === 'org admin' ||
    normalizedRole === 'superadmin' ||
    normalizedRole === 'hr' ||
    normalizedRole === 'hr_manager' ||
    normalizedRole === 'hr manager';

  // org_admin and other admin roles see everything; other roles are checked against their actual permissions
  const effectiveHasPermission = useCallback(
    (perm: string) => (isAdmin ? true : hasPermission(perm)),
    [isAdmin, hasPermission],
  );

  const effectiveHasFeature = useCallback(
    (flag: string) => (isAdmin ? true : hasFeature(flag)),
    [isAdmin, hasFeature],
  );

  const effectiveCanAccessFeature = useCallback(
    (key: AccessibilityFeatureKey) => (isAdmin ? true : canAccessFeature(key)),
    [isAdmin, canAccessFeature],
  );

  // Filter navigation based on HRMS permissions, accessibility restrictions, and feature flags
  const visibleGroups = useMemo(
    () => getFilteredNavigation(effectiveHasPermission, effectiveHasFeature, effectiveCanAccessFeature),
    [effectiveHasPermission, effectiveHasFeature, effectiveCanAccessFeature],
  );

  // Resolve a single module for the current path. Exact sidebar links take
  // precedence; for detail routes, use the longest route-boundary prefix.
  const routeGroupLabel = navigationConfig
    .flatMap((group) => group.items.map((item) => ({ group, href: item.href })))
    .filter(({ href }) =>
      location.pathname === href || (href !== '/' && location.pathname.startsWith(`${href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.group.label;
  const visibleGroupLabels = visibleGroups.map((group) => group.label).join('|');

  // Keep the current module expanded by default, with the other modules collapsed.
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    visibleGroups.forEach((g) => {
      initial[g.label] = g.label === routeGroupLabel;
    });
    return initial;
  });
  const [selectedGroupLabel, setSelectedGroupLabel] = useState(routeGroupLabel);

  // Ensure active route's group stays expanded upon route changes. Use the
  // label as the dependency because getFilteredNavigation returns a new array
  // on each render; depending on that array causes an update loop.
  useEffect(() => {
    setExpandedGroups(Object.fromEntries(visibleGroups.map((group) => [group.label, group.label === routeGroupLabel])));
    setSelectedGroupLabel(routeGroupLabel);
  }, [routeGroupLabel, visibleGroupLabels]);

  const toggleGroup = (label: string) => {
    setSelectedGroupLabel(label);
    if (isCollapsed) {
      onToggleCollapse();
      setExpandedGroups(Object.fromEntries(visibleGroups.map((group) => [group.label, group.label === label])));
      return;
    }
    setExpandedGroups((prev) => ({
      ...Object.fromEntries(visibleGroups.map((group) => [group.label, false])),
      [label]: !prev[label],
    }));
  };

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-grey-800/50 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col shrink-0 bg-surface-paper border-r border-dashed border-divider
          transform transition-all duration-200 ease-in-out
          ${isCollapsed ? 'w-nav-mini' : 'w-nav'}
          lg:translate-x-0 lg:static lg:z-auto
          md:translate-x-0 md:static md:z-auto
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
        aria-label="Sidebar navigation"
      >
        {/* Logo area */}
        <div className={`flex h-header shrink-0 items-center ${isCollapsed ? 'justify-center px-2' : 'justify-between px-5'}`}>
          {isCollapsed ? (
            <img
              src={digiHrmsMark}
              alt="Digi HRMS"
              className="h-10 w-10 object-contain"
            />
          ) : (
            <>
              <img
                src={digiHrmsWordmark}
                alt="Digi HRMS"
                className="h-10 w-[210px] object-contain object-left"
              />
              <IconButton
                icon="chevron-right"
                size="small"
                onClick={onToggleCollapse}
                className="hidden !h-8 !w-8 flex-shrink-0 !rounded-full !border !border-divider !bg-surface-paper !text-ink-secondary !shadow-sm hover:!bg-surface-subtle md:inline-flex"
                aria-label="Collapse sidebar"
              />
            </>
          )}
        </div>

        {/* Expand button when collapsed */}
        {isCollapsed && (
          <div className="flex justify-center pb-2">
            <IconButton
              icon="chevron-right"
              size="small"
              onClick={onToggleCollapse}
              className="hidden !h-8 !w-8 !rounded-full !border !border-divider !bg-surface-paper !text-ink-secondary !shadow-sm hover:!bg-surface-subtle md:inline-flex"
              aria-label="Expand sidebar"
            />
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 pb-3 pt-1" aria-label="Main navigation">
          <div className={isCollapsed ? 'space-y-1' : 'space-y-2'}>
            {!isCollapsed && (
              <div className="px-3 pb-2 pt-3 text-xs font-medium text-ink-secondary">Main Menu</div>
            )}
            {visibleGroups.map((group, groupIdx) => {
              const groupExpanded = Boolean(expandedGroups[group.label]);
              const groupActive = group.label === selectedGroupLabel;

              return (
                <div key={group.label}>
                  {/* Group divider in collapsed mode */}
                  {isCollapsed && groupIdx > 0 && (
                    <div className="mx-2 my-2 border-t border-dashed border-divider" />
                  )}

                  {group.isDirectLink ? (
                    <NavLink
                      to={group.items[0].href}
                      end
                      onClick={() => {
                        setSelectedGroupLabel(group.label);
                        onClose();
                      }}
                      className={isCollapsed
                        ? `${itemMini} ${groupActive ? itemActive : itemIdle}`
                        : `${itemExpanded} ${groupActive ? itemActive : itemIdle}`
                      }
                      aria-label={isCollapsed ? group.label : undefined}
                    >
                      {group.icon && <NavIcon name={group.icon} className="h-5 w-5 flex-shrink-0" />}
                      {!isCollapsed && <span className="truncate">{group.label}</span>}
                      {isCollapsed && <MiniTooltip label={group.label} />}
                    </NavLink>
                  ) : (
                    <>

                      {/* Top-level module */}
                      {!isCollapsed && (
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.label)}
                          aria-expanded={groupExpanded}
                          className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm transition-colors ${groupActive ? 'bg-grey-100 font-bold text-ink-primary' : 'text-ink-primary hover:bg-grey-100'}`}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            {group.icon && <NavIcon name={group.icon} className="h-5 w-5 flex-shrink-0" />}
                            {group.label}
                          </span>
                          <Iconify
                            icon={groupExpanded ? 'chevron-down' : 'chevron-right'}
                            width={16}
                            className="shrink-0 text-ink-primary"
                          />
                        </button>
                      )}

                      {isCollapsed && (
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.label)}
                          aria-label={`Expand ${group.label} navigation`}
                          className={`${itemMini} ${groupActive ? itemActive : itemIdle}`}
                        >
                          {group.icon && <NavIcon name={group.icon} className="h-6 w-6 flex-shrink-0" />}
                          <MiniTooltip label={group.label} />
                        </button>
                      )}

                      {/* Group items */}
                      {!isCollapsed && groupExpanded && (
                        <ul className="relative ml-6 mt-1 space-y-1 pt-1">
                          {group.items.length > 1 && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute left-0 top-5 bottom-5 w-px bg-grey-300"
                            />
                          )}
                          {group.items.map((item) => (
                            <li key={item.href} className="relative ml-4">
                              <NavLink
                                to={item.href}
                                end
                                onClick={onClose}
                                className={({ isActive }) =>
                                  `relative flex min-h-10 items-center rounded-lg px-3 text-sm transition-colors ${isActive ? 'bg-grey-100 font-bold text-ink-primary' : 'text-ink-primary hover:bg-grey-100'}`
                                }
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute -left-4 top-1/2 h-px w-4 -translate-y-1/2 bg-grey-300"
                                />
                                <span className="truncate">{item.label}</span>
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

      </aside>
    </>
  );
}
