import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/ui/app_theme.dart';
import 'auth_controller.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _devTokenController = TextEditingController(text: 'admin-token');
  bool _showPassword = false;
  bool _showDevPanel = false;

  @override
  void initState() {
    super.initState();
    // Resume a persisted Firebase session instead of forcing a fresh login.
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ref.read(authControllerProvider.notifier).restoreSession();
      if (!mounted) return;
      if (ref.read(authControllerProvider).isAuthenticated) _goHome();
    });
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _devTokenController.dispose();
    super.dispose();
  }

  void _goHome() {
    final s = ref.read(authControllerProvider);
    if (s.user == null) return;
    if (s.user!.isHostelAdmin || s.activeHostelId == null) {
      context.go('/hostels');
    } else {
      context.go('/hostels/${s.activeHostelId}/rooms');
    }
  }

  Future<void> _handleLogin() async {
    final email = _emailController.text.trim();
    final password = _passwordController.text;
    if (email.isEmpty || password.isEmpty) {
      showMessage(context, 'Enter your email and password.');
      return;
    }

    final success = await ref.read(authControllerProvider.notifier).login(email, password);
    if (!mounted) return;
    if (success) {
      _goHome();
    } else {
      showMessage(context, ref.read(authControllerProvider).errorMessage ?? 'Sign-in failed.');
    }
  }

  Future<void> _handleDevLogin([String? token]) async {
    if (token != null) _devTokenController.text = token;
    final value = _devTokenController.text.trim();
    if (value.isEmpty) return;

    final success = await ref.read(authControllerProvider.notifier).devLoginWithToken(value);
    if (!mounted) return;
    if (success) {
      _goHome();
    } else {
      showMessage(context, ref.read(authControllerProvider).errorMessage ?? 'Developer sign-in failed.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLoading = ref.watch(authControllerProvider).isLoading;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'HoME',
                      style: TextStyle(fontSize: 32, fontWeight: FontWeight.w700, color: AppColors.primary),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Hostel assets and checkout inspections, IIT Tirupati',
                      style: TextStyle(fontSize: 14, color: AppColors.muted),
                    ),
                    const SizedBox(height: 40),
                    TextField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      autofillHints: const [AutofillHints.email],
                      decoration: const InputDecoration(labelText: 'Email'),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _passwordController,
                      obscureText: !_showPassword,
                      textInputAction: TextInputAction.done,
                      autofillHints: const [AutofillHints.password],
                      onSubmitted: (_) => isLoading ? null : _handleLogin(),
                      decoration: InputDecoration(
                        labelText: 'Password',
                        suffixIcon: IconButton(
                          tooltip: _showPassword ? 'Hide password' : 'Show password',
                          icon: Icon(_showPassword ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                          onPressed: () => setState(() => _showPassword = !_showPassword),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    FilledButton(
                      onPressed: isLoading ? null : _handleLogin,
                      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
                      child: isLoading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                            )
                          : const Text('Sign in'),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      "Don't have access? Ask your hostel administrator to add your account.",
                      style: TextStyle(fontSize: 13, color: AppColors.muted),
                    ),
                    if (kDebugMode) ...[
                      const SizedBox(height: 32),
                      const Divider(),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: TextButton(
                          onPressed: () => setState(() => _showDevPanel = !_showDevPanel),
                          child: Text(_showDevPanel ? 'Hide developer sign-in' : 'Developer sign-in'),
                        ),
                      ),
                      if (_showDevPanel) _buildDevPanel(isLoading),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDevPanel(bool isLoading) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Debug builds only. Needs ALLOW_DEV_TOKENS=true on the backend.',
          style: TextStyle(fontSize: 13, color: AppColors.muted),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            for (final entry in const {
              'Admin': 'admin-token',
              'Warden': 'warden-token',
              'Security': 'security-token',
            }.entries) ...[
              Expanded(
                child: OutlinedButton(
                  onPressed: isLoading ? null : () => _handleDevLogin(entry.value),
                  child: Text(entry.key),
                ),
              ),
              if (entry.key != 'Security') const SizedBox(width: 8),
            ],
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _devTokenController,
          decoration: const InputDecoration(labelText: 'Token', hintText: 'dev:<uid>'),
        ),
        const SizedBox(height: 8),
        OutlinedButton(
          onPressed: isLoading ? null : () => _handleDevLogin(),
          child: const Text('Sign in with token'),
        ),
      ],
    );
  }
}
