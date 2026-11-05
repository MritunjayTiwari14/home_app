import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/user_model.dart';
import '../../../core/network/api_client.dart';

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  final dio = ref.watch(dioProvider);
  final interceptor = ref.watch(authInterceptorProvider);
  return AuthRepository(dio, interceptor);
});

class AuthRepository {
  final Dio _dio;
  final dynamic _authInterceptor;

  AuthRepository(this._dio, this._authInterceptor);

  Future<UserModel> signIn({required String email, required String password}) async {
    // A real login must never silently reuse a developer token or an old session.
    _authInterceptor.setDevToken(null);

    if (Firebase.apps.isEmpty) {
      throw Exception(
        'Firebase is not configured in this build. Add the Firebase config files '
        '(see mobile/README.md) or use Developer Test Mode in a debug build.',
      );
    }

    // 1. Authenticate with Firebase Auth. Errors are surfaced, not swallowed:
    // previously a wrong password fell through to /users/me with no token
    // (confusing 401) or with the PREVIOUS user's token (wrong account).
    try {
      await FirebaseAuth.instance.signInWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );
    } on FirebaseAuthException catch (e) {
      throw Exception(_friendlyAuthError(e));
    }

    // 2. Fetch authorized MongoDB profile. If the account isn't registered in
    // HoME, sign out of Firebase so no half-logged-in session lingers.
    try {
      return await getCurrentUserProfile();
    } catch (_) {
      try {
        await FirebaseAuth.instance.signOut();
      } catch (_) {}
      rethrow;
    }
  }

  String _friendlyAuthError(FirebaseAuthException e) {
    switch (e.code) {
      case 'invalid-credential':
      case 'wrong-password':
      case 'user-not-found':
        return 'Incorrect email or password.';
      case 'invalid-email':
        return 'Please enter a valid email address.';
      case 'user-disabled':
        return 'This account has been disabled. Contact a hostel administrator.';
      case 'too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'network-request-failed':
        return 'Network error. Check your internet connection.';
      default:
        return e.message ?? 'Sign-in failed (${e.code}).';
    }
  }

  Future<UserModel> getCurrentUserProfile() async {
    final response = await _dio.get('/users/me');
    if (response.data != null && response.data['data'] != null) {
      final userData = response.data['data']['user'] as Map<String, dynamic>;
      return UserModel.fromJson(userData);
    }
    throw Exception('Failed to load user profile from server.');
  }

  Future<void> signOut() async {
    try {
      await FirebaseAuth.instance.signOut();
    } catch (_) {}
    _authInterceptor.setDevToken(null);
  }

  void setDevToken(String? token) {
    _authInterceptor.setDevToken(token);
  }

  // ==========================================
  // ADMINISTRATIVE USER MANAGEMENT (HOSTEL_ADMIN)
  // ==========================================

  Future<List<UserModel>> getUsers({String? role, bool? isActive}) async {
    final params = <String, dynamic>{};
    if (role != null) params['role'] = role;
    if (isActive != null) params['isActive'] = isActive;

    final res = await _dio.get('/users', queryParameters: params);
    final list = res.data['data']['users'] as List<dynamic>? ?? [];
    return list.map((u) => UserModel.fromJson(u as Map<String, dynamic>)).toList();
  }

  Future<UserModel> createUser({
    required String firebaseUid,
    required String role,
    String? displayName,
    String? email,
    String? phoneNumber,
    List<String>? assignedHostelIds,
  }) async {
    final res = await _dio.post('/users', data: {
      'firebaseUid': firebaseUid.trim(),
      'role': role,
      if (displayName != null) 'displayName': displayName.trim(),
      if (email != null) 'email': email.trim(),
      if (phoneNumber != null) 'phoneNumber': phoneNumber.trim(),
      if (assignedHostelIds != null) 'assignedHostelIds': assignedHostelIds,
    });
    return UserModel.fromJson(res.data['data']['user']);
  }

  Future<UserModel> updateUser(
    String uid, {
    String? role,
    List<String>? assignedHostelIds,
    bool? isActive,
    String? displayName,
    String? email,
    String? phoneNumber,
  }) async {
    final res = await _dio.patch('/users/$uid', data: {
      if (role != null) 'role': role,
      if (assignedHostelIds != null) 'assignedHostelIds': assignedHostelIds,
      if (isActive != null) 'isActive': isActive,
      if (displayName != null) 'displayName': displayName.trim(),
      if (email != null) 'email': email.trim(),
      if (phoneNumber != null) 'phoneNumber': phoneNumber.trim(),
    });
    return UserModel.fromJson(res.data['data']['user']);
  }
}
