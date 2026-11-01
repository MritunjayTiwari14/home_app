<<<<<<< HEAD
# home_app

A new Flutter project.

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Lab: Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Cookbook: Useful Flutter samples](https://docs.flutter.dev/cookbook)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
=======
# HoME-App
>>>>>>> 1a0159159ec0dbc6d59526da516f0dd8883f7dfc

## Firebase setup (required for real email/password login)

The app calls `Firebase.initializeApp()` with no options, so it reads the native config files.
Without them, real login fails with "Firebase is not configured in this build".

1. In the Firebase Console, open your project, then go to **Project settings → Your apps**.
2. **Android:** register package `com.example.home_app` (or whatever `applicationId` is in
   `android/app/build.gradle.kts`), download `google-services.json` and place it in `android/app/`.
   Then add the Google Services Gradle plugin (`com.google.gms.google-services`) in
   `android/settings.gradle.kts` and `android/app/build.gradle.kts`.
3. **iOS:** download `GoogleService-Info.plist` and add it to `ios/Runner/` through Xcode.
4. Alternatively, run `dart pub global activate flutterfire_cli` and `flutterfire configure`,
   which generates `lib/firebase_options.dart`. Then pass
   `options: DefaultFirebaseOptions.currentPlatform` to `Firebase.initializeApp()` in `main.dart`.

### Developer test mode
The quick token login (`admin-token`, `warden-token`, `security-token`) appears only in
**debug** builds, and only works if the backend has `ALLOW_DEV_TOKENS=true` set and
`NODE_ENV` is not `production`.
