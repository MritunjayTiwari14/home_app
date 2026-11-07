import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/hostel_model.dart';
import '../../../core/ui/account_menu.dart';
import '../../../core/ui/app_theme.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/hostel_repository.dart';

class HostelListScreen extends ConsumerStatefulWidget {
  const HostelListScreen({super.key});

  @override
  ConsumerState<HostelListScreen> createState() => _HostelListScreenState();
}

class _HostelListScreenState extends ConsumerState<HostelListScreen> {
  late Future<List<HostelModel>> _hostelsFuture;

  @override
  void initState() {
    super.initState();
    _loadHostels();
  }

  void _loadHostels() {
    _hostelsFuture = ref.read(hostelRepositoryProvider).getHostels();
  }

  Future<void> _showAddHostelDialog() async {
    final nameController = TextEditingController();
    final codeController = TextEditingController();

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add hostel'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameController,
              autofocus: true,
              decoration: const InputDecoration(labelText: 'Name', hintText: 'Abheri'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: codeController,
              decoration: const InputDecoration(labelText: 'Short code (optional)', hintText: 'ABHERI'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              final name = nameController.text.trim();
              if (name.isEmpty) return;
              try {
                await ref.read(hostelRepositoryProvider).createHostel(
                      name: name,
                      hostelId: codeController.text.trim(),
                    );
                if (ctx.mounted) Navigator.of(ctx).pop();
                setState(_loadHostels);
                if (mounted) showMessage(context, '$name added.');
              } catch (e) {
                if (mounted) showMessage(context, "Couldn't add hostel: ${friendlyError(e)}");
              }
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authControllerProvider).user;
    final isAdmin = user?.isHostelAdmin == true;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Hostels'),
        actions: [
          IconButton(
            tooltip: 'Maintenance',
            icon: const Icon(Icons.build_outlined),
            onPressed: () => context.push('/maintenance'),
          ),
          if (isAdmin)
            IconButton(
              tooltip: 'Reports',
              icon: const Icon(Icons.insert_chart_outlined),
              onPressed: () => context.push('/reports'),
            ),
          const AccountMenu(),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          setState(_loadHostels);
          await _hostelsFuture;
        },
        child: FutureBuilder<List<HostelModel>>(
          future: _hostelsFuture,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError) {
              return MessageView(
                title: "Couldn't load hostels",
                message: friendlyError(snapshot.error!),
                actionLabel: 'Try again',
                onAction: () => setState(_loadHostels),
              );
            }

            final all = snapshot.data ?? [];
            final hostels = isAdmin ? all : all.where((h) => user?.assignedHostelIds.contains(h.id) ?? false).toList();

            if (hostels.isEmpty && !isAdmin) {
              return const MessageView(
                title: 'No hostels assigned',
                message: 'Ask a hostel administrator to assign you to a hostel.',
              );
            }

            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                for (final hostel in hostels) ...[
                  ListTile(
                    minVerticalPadding: 14,
                    title: Text(hostel.name),
                    subtitle: (hostel.hostelId?.isNotEmpty ?? false) ? Text(hostel.hostelId!) : null,
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () {
                      ref.read(authControllerProvider.notifier).setActiveHostel(hostel.id);
                      context.push('/hostels/${hostel.id}/rooms');
                    },
                  ),
                  const Divider(indent: 16),
                ],
                if (isAdmin)
                  ListTile(
                    minVerticalPadding: 14,
                    leading: const Icon(Icons.add, color: AppColors.primary),
                    title: const Text('Add hostel', style: TextStyle(color: AppColors.primary)),
                    onTap: _showAddHostelDialog,
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}
