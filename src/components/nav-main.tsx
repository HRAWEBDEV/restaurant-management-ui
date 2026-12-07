"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IoIosSearch } from "react-icons/io";
import { FaBookBookmark } from "react-icons/fa6";
import Highlighter from "react-highlight-words";

import { getNavIcon } from "@/app/[lang]/(panel)/utils/get-nav-icon";
import { getTenantBasePath } from "@/app/[lang]/(panel)/utils/get-tenant-base-path";
import { NoResults } from "@/app/[lang]/(panel)/components/NoResults";

import type { NavMainItem } from "./app-sidebar";
import { Field } from "./ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./ui/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { Button } from "./ui/button";
import { cn } from "cn";

type NavMainProps = {
  items: NavMainItem[];
  label?: string;
  query?: string;
  notFoundLabel?: string;
  bookmarkLabel?: string;
  bookmarkedUrls?: ReadonlySet<string>;
  onBookmarkToggle?: (item: NavMainItem) => void;
  onlyBookmarks?: boolean;
};

type NavSearchLabels = {
  placeholder: string;
  bookmarks: string;
};

type NavSearchProps = {
  labels: NavSearchLabels;
  query: string;
  onQueryChange: (query: string) => void;
  onlyBookmarks: boolean;
  onToggleBookmarks: () => void;
};

function filterNavItems(
  items: NavMainItem[],
  query: string,
  bookmarkedUrls?: ReadonlySet<string>,
  onlyBookmarks = false,
): NavMainItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (title: string) =>
    !normalizedQuery || title.toLowerCase().includes(normalizedQuery);

  if (onlyBookmarks && bookmarkedUrls) {
    return items.reduce<NavMainItem[]>((filtered, item) => {
      if (!item.items?.length) {
        if (bookmarkedUrls.has(item.url) && matchesQuery(item.title)) {
          filtered.push(item);
        }

        return filtered;
      }

      const bookmarkedSubItems = item.items.filter(
        (subItem) =>
          bookmarkedUrls.has(subItem.url) && matchesQuery(subItem.title),
      );

      if (bookmarkedSubItems.length) {
        filtered.push({ ...item, items: bookmarkedSubItems });
      }

      return filtered;
    }, []);
  }

  if (!normalizedQuery) {
    return items;
  }

  return items.reduce<NavMainItem[]>((filtered, item) => {
    const isTitleMatch = matchesQuery(item.title);
    const matchingSubItems = item.items?.filter((subItem) =>
      matchesQuery(subItem.title),
    );

    if (isTitleMatch) {
      filtered.push(item);
    } else if (matchingSubItems?.length) {
      filtered.push({ ...item, items: matchingSubItems });
    }

    return filtered;
  }, []);
}

export function NavSearch({
  labels,
  query,
  onQueryChange,
  onlyBookmarks,
  onToggleBookmarks,
}: NavSearchProps) {
  return (
    <div className="p-2 bg-sidebar sticky top-0 z-3 group-data-[collapsible=icon]:hidden">
      <Field>
        <InputGroup className="bg-background">
          <InputGroupInput
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
          />
          <InputGroupAddon align="inline-start">
            <IoIosSearch className="size-5" />
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={labels.bookmarks}
                    aria-pressed={onlyBookmarks}
                    data-only-bookmarks={onlyBookmarks}
                    onClick={onToggleBookmarks}
                    className="text-neutral-500/60 data-[only-bookmarks='true']:text-amber-500"
                  >
                    <FaBookBookmark className="size-4" />
                  </Button>
                }
              />
              <TooltipContent>{labels.bookmarks}</TooltipContent>
            </Tooltip>
          </InputGroupAddon>
        </InputGroup>
      </Field>
    </div>
  );
}

function HighlightedTitle({ title, query }: { title: string; query: string }) {
  if (!query) {
    return <span>{title}</span>;
  }

  return (
    <Highlighter
      autoEscape
      textToHighlight={title}
      searchWords={[query]}
      highlightClassName="rounded-xs bg-primary/15 text-primary"
    />
  );
}

