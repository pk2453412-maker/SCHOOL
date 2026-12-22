import React from "react";

type AnyStyle = Record<string, unknown> | null | undefined | false | AnyStyle[];

function flattenStyle(style: AnyStyle, out: Record<string, unknown> = {}): Record<string, unknown> {
  if (!style) return out;
  if (Array.isArray(style)) {
    for (const s of style) flattenStyle(s, out);
    return out;
  }
  for (const [k, v] of Object.entries(style)) {
    if (v === undefined) continue;
    if (k === "paddingHorizontal") {
      out.paddingLeft = v;
      out.paddingRight = v;
    } else if (k === "paddingVertical") {
      out.paddingTop = v;
      out.paddingBottom = v;
    } else if (k === "marginHorizontal") {
      out.marginLeft = v;
      out.marginRight = v;
    } else if (k === "marginVertical") {
      out.marginTop = v;
      out.marginBottom = v;
    } else if (k === "fontVariant" && Array.isArray(v) && v.includes("tabular-nums")) {
      out.fontVariantNumeric = "tabular-nums";
    } else if (k === "textAlignVertical") {
      // ignore RN-only property
    } else if (k === "shadowColor" || k === "shadowOffset" || k === "shadowOpacity" || k === "shadowRadius" || k === "elevation") {
      // ignore RN elevation in flat web shim
    } else {
      out[k] = v;
    }
  }
  return out;
}

function toDomStyle(style: AnyStyle, base: Record<string, unknown> = {}): React.CSSProperties {
  const flat = flattenStyle(style, { ...base });
  const dom: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) {
    if (typeof v === "number" && k !== "flexGrow" && k !== "flexShrink" && k !== "opacity" && k !== "zIndex") {
      if (k === "flex") {
        dom.flex = v === 1 ? "1 1 0%" : `${v} 1 0%`;
      } else if (k === "fontWeight") {
        dom.fontWeight = String(v);
      } else {
        dom[k] = `${v}px`;
      }
    } else if (k === "flex" && typeof v === "number") {
      dom.flex = v === 1 ? "1 1 0%" : `${v} 1 0%`;
    } else {
      dom[k] = v;
    }
  }
  if (
    "borderBottomWidth" in dom ||
    "borderTopWidth" in dom ||
    "borderLeftWidth" in dom ||
    "borderRightWidth" in dom
  ) {
    if (!("borderWidth" in dom)) {
      if (!("borderTopWidth" in dom)) dom.borderTopWidth = "0px";
      if (!("borderRightWidth" in dom)) dom.borderRightWidth = "0px";
      if (!("borderBottomWidth" in dom)) dom.borderBottomWidth = "0px";
      if (!("borderLeftWidth" in dom)) dom.borderLeftWidth = "0px";
    }
    if (!("borderStyle" in dom)) {
      dom.borderStyle = "solid";
    }
  } else if ("borderWidth" in dom && !("borderStyle" in dom)) {
    dom.borderStyle = "solid";
  }
  return dom as React.CSSProperties;
}

export const Platform = {
  OS: "android",
  Version: "15",
  select: <T,>(obj: { android?: T; ios?: T; default?: T }) => obj.android ?? obj.default,
};

export function useColorScheme() {
  return "light" as const;
}

export const StyleSheet = {
  create: <T,>(styles: T): T => styles,
  hairlineWidth: 1,
  absoluteFill: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  absoluteFillObject: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  flatten: (style: AnyStyle) => flattenStyle(style),
};

export function View({
  children,
  style,
  testID,
  accessibilityRole,
  accessibilityLabel,
}: {
  children?: React.ReactNode;
  style?: AnyStyle;
  testID?: string;
  accessibilityRole?: string;
  accessibilityLabel?: string;
}) {
  return React.createElement(
    "div",
    {
      "data-testid": testID,
      role: accessibilityRole,
      "aria-label": accessibilityLabel,
      style: toDomStyle(style, {
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        minWidth: 0,
      }),
    },
    children,
  );
}

