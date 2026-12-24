import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

export default [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    ignores: [
      "**/.next*/**",
      "**/node_modules/**",
      "**/generated/**",
      "**/dist/**",
      "coverage/**",
    ],
  },
  {
    // App Router server pages use try/catch around awaited data access so
    // failures can become route-level responses. Creating the returned JSX
    // value does not catch a React render error, so this client-render rule is
    // inapplicable to server page/layout modules.
    files: [
      "apps/web/src/app/**/page.tsx",
      "apps/web/src/app/**/layout.tsx",
      "apps/web/src/features/platform/school-account-directory.tsx",
    ],
    rules: { "react-hooks/error-boundaries": "off" },
  },
  prettier,
];