export function NavMain({
  items,
  label,
  query = "",
  notFoundLabel,
  bookmarkLabel,
  bookmarkedUrls,
  onBookmarkToggle,
  onlyBookmarks = false,
}: NavMainProps) {
  const trimmedQuery = query.trim();
  const filteredItems = filterNavItems(
    items,
    query,
    bookmarkedUrls,
    onlyBookmarks,
  );
  const isSearching = trimmedQuery.length > 0;
  const pathname = usePathname();
  const tenantBasePath = getTenantBasePath(pathname);
  const buildHref = (url: string) =>
    tenantBasePath ? `${tenantBasePath}/${url}` : null;

  const isUrlActive = (url: string) => {
    const href = buildHref(url);

    if (!href) {
      return false;
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeButtonClassName =
    "data-active:bg-primary data-active:text-primary-foreground data-active:hover:bg-primary data-active:hover:text-primary-foreground data-active:active:bg-primary data-active:active:text-primary-foreground";

  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {filteredItems.length === 0 && notFoundLabel ? (
          <NoResults
            label={notFoundLabel}
            searchText={isSearching ? trimmedQuery : undefined}
          />
        ) : null}
        {filteredItems.map((item) =>
          item.items?.length ? (
            <Collapsible
              key={item.title}
              defaultOpen={
                item.isActive ||
                item.items.some((subItem) => isUrlActive(subItem.url)) ||
                isSearching ||
                onlyBookmarks
              }
              className="group/collapsible"
              render={<SidebarMenuItem />}
            >
              <CollapsibleTrigger
                className="gap-3 min-h-10"
                render={
                  <SidebarMenuButton
                    tooltip={item.title}
                    className="gap-3 min-h-10"
                  />
                }
              >
                {getNavIcon(item.url, {
                  className: "size-7! group-data-[collapsible=icon]:size-4!",
                })}
                <span className="truncate">
                  <HighlightedTitle title={item.title} query={trimmedQuery} />
                </span>
                <ChevronRightIcon className="ms-auto transition-transform duration-200 group-data-open/collapsible:rotate-90 rtl:-scale-x-100 rtl:group-data-open/collapsible:-rotate-90" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub className="pe-0">
                  {item.items.map((subItem) => (
                    <SidebarMenuSubItem key={subItem.title}>
                      <SidebarMenuSubButton
                        className={cn("min-h-10", activeButtonClassName)}
                        isActive={isUrlActive(subItem.url)}
                        render={
                          buildHref(subItem.url) ? (
                            <Link href={buildHref(subItem.url)!} />
                          ) : undefined
                        }
                      >
                        <HighlightedTitle
                          title={subItem.title}
                          query={trimmedQuery}
                        />
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label={bookmarkLabel}
                          aria-pressed={
                            bookmarkedUrls?.has(subItem.url) ?? false
                          }
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            onBookmarkToggle?.(subItem);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              event.stopPropagation();
                              onBookmarkToggle?.(subItem);
                            }
                          }}
                          className={cn(
                            "ms-auto inline-flex shrink-0 items-center justify-center rounded-xs text-neutral-500/60 outline-hidden hover:text-neutral-500 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                            bookmarkedUrls?.has(subItem.url) &&
                              "text-amber-500",
                          )}
                        >
                          <FaBookBookmark className="size-4!" />
                        </span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              </CollapsibleContent>
            </Collapsible>
          ) : (
            <SidebarMenuItem key={item.title} className="">
              <SidebarMenuButton
                tooltip={item.title}
                className={cn("gap-3 min-h-10", activeButtonClassName)}
                isActive={isUrlActive(item.url)}
                render={
                  buildHref(item.url) ? (
                    <Link href={buildHref(item.url)!} />
                  ) : undefined
                }
              >
                {getNavIcon(item.url, {
                  className: cn(
                    "size-7! group-data-[collapsible=icon]:size-4!",
                    item.url === "new-order" ? "scale-130" : "",
                  ),
                })}
                <span className="truncate">
                  <HighlightedTitle title={item.title} query={trimmedQuery} />
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={bookmarkLabel}
                  aria-pressed={bookmarkedUrls?.has(item.url) ?? false}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onBookmarkToggle?.(item);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.stopPropagation();
                      onBookmarkToggle?.(item);
                    }
                  }}
                  className={cn(
                    "ms-auto inline-flex shrink-0 items-center justify-center rounded-xs text-neutral-500/60 outline-hidden hover:text-neutral-500 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    bookmarkedUrls?.has(item.url) && "text-amber-500",
                  )}
                >
                  <FaBookBookmark className="size-4! group-data-[collapsible=icon]:size-3!" />
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ),
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export type { NavMainProps, NavSearchLabels, NavSearchProps };
