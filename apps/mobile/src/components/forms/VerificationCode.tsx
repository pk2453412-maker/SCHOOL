import React, { useMemo } from "react";
import { View } from "react-native";
import QRCode from "qrcode";
import Svg, { Path, Rect } from "react-native-svg";
import { useAppLocale } from "@/localization/i18n";

export function VerificationCode({ value, size = 128 }: { value: string; size?: number }) {
  const { t } = useAppLocale();
  const { side, path } = useMemo(() => {
    const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
    const quietZone = 4;
    const segments = [];
    for (let row = 0; row < modules.size; row += 1) {
      for (let column = 0; column < modules.size; column += 1) {
        if (modules.get(row, column)) {
          segments.push(`M${column + quietZone} ${row + quietZone}h1v1h-1z`);
        }
      }
    }
    return { side: modules.size + quietZone * 2, path: segments.join("") };
  }, [value]);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("Verification QR code")}>
      <Svg width={size} height={size} viewBox={`0 0 ${side} ${side}`}>
        <Rect x={0} y={0} width={side} height={side} fill="#FFFFFF" />
        <Path d={path} fill="#111827" />
      </Svg>
    </View>
  );
}
