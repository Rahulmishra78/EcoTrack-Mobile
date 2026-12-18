# EcoTrack Mobile (React Native · Expo · TypeScript)

Independent mobile companion application for **EcoTrack** (EN2-06: Personal & Community Carbon Footprint Platform), built with React Native, Expo SDK 58, TypeScript, React Navigation, and Supabase.

## Features
- **Authentication (`src/screens/AuthScreen.tsx`)**: Citizen registration & login backed by Supabase Auth, plus Demo Citizen / Admin quick sign-in cards.
- **Dashboard (`src/screens/DashboardScreen.tsx`)**: Total estimated CO₂e footprint, period filters (`7d`, `30d`, `This Month`, `This Year`, `Custom`, `All`), previous-period comparison, category breakdown, SVG Donut & Trend charts, recent activity feed, and largest-category insight.
- **Personal Carbon Emission Budget & Smart Alerts (`src/components/DailyBudgetCard.tsx`)**: Live daily CO₂e tracking against personal targets with Green / Yellow / Red status indicators, progress bar, largest today contributor, practical suggestion, and inline target configuration saved in Supabase (`daily_emission_targets`).
- **Carbon Tracker (`src/screens/TrackerScreen.tsx`)**: Four verified activity categories (`Electricity`, `Petrol`, `Diesel`, `Public Transport`), strict unit separation, factor disclosure metadata, Step 1 Preview Calculation (`CO₂e = quantity × factor`), and Step 2 Save Calculation with Supabase Postgres trigger snapshot enforcement.
- **Activity History (`src/screens/HistoryScreen.tsx`)**: Search, category filter chips, date filters, inspect immutable factor snapshot modal, edit quantity/date/notes (preserving original factor snapshot), delete confirmation, and pagination.
- **Reports & Insights (`src/screens/ReportsScreen.tsx`)**: Monthly/yearly aggregations, trend chart, CSV export (`expo-file-system` + `expo-sharing`), and PDF export (`expo-print`).
- **Profile & Settings (`src/screens/ProfileScreen.tsx`)**: Editable display name, community membership, daily budget summary, security boundary disclosures, and sign out.

## Environment Configuration
Copy `.env.example` to `.env`:
```env
EXPO_PUBLIC_SUPABASE_URL=https://xksslhedaammbvkseerm.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

## Run Locally
```bash
npm install
npm run typecheck
npx expo start
```
Shortcuts:
- Web preview (mobile testing): `npx expo start --web --port 8081`
- Android emulator / Expo Go: `npx expo start --android`
- iOS simulator / Expo Go: `npx expo start --ios`

## Android APK Build Configuration
`app.json` (`android.package = "com.ecotrack.mobile"`) and `eas.json` (`preview.android.buildType = "apk"`) are pre-configured:
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
Or for local native Android build (requires Android SDK + JDK 17):
```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```
