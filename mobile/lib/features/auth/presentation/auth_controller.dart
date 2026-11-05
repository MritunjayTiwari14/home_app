import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/user_model.dart';
import '../data/auth_repository.dart';

class AuthState {
  final UserModel? user;
  final bool isLoading;
  final String? errorMessage;
  final String? activeHostelId;

  const AuthState({
    this.user,
    this.isLoading = false,
    this.errorMessage,
    this.activeHostelId,
  });

  bool get isAuthenticated => user != null;

  AuthState copyWith({
    UserModel? user,
    bool? isLoading,
    String? errorMessage,
    String? activeHostelId,
  }) {
    return AuthState(
      user: user ?? this.user,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage,
      activeHostelId: activeHostelId ?? this.activeHostelId,
    );
  }
}

class AuthController extends StateNotifier<AuthState> {
  final AuthRepository _repository;

  AuthController(this._repository) : super(const AuthState());

  Future<void> checkCurrentUser() async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      final profile = await _repository.getCurrentUserProfile();
      final defaultHostel = profile.assignedHostelIds.isNotEmpty ? profile.assignedHostelIds.first : null;
      state = state.copyWith(user: profile, isLoading: false, activeHostelId: defaultHostel);
    } catch (_) {
      state = state.copyWith(user: null, isLoading: false);
    }
  }

  String _extractErrorMessage(dynamic e) {
    if (e is DioException) {
      if (e.error != null && e.error.toString().isNotEmpty) {
        return e.error.toString();
      }
      if (e.message != null && e.message!.isNotEmpty) {
        return e.message!;
      }
    }
    return e.toString().replaceFirst('Exception: ', '');
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      final profile = await _repository.signIn(email: email, password: password);
      final defaultHostel = profile.assignedHostelIds.isNotEmpty ? profile.assignedHostelIds.first : null;
      state = state.copyWith(user: profile, isLoading: false, activeHostelId: defaultHostel);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: _extractErrorMessage(e));
      return false;
    }
  }

  Future<bool> devLoginWithToken(String token) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      _repository.setDevToken(token.trim());
      final profile = await _repository.getCurrentUserProfile();
      final defaultHostel = profile.assignedHostelIds.isNotEmpty ? profile.assignedHostelIds.first : null;
      state = state.copyWith(user: profile, isLoading: false, activeHostelId: defaultHostel);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: _extractErrorMessage(e));
      return false;
    }
  }

  /// Restore a persisted Firebase session on app start (Firebase keeps the
  /// user signed in across restarts; we just need the HoME profile again).
  Future<void> restoreSession() async {
    try {
      if (Firebase.apps.isEmpty || FirebaseAuth.instance.currentUser == null) return;
    } catch (_) {
      return;
    }
    await checkCurrentUser();
  }

  void setActiveHostel(String hostelId) {
    state = state.copyWith(activeHostelId: hostelId);
  }

  Future<void> logout() async {
    await _repository.signOut();
    state = const AuthState();
  }
}

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  final repository = ref.watch(authRepositoryProvider);
  return AuthController(repository);
});
