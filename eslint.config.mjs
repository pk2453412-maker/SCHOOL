import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

export default [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    ignores: [
      "**/.next/**",
      "**/node_modules/**",
      "**/generated/**",
      "**/dist/**",
      "coverage/**",
    ],
  },
  prettier,
];
