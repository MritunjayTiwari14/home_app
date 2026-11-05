import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/presentation/auth_controller.dart';
import 'app_theme.dart';

/// App-bar menu showing who is signed in, with Sign out.
class AccountMenu extends ConsumerWidget {
  const AccountMenu({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).user;

    return PopupMenuButton<String>(
      tooltip: 'Account',
      icon: const Icon(Icons.account_circle_outlined),
      onSelected: (value) async {
        if (value == 'logout') {
          await ref.read(authControllerProvider.notifier).logout();
          if (context.mounted) context.go('/login');
        }
      },
      itemBuilder: (_) => [
        PopupMenuItem<String>(
          enabled: false,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                (user?.displayName.isNotEmpty ?? false) ? user!.displayName : (user?.email ?? 'Signed in'),
                style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.ink),
              ),
              if (user != null)
                Text(roleLabel(user.role), style: const TextStyle(fontSize: 13, color: AppColors.muted)),
            ],
          ),
        ),
        const PopupMenuDivider(),
        const PopupMenuItem<String>(value: 'logout', child: Text('Sign out')),
      ],
    );
  }
}
