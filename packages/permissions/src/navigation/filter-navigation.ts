export interface PermissionNavigationItem {
  permission?: string;
  children?: readonly PermissionNavigationItem[];
}

export interface PermissionNavigationSection {
  items: readonly PermissionNavigationItem[];
}

export function filterNavigationByPermissions<
  Item extends PermissionNavigationItem,
  Section extends PermissionNavigationSection & { items: readonly Item[] },
>(sections: readonly Section[], permissions: ReadonlySet<string>): Section[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => !item.permission || permissions.has(item.permission))
        .map((item) => ({
          ...item,
          ...(item.children
            ? {
                children: filterNavigationByPermissions(
                  [{ items: item.children }],
                  permissions,
                )[0]?.items ?? [],
              }
            : {}),
        })),
    }))
    .filter((section) => section.items.length > 0) as Section[];
}
