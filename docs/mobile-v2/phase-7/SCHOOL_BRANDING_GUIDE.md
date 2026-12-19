# School Branding & Customization Guide

## Required Branding Assets & Specifications

| Asset Name | Required Format | Required Dimensions | Purpose |
| --- | --- | --- | --- |
| `icon.png` | PNG (32-bit RGBA) | 1024 x 1024 px | Primary launcher icon |
| `adaptive-icon.png` | PNG (32-bit RGBA) | 1024 x 1024 px | Android 8.0+ adaptive foreground icon |
| `splash.png` | PNG (32-bit RGBA) | 2048 x 2048 px | Native splash screen graphic |
| `logo.png` | PNG / SVG | 512 x 512 px | In-app header & login logo |
| `primaryColor` | Hex String | e.g. `#1E3A8A` | Primary app bar & action color |
| `secondaryColor` | Hex String | e.g. `#3B82F6` | Accent & active tab indicator |

## Branding Configuration Schema (`school-branding.json`)
```json
{
  "schoolId": "SPS-DEMO-001",
  "schoolName": "Sunrise Public School",
  "packageId": "com.arclivo.school.sunrise",
  "versionName": "2.0.0",
  "versionCode": 200,
  "primaryColor": "#1E3A8A",
  "secondaryColor": "#3B82F6",
  "logoUrl": "https://sps.arclivo.com/assets/logo.png",
  "portalDomain": "sps.arclivo.com",
  "supportEmail": "support@sunriseschool.edu"
}
```
