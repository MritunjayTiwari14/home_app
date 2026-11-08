import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/asset_model.dart';
import '../../../core/models/inspection_model.dart';
import '../../../core/models/room_model.dart';
import '../../../core/ui/app_theme.dart';
import '../../auth/presentation/auth_controller.dart';
import '../../inspection/data/inspection_repository.dart';
import '../../maintenance/data/maintenance_repository.dart';
import '../data/hostel_repository.dart';

class RoomDetailScreen extends ConsumerStatefulWidget {
  final String hostelId;
  final String roomId;
  const RoomDetailScreen({super.key, required this.hostelId, required this.roomId});

  @override
  ConsumerState<RoomDetailScreen> createState() => _RoomDetailScreenState();
}

class _RoomDetailScreenState extends ConsumerState<RoomDetailScreen> {
  RoomModel? _room;
  List<AssetModel> _assets = [];
  List<InspectionModel> _inspections = [];
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = _room == null;
      _errorMessage = null;
    });

    try {
      final hostelRepo = ref.read(hostelRepositoryProvider);
      final inspRepo = ref.read(inspectionRepositoryProvider);
      final results = await Future.wait([
        hostelRepo.getRoom(widget.roomId),
        hostelRepo.getRoomAssets(widget.roomId),
        inspRepo.getInspections(roomId: widget.roomId),
      ]);
      if (!mounted) return;
      setState(() {
        _room = results[0] as RoomModel;
        _assets = results[1] as List<AssetModel>;
        _inspections = results[2] as List<InspectionModel>;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMessage = friendlyError(e);
        _isLoading = false;
      });
    }
  }

  void _goBack() {
    if (context.canPop()) {
      context.pop();
    } else {
      context.go('/hostels/${widget.hostelId}/rooms');
    }
  }

  Future<void> _showAddItemDialog() async {
    final nameController = TextEditingController();
    final qtyController = TextEditingController(text: '1');
    String condition = 'WORKING';

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Add item'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameController,
                autofocus: true,
                decoration: const InputDecoration(labelText: 'Item', hintText: 'Ceiling fan'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: qtyController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Quantity'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: condition,
                decoration: const InputDecoration(labelText: 'Condition'),
                items: const ['WORKING', 'GOOD', 'NOT_WORKING', 'DAMAGED']
                    .map((c) => DropdownMenuItem(value: c, child: Text(conditionLabel(c))))
                    .toList(),
                onChanged: (v) {
                  if (v != null) setDialogState(() => condition = v);
                },
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                final name = nameController.text.trim();
                final qty = int.tryParse(qtyController.text.trim()) ?? 0;
                if (name.isEmpty || qty < 1) return;
                try {
                  await ref.read(hostelRepositoryProvider).createRoomAsset(
                        widget.roomId,
                        name: name,
                        quantity: qty,
                        condition: condition,
                      );
                  if (ctx.mounted) Navigator.of(ctx).pop();
                  _loadData();
                  if (mounted) showMessage(context, '${sentenceCase(name)} added.');
                } catch (e) {
                  if (mounted) showMessage(context, "Couldn't add item: ${friendlyError(e)}");
                }
              },
              child: const Text('Add'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showReportProblemDialog(AssetModel asset) async {
    final descController = TextEditingController();

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Report a problem with ${asset.name}'),
        content: TextField(
          controller: descController,
          autofocus: true,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: "What's wrong?",
            hintText: 'Fan makes a grinding noise at high speed',
            alignLabelWithHint: true,
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              final desc = descController.text.trim();
              if (desc.isEmpty) return;
              try {
                await ref.read(maintenanceRepositoryProvider).createRequest(
                      hostelId: widget.hostelId,
                      roomId: widget.roomId,
                      assetId: asset.id,
                      description: desc,
                    );
                if (ctx.mounted) Navigator.of(ctx).pop();
                if (mounted) showMessage(context, 'Problem reported. A maintenance request was created.');
              } catch (e) {
                if (mounted) showMessage(context, "Couldn't report problem: ${friendlyError(e)}");
              }
            },
            child: const Text('Report'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isAdmin = ref.watch(authControllerProvider).user?.isHostelAdmin == true;
    final title = _room != null ? 'Room ${_room!.roomNumber}' : 'Room';

    Widget body;
    if (_isLoading) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_errorMessage != null && _room == null) {
      body = MessageView(
        title: "Couldn't load this room",
        message: _errorMessage,
        actionLabel: 'Try again',
        onAction: _loadData,
      );
    } else {
      body = RefreshIndicator(onRefresh: _loadData, child: _buildContent(isAdmin));
    }

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(tooltip: 'Back', icon: const Icon(Icons.arrow_back), onPressed: _goBack),
        title: Text(title),
      ),
      body: body,
      bottomNavigationBar: _room == null
          ? null
          : BottomAction(
              label: 'Start checkout inspection',
              onPressed: () async {
                await context.push('/inspections/new/${widget.hostelId}/${widget.roomId}');
                _loadData();
              },
            ),
    );
  }

  Widget _buildContent(bool isAdmin) {
    final problemCount = _assets.where((a) => isProblemCondition(a.condition)).length;
    final students = _room?.assignedStudentIds ?? [];

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        if (problemCount > 0)
          Container(
            color: AppColors.problemSoft,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Text(
              problemCount == 1 ? '1 item needs repair.' : '$problemCount items need repair.',
              style: const TextStyle(color: AppColors.problem, fontWeight: FontWeight.w500),
            ),
          ),
        if (students.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Text(
              'Assigned to ${students.join(', ')}',
              style: const TextStyle(color: AppColors.muted),
            ),
          ),

        SectionHeader(
          'Items',
          trailing: isAdmin ? TextButton(onPressed: _showAddItemDialog, child: const Text('Add item')) : null,
        ),
        if (_assets.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Text(
              'No items recorded for this room yet. Items must be added before a checkout inspection.',
              style: TextStyle(color: AppColors.muted),
            ),
          )
        else
          for (final asset in _assets) ...[
            ListTile(
              title: Text(sentenceCase(asset.name)),
              subtitle: Text('Quantity ${asset.quantity}'),
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  StatusText.condition(asset.condition),
                  PopupMenuButton<String>(
                    tooltip: 'More',
                    icon: const Icon(Icons.more_vert),
                    onSelected: (_) => _showReportProblemDialog(asset),
                    itemBuilder: (_) => const [
                      PopupMenuItem(value: 'report', child: Text('Report a problem')),
                    ],
                  ),
                ],
              ),
              contentPadding: const EdgeInsets.only(left: 16, right: 4),
            ),
            const Divider(indent: 16),
          ],

        const SectionHeader('Checkout history'),
        if (_inspections.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Text('No checkout inspections yet.', style: TextStyle(color: AppColors.muted)),
          )
        else
          for (final insp in _inspections) ...[
            ListTile(
              title: Text(formatDate(insp.inspectedAt, withTime: true)),
              subtitle: Text(_inspectionSummary(insp)),
              trailing: StatusText(
                insp.isPassed ? 'Passed' : 'Failed',
                insp.isPassed ? AppColors.ok : AppColors.problem,
              ),
              onTap: () => context.push('/inspections/${insp.id}', extra: insp),
            ),
            const Divider(indent: 16),
          ],
      ],
    );
  }

  String _inspectionSummary(InspectionModel insp) {
    final parts = <String>['${insp.checklist.length} items checked'];
    if (insp.photos.isNotEmpty) {
      parts.add('${insp.photos.length} photo${insp.photos.length == 1 ? '' : 's'}');
    }
    return parts.join(', ');
  }
}
