"use client";

import * as React from "react";

import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import {
  ORGANIZATION_ROLES,
  WORKSPACE_ROLES,
  type PermissionLevel,
} from "@/app/[lang]/(panel)/workspaces/services/permission-service";
import { useLocale } from "@/internalization/locale-context";
import { useDictionary } from "@/services/dictionary-context";
import { formatTemplate } from "@/lib/format-template";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";

type RolesAccessPanelProps = React.ComponentProps<"div">;

type PermissionGroup = {
  domain: string;
  permissions: string[];
};

/**
 * The selectable roles per permission level, in the engine's own order; the
 * catalog's `partialRecord` may omit a role without grants, so the options
 * are narrowed to the roles actually present in the response.
 */
const LEVEL_ROLES: Record<PermissionLevel, readonly string[]> = {
  organization: ORGANIZATION_ROLES,
  workspace: WORKSPACE_ROLES,
};

/**
 * Groups grants by their domain prefix (first `:` segment), preserving the
 * engine's catalog order — domains appear in first-appearance order and the
 * grants inside each group keep their original order.
 */
function groupGrantsByDomain(grants: string[]): PermissionGroup[] {
  const groups: PermissionGroup[] = [];
  const byDomain = new Map<string, PermissionGroup>();

  for (const permission of grants) {
    const domain = permission.split(":")[0] ?? permission;
    const existing = byDomain.get(domain);

    if (existing) {
      existing.permissions.push(permission);
    } else {
      const group: PermissionGroup = { domain, permissions: [permission] };

      byDomain.set(domain, group);
      groups.push(group);
    }
  }

  return groups;
}

function RolesAccessPanel({ className, ...props }: RolesAccessPanelProps) {
  const { shared, settings } = useDictionary();
  const rolesAccess = settings.rolesAccess;
  const { levels } = usePermissions();
  const { tag: localeTag } = useLocale();
  const [level, setLevel] = React.useState<PermissionLevel>("organization");
  const [selectedRole, setSelectedRole] = React.useState<string | null>(null);

  const roleMap = levels?.[level].roles ?? null;
  const roleOptions = roleMap
    ? LEVEL_ROLES[level].filter((role) => role in roleMap)
    : [];
  // A selected role is only kept while it belongs to the active level;
  // otherwise the level's first role takes over without an effect.
  const activeRole =
    selectedRole && roleOptions.includes(selectedRole)
      ? selectedRole
      : (roleOptions[0] ?? null);
  const grants =
    levels && activeRole
      ? ((roleMap as Record<string, string[] | undefined>)[activeRole] ?? [])
      : [];
  const groups = groupGrantsByDomain(grants);

  const getRoleLabel = (role: string) => {
    const roleLabels =
      level === "organization"
        ? shared.organization.roles
        : shared.workspace.roles;

    return (roleLabels as Record<string, string>)[role] ?? role;
  };
  const getDomainLabel = (domain: string) =>
    (rolesAccess.domains as Record<string, string | undefined>)[domain] ??
    domain;
  const getPermissionLabel = (permission: string) =>
    (rolesAccess.permissions as Record<string, string | undefined>)[
      permission
    ] ?? permission;

  const roleFilterItems = ComboboxPrimitive.createItems(roleOptions, {
    getValue: (value) => value,
    getLabel: getRoleLabel,
  });

  if (!levels) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <Spinner className="size-6" />
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{rolesAccess.title}</h2>
        <Badge variant="secondary" className="tabular-nums">
          {formatTemplate(rolesAccess.grantsCount, {
            count: new Intl.NumberFormat(localeTag).format(grants.length),
          })}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {rolesAccess.description}
      </p>
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-2 bg-background px-4 pb-2">
        <Tabs
          value={level}
          onValueChange={(value) => setLevel(value as PermissionLevel)}
        >
          <TabsList>
            <TabsTrigger value="organization">
              {rolesAccess.levels.organization}
            </TabsTrigger>
            <TabsTrigger value="workspace">
              {rolesAccess.levels.workspace}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Combobox
          items={roleFilterItems}
          value={activeRole}
          onValueChange={(value) => setSelectedRole((value as string) ?? null)}
        >
          <ComboboxInput
            className="w-full sm:w-[14rem]"
            placeholder={rolesAccess.roleFilter.label}
            aria-label={rolesAccess.roleFilter.label}
          />
          <ComboboxContent>
            <ComboboxList>
              {roleOptions.map((role) => (
                <ComboboxItem key={role} value={role}>
                  {getRoleLabel(role)}
                </ComboboxItem>
              ))}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
      {grants.length === 0 ? (
        <div className="flex justify-center py-8">
          <p className="text-sm text-muted-foreground">{rolesAccess.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3" role="list">
          {groups.map((group) => (
            <section
              key={group.domain}
              role="listitem"
              className="overflow-hidden rounded-lg border bg-card"
            >
              <h3 className="border-b px-4 py-2.5 text-sm font-semibold">
                {getDomainLabel(group.domain)}
              </h3>
              <ul className="divide-y">
                {group.permissions.map((permission) => (
                  <li
                    key={permission}
                    className="flex items-center px-4 py-2"
                  >
                    <span className="text-sm">
                      {getPermissionLabel(permission)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export { RolesAccessPanel };
export type { RolesAccessPanelProps };
