import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/room_model.dart';
import '../../../core/ui/account_menu.dart';
import '../../../core/ui/app_theme.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/hostel_repository.dart';

class RoomListScreen extends ConsumerStatefulWidget {
  final String hostelId;
  const RoomListScreen({super.key, required this.hostelId});

  @override
  ConsumerState<RoomListScreen> createState() => _RoomListScreenState();
}

class _RoomListScreenState extends ConsumerState<RoomListScreen> {
  final _searchController = TextEditingController();
  String _query = '';
  String? _hostelName;
  late Future<List<RoomModel>> _roomsFuture;

  @override
  void initState() {
    super.initState();
    _loadRooms();
    _loadHostelName();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _loadRooms() {
    _roomsFuture = ref.read(hostelRepositoryProvider).getRooms(widget.hostelId);
  }

  Future<void> _loadHostelName() async {
    try {
      final hostel = await ref.read(hostelRepositoryProvider).getHostel(widget.hostelId);
      if (mounted) setState(() => _hostelName = hostel.name);
    } catch (_) {
      // Title falls back to "Rooms".
    }
  }

  Future<void> _showAddRoomDialog() async {
    final numberController = TextEditingController();
    final studentController = TextEditingController();

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add room'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: numberController,
              autofocus: true,
              decoration: const InputDecoration(labelText: 'Room number', hintText: 'A-101'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: studentController,
              decoration: const InputDecoration(labelText: 'Student roll number (optional)', hintText: 'CS24B001'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              final number = numberController.text.trim();
              if (number.isEmpty) return;
              final student = studentController.text.trim();
              try {
                await ref.read(hostelRepositoryProvider).createRoom(
                      widget.hostelId,
                      roomNumber: number,
                      assignedStudentIds: student.isNotEmpty ? [student] : null,
                    );
                if (ctx.mounted) Navigator.of(ctx).pop();
                setState(_loadRooms);
                if (mounted) showMessage(context, 'Room $number added.');
              } catch (e) {
                if (mounted) showMessage(context, "Couldn't add room: ${friendlyError(e)}");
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
    final isAdmin = ref.watch(authControllerProvider).user?.isHostelAdmin == true;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/hostels');
            }
          },
        ),
        title: Text(_hostelName ?? 'Rooms'),
        actions: [
          if (isAdmin) TextButton(onPressed: _showAddRoomDialog, child: const Text('Add room')),
          IconButton(
            tooltip: 'Maintenance',
            icon: const Icon(Icons.build_outlined),
            onPressed: () => context.push('/maintenance'),
          ),
          const AccountMenu(),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: TextField(
              controller: _searchController,
              onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
              decoration: InputDecoration(
                hintText: 'Search by room number',
                prefixIcon: const Icon(Icons.search),
                isDense: true,
                suffixIcon: _query.isEmpty
                    ? null
                    : IconButton(
                        tooltip: 'Clear',
                        icon: const Icon(Icons.close),
                        onPressed: () {
                          _searchController.clear();
                          setState(() => _query = '');
                        },
                      ),
              ),
            ),
          ),
          const Divider(),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                setState(_loadRooms);
                await _roomsFuture;
              },
              child: FutureBuilder<List<RoomModel>>(
                future: _roomsFuture,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return const Center(child: CircularProgressIndicator());
                  }
                  if (snapshot.hasError) {
                    return MessageView(
                      title: "Couldn't load rooms",
                      message: friendlyError(snapshot.error!),
                      actionLabel: 'Try again',
                      onAction: () => setState(_loadRooms),
                    );
                  }

                  final all = snapshot.data ?? [];
                  if (all.isEmpty) {
                    return MessageView(
                      title: 'No rooms yet',
                      message: isAdmin ? 'Use "Add room" to create the first room.' : null,
                    );
                  }

                  final rooms = _query.isEmpty
                      ? all
                      : all.where((r) => r.roomNumber.toLowerCase().contains(_query)).toList();
                  if (rooms.isEmpty) {
                    return MessageView(title: 'No room matches "$_query"');
                  }

                  return ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    itemCount: rooms.length,
                    separatorBuilder: (_, __) => const Divider(indent: 16),
                    itemBuilder: (context, index) {
                      final room = rooms[index];
                      final count = room.assignedStudentIds.length;
                      return ListTile(
                        minVerticalPadding: 12,
                        title: Text(
                          room.roomNumber,
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                        ),
                        subtitle: Text(
                          count == 0 ? 'No students assigned' : '$count student${count == 1 ? '' : 's'}',
                        ),
                        trailing: room.isActive
                            ? const Icon(Icons.chevron_right)
                            : const Text('Inactive', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                        onTap: () => context.push('/hostels/${widget.hostelId}/rooms/${room.id}'),
                      );
                    },
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
