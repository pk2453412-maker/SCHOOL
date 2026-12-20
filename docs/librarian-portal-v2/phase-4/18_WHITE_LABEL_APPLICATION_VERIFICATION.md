# School application identity

The existing Expo configuration derives the school lock, package ID and assets from school build inputs. Android QA uses a distinct package. Focused school onboarding and manifest tests exercise independent school configurations. The school PWA route serves only a configured school release, so general generator tests do not prove that the local school has an available release.