export function Text({
  children,
  style,
  onPress,
  numberOfLines,
  accessibilityRole,
  accessibilityLabel,
  testID,
}: {
  children?: React.ReactNode;
  style?: AnyStyle;
  onPress?: () => void;
  numberOfLines?: number;
  accessibilityRole?: string;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const clampStyle: Record<string, unknown> = numberOfLines
    ? {
        overflow: "hidden",
        textOverflow: "ellipsis",
        ...(numberOfLines === 1 ? { whiteSpace: "nowrap" } : {}),
      }
    : {};
  return React.createElement(
    "span",
    {
      "data-testid": testID,
      role: accessibilityRole,
      "aria-label": accessibilityLabel,
      onClick: onPress,
      style: toDomStyle(style, {
        display: "block",
        fontFamily: "Inter, 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif",
        boxSizing: "border-box",
        ...(onPress ? { cursor: "pointer" } : {}),
        ...clampStyle,
      }),
    },
    children,
  );
}

export function Pressable({
  children,
  onPress,
  disabled,
  accessibilityLabel,
  accessibilityRole = "button",
  accessibilityState,
  style,
  testID,
}: {
  children?: React.ReactNode | ((state: { pressed: boolean }) => React.ReactNode);
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: string;
  accessibilityState?: Record<string, unknown>;
  style?: AnyStyle | ((state: { pressed: boolean }) => AnyStyle);
  testID?: string;
}) {
  const resolvedStyle = typeof style === "function" ? style({ pressed: false }) : style;
  const resolvedChildren = typeof children === "function" ? children({ pressed: false }) : children;
  return React.createElement(
    "button",
    {
      type: "button",
      "data-testid": testID,
      role: accessibilityRole,
      onClick: disabled ? undefined : onPress,
      disabled,
      "aria-label": accessibilityLabel,
      "aria-disabled": Boolean(disabled || accessibilityState?.disabled),
      "aria-selected": accessibilityState?.selected as boolean | undefined,
      style: toDomStyle(resolvedStyle, {
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        textAlign: "left",
        borderWidth: 0,
        backgroundColor: "transparent",
        padding: 0,
        cursor: disabled ? "not-allowed" : "pointer",
        boxSizing: "border-box",
        fontFamily: "inherit",
      }),
    },
    resolvedChildren,
  );
}

export function TextInput({
  value,
  onChangeText,
  placeholder,
  placeholderTextColor: _placeholderTextColor,
  secureTextEntry,
  editable = true,
  accessibilityLabel,
  style,
  testID,
}: {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  placeholderTextColor?: string;
  secureTextEntry?: boolean;
  editable?: boolean;
  accessibilityLabel?: string;
  style?: AnyStyle;
  testID?: string;
}) {
  return React.createElement("input", {
    "data-testid": testID,
    type: secureTextEntry ? "password" : "text",
    value: value ?? "",
    placeholder,
    disabled: editable === false,
    "aria-label": accessibilityLabel ?? placeholder,
    onChange: (e: { target?: { value?: string } }) => onChangeText?.(e.target?.value ?? ""),
    style: toDomStyle(style, {
      display: "block",
      width: "100%",
      boxSizing: "border-box",
      borderWidth: 0,
      backgroundColor: "transparent",
      color: "inherit",
      fontFamily: "Inter, 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif",
      outline: "none",
    }),
  });
}

export function ScrollView({
  children,
  style,
  contentContainerStyle,
  horizontal,
}: {
  children?: React.ReactNode;
  style?: AnyStyle;
  contentContainerStyle?: AnyStyle;
  horizontal?: boolean;
}) {
  return React.createElement(
    "div",
    {
      style: toDomStyle(style, {
        display: "flex",
        flexDirection: horizontal ? "row" : "column",
        overflowX: horizontal ? "auto" : "visible",
        boxSizing: "border-box",
      }),
    },
    React.createElement(
      "div",
      {
        style: toDomStyle(contentContainerStyle, {
          display: "flex",
          flexDirection: horizontal ? "row" : "column",
          boxSizing: "border-box",
        }),
      },
      children,
    ),
  );
}

export function FlatList<T>({
  data = [],
  renderItem,
  keyExtractor,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  contentContainerStyle,
  ItemSeparatorComponent,
}: {
  data?: T[] | null;
  renderItem: (info: { item: T; index: number }) => React.ReactNode;
  keyExtractor?: (item: T, index: number) => string;
  ListHeaderComponent?: React.ReactNode | (() => React.ReactNode);
  ListFooterComponent?: React.ReactNode | (() => React.ReactNode);
  ListEmptyComponent?: React.ReactNode | (() => React.ReactNode);
  contentContainerStyle?: AnyStyle;
  ItemSeparatorComponent?: React.ComponentType;
}) {
  const list = data ?? [];
  const header = typeof ListHeaderComponent === "function" ? ListHeaderComponent() : ListHeaderComponent;
  const footer = typeof ListFooterComponent === "function" ? ListFooterComponent() : ListFooterComponent;
  const empty = typeof ListEmptyComponent === "function" ? ListEmptyComponent() : ListEmptyComponent;
  return React.createElement(
    "div",
    {
      style: toDomStyle(contentContainerStyle, {
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
      }),
    },
    header ?? null,
    list.length === 0
      ? empty ?? null
      : list.map((item, index) =>
          React.createElement(
            React.Fragment,
            { key: keyExtractor ? keyExtractor(item, index) : String(index) },
            renderItem({ item, index }),
            ItemSeparatorComponent && index < list.length - 1
              ? React.createElement(ItemSeparatorComponent)
              : null,
          ),
        ),
    footer ?? null,
  );
}

export function Switch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
  trackColor,
}: {
  value?: boolean;
  onValueChange?: (val: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  trackColor?: { false?: string; true?: string };
  thumbColor?: string;
}) {
  const checked = Boolean(value);
  const bg = checked
    ? trackColor?.true ?? "#4338CA"
    : trackColor?.false ?? "#D0D5DD";
  return React.createElement(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": accessibilityLabel,
      disabled,
      onClick: disabled ? undefined : () => onValueChange?.(!checked),
      style: {
        minWidth: "48px",
        minHeight: "44px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "flex-end",
        backgroundColor: "transparent",
        border: "none",
        padding: 0,
        cursor: disabled ? "not-allowed" : "pointer",
      },
    },
    React.createElement(
      "span",
      {
        style: {
          width: "44px",
          height: "24px",
          borderRadius: "999px",
          backgroundColor: bg,
          padding: "2px",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: checked ? "flex-end" : "flex-start",
          transition: "background-color 120ms ease",
        },
      },
      React.createElement("span", {
        style: {
          width: "20px",
          height: "20px",
          borderRadius: "999px",
          backgroundColor: "#FFFFFF",
          display: "block",
        },
      }),
    ),
  );
}

