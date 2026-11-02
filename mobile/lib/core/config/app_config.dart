import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;

class AppConfig {
  static const String _definedBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: '');

  static String get baseUrl {
    String url = _definedBaseUrl;
    if (url.isEmpty) {
      if (kIsWeb) {
        url = 'http://localhost:3000/api';
      } else if (Platform.isAndroid) {
        // Defaults to localhost (forwarded over USB via: adb reverse tcp:3000 tcp:3000)
        url = 'http://localhost:3000/api';
      } else {
        // iOS Simulator, macOS, Windows, Linux
        url = 'http://localhost:3000/api';
      }
    }
    return url.endsWith('/') ? url : '$url/';
  }

  static const String appName = 'HoME IIT Tirupati';
}
