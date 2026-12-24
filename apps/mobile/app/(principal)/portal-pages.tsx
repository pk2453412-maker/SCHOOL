import { useState } from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { openBrowserAsync } from "expo-web-browser";
import { ExternalLink, Globe } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  DirectorySkeleton,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  SearchInput,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { useAuthStore } from "@/stores/auth.store";

interface PortalDirectory {
  navigation: {
    id: string;
    label: string;
    items: { key: string; label: string; keywords?: string[] }[];
  }[];
}

export default function PrincipalPortalPages() {
  const school = useAuthStore((state) => state.bootstrap?.school);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const { t } = usePrincipalLocale();
  const { colors, spacing } = usePrincipalTheme();
  const [search, setSearch] = useState("");
  const [launchError, setLaunchError] = useState(false);

  const directory = useQuery({
    queryKey: ["principal-portal-pages", school?.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<PortalDirectory>("/api/v1/school/modules", { signal }),
    enabled: Boolean(school),
  });

  const needle = search.trim().toLocaleLowerCase();
  const sections = (directory.data?.navigation ?? [])
    .map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        [section.label, t(section.label), item.label, t(item.label), ...(item.keywords ?? [])].some(
          (text) => text.toLocaleLowerCase().includes(needle),
        ),
      ),
    }))
    .filter((section) => section.items.length > 0);

  async function openPage(portalModule: string) {
    setLaunchError(false);
    try {
      const { portalBaseUrl } = getMobilePublicEnvironment();
      if (!school || !portalBaseUrl) throw new Error("Missing school portal configuration.");
      const destination = new URL("/school-portal", portalBaseUrl);
      destination.searchParams.set("schoolCode", school.code);
      destination.searchParams.set("portalModule", portalModule);
      await openBrowserAsync(destination.href, { showTitle: true, enableBarCollapsing: true });
    } catch {
      setLaunchError(true);
    }
  }

  return (
    <PrincipalScreen
      header={<PrincipalHeader showBack title={t("Portal pages")} subtitle={school?.name} />}
    >
      <PrincipalSectionCard>
        <ListRow
          title={t("Open full school portal")}
          subtitle={t("Pages open in a browser tab. Sign in there if prompted.")}
          leading={<Globe size={17} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
          trailing={<ExternalLink size={17} color={colors.primary} />}
          showDivider={false}
          onPress={() => void openPage("all")}
        />
      </PrincipalSectionCard>

      {launchError ? <ErrorState message={t("Could not open the school portal.")} /> : null}

      <PrincipalCard>
        <SearchInput
          value={search}
          onChangeText={setSearch}
          onClear={() => setSearch("")}
          placeholder={t("Search portal pages")}
        />
      </PrincipalCard>

      {directory.isPending ? <DirectorySkeleton rows={6} /> : null}
      {directory.isError ? (
        <ErrorState message={t("Could not load portal pages.")} onRetry={() => void directory.refetch()} />
      ) : null}
      {directory.isSuccess && !sections.length ? <EmptyState title={t("No matching portal pages")} /> : null}

      {sections.map((section) => (
        <View key={section.id} style={{ gap: spacing.xs }}>
          <PrincipalSectionHeader title={t(section.label)} />
          <PrincipalSectionCard>
            {section.items.map((item, index) => (
              <ListRow
                key={item.key}
                title={t(item.label)}
                trailing={<ExternalLink size={16} color={colors.textSecondary} />}
                showDivider={index < section.items.length - 1}
                onPress={() => void openPage(item.key)}
              />
            ))}
          </PrincipalSectionCard>
        </View>
      ))}
    </PrincipalScreen>
  );
}