export function KeyboardAvoidingView({
  children,
  style,
}: {
  children?: React.ReactNode;
  style?: AnyStyle;
}) {
  return React.createElement(
    "div",
    {
      style: toDomStyle(style, {
        display: "flex",
        flexDirection: "column",
        flex: "1 1 0%",
        boxSizing: "border-box",
      }),
    },
    children,
  );
}

export function RefreshControl() {
  return null;
}

export function Modal({ visible, children }: { visible?: boolean; children?: React.ReactNode }) {
  return visible
    ? React.createElement(
        "div",
        {
          "data-testid": "modal",
          style: {
            position: "fixed",
            inset: 0,
            zIndex: 50,
            display: "flex",
            flexDirection: "column",
          },
        },
        children,
      )
    : null;
}

export function Image({ source, style, accessibilityLabel }: { source?: { uri?: string }; style?: AnyStyle; accessibilityLabel?: string }) {
  return React.createElement("img", {
    src: source?.uri ?? "",
    alt: accessibilityLabel ?? "",
    style: toDomStyle(style, { objectFit: "cover" }),
  });
}

export function ActivityIndicator({ color = "#4338CA" }: { size?: string | number; color?: string }) {
  return React.createElement(
    "span",
    {
      role: "progressbar",
      "aria-label": "Loading",
      style: { fontSize: "12px", fontWeight: "600", color },
    },
    "Loading",
  );
}

export const Linking = {
  openURL: async () => true,
};

export const AppState = {
  currentState: "active",
  addEventListener: () => ({ remove: () => undefined }),
};

export const AccessibilityInfo = {
  isReduceMotionEnabled: async () => false,
  addEventListener: () => ({ remove: () => undefined }),
  announceForAccessibility: () => undefined,
};

export const Alert = {
  alert: () => undefined,
};

export const Vibration = {
  vibrate: () => undefined,
};

export const Easing = {
  cubic: (t: number) => t * t * t,
  out: (fn: (t: number) => number) => fn,
  inOut: (fn: (t: number) => number) => fn,
};

export const Animated = {
  Value: class {
    constructor(public value: number) {}
    setValue(next: number) {
      this.value = next;
    }
  },
  View: ({ children, style }: { children?: React.ReactNode; style?: AnyStyle }) =>
    React.createElement("div", { style: toDomStyle(style) }, children),
  loop: () => ({ start: () => undefined, stop: () => undefined }),
  parallel: () => ({ start: (cb?: () => void) => cb?.(), stop: () => undefined }),
  sequence: () => ({ start: (cb?: () => void) => cb?.(), stop: () => undefined }),
  timing: () => ({ start: (cb?: () => void) => cb?.(), stop: () => undefined }),
};
