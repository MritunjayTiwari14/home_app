import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';

class AuthInterceptor extends Interceptor {
  String? _devToken;

  void setDevToken(String? token) {
    _devToken = token;
  }

  @override
  Future<void> onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    // Normalize path to strip leading slash so it appends cleanly to baseUrl (e.g. http://localhost:3000/api/)
    if (options.path.startsWith('/')) {
      options.path = options.path.substring(1);
    }

    try {
      String? token = _devToken;

      if (token == null || token.isEmpty) {
        final currentUser = FirebaseAuth.instance.currentUser;
        if (currentUser != null) {
          token = await currentUser.getIdToken();
        }
      }

      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    } catch (_) {
      // Continue even if token retrieval fails; server will return 401 if required
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    // Standardize error message extraction from backend response
    if (err.response?.data is Map) {
      final data = err.response!.data as Map;
      if (data['error'] is Map && data['error']['message'] != null) {
        final message = data['error']['message'].toString();
        return handler.reject(
          DioException(
            requestOptions: err.requestOptions,
            response: err.response,
            type: err.type,
            error: message,
            message: message,
          ),
        );
      }
    }
    handler.next(err);
  }
}
