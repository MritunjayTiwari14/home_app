import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/maintenance_model.dart';
import '../../../core/ui/app_theme.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/maintenance_repository.dart';

const _filters = ['ALL', 'PENDING', 'APPROVED', 'COMPLETED', 'REJECTED'];

class MaintenanceListScreen extends ConsumerStatefulWidget {
  const MaintenanceListScreen({super.key});

  @override
  ConsumerState<MaintenanceListScreen> createState() => _MaintenanceListScreenState();
}

class _MaintenanceListScreenState extends ConsumerState<MaintenanceListScreen> {
  String _selectedStatus = 'PENDING';
  late Future<List<MaintenanceRequestModel>> _requestsFuture;
  final Set<String> _updating = {};

  @override
  void initState() {
    super.initState();
    _loadRequests();
  }

  void _loadRequests() {
    final status = _selectedStatus == 'ALL' ? null : _selectedStatus;
    _requestsFuture = ref.read(maintenanceRepositoryProvider).getRequests(status: status);
  }

  Future<void> _updateStatus(MaintenanceRequestModel req, String newStatus) async {
    setState(() => _updating.add(req.id));
    try {
      await ref.read(maintenanceRepositoryProvider).updateStatus(req.id, newStatus);
      if (!mounted) return;
      showMessage(context, 'Request ${requestStatusLabel(newStatus).toLowerCase()}.');
      setState(_loadRequests);
    } catch (e) {
      if (mounted) showMessage(context, "Couldn't update request: ${friendlyError(e)}");
    } finally {
      if (mounted) setState(() => _updating.remove(req.id));
    }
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
        title: const Text('Maintenance'),
      ),
      body: Column(
        children: [
          SizedBox(
            height: 56,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              children: [
                for (final status in _filters)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(status == 'ALL' ? 'All' : requestStatusLabel(status)),
                      selected: _selectedStatus == status,
                      onSelected: (on) {
                        if (on) {
                          setState(() {
                            _selectedStatus = status;
                            _loadRequests();
                          });
                        }
                      },
                    ),
                  ),
              ],
            ),
          ),
          const Divider(),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                setState(_loadRequests);
                await _requestsFuture;
              },
              child: FutureBuilder<List<MaintenanceRequestModel>>(
                future: _requestsFuture,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return const Center(child: CircularProgressIndicator());
                  }
                  if (snapshot.hasError) {
                    return MessageView(
                      title: "Couldn't load maintenance requests",
                      message: friendlyError(snapshot.error!),
                      actionLabel: 'Try again',
                      onAction: () => setState(_loadRequests),
                    );
                  }

                  final requests = snapshot.data ?? [];
                  if (requests.isEmpty) {
                    return MessageView(
                      title: _selectedStatus == 'ALL'
                          ? 'No maintenance requests'
                          : 'No ${requestStatusLabel(_selectedStatus).toLowerCase()} requests',
                    );
                  }

                  return ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    itemCount: requests.length,
                    separatorBuilder: (_, __) => const Divider(indent: 16),
                    itemBuilder: (context, i) => _buildRequest(requests[i], isAdmin),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRequest(MaintenanceRequestModel req, bool isAdmin) {
    final where = [
      if (req.hostelName != null) req.hostelName!,
      if (req.roomNumber != null) 'room ${req.roomNumber}',
      if (req.assetName != null) req.assetName!,
    ].join(', ');
    final busy = _updating.contains(req.id);

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              StatusText.request(req.status),
              const Spacer(),
              Text(formatDate(req.createdAt), style: const TextStyle(fontSize: 13, color: AppColors.muted)),
            ],
          ),
          const SizedBox(height: 8),
          if (where.isNotEmpty)
            Text(sentenceCase(where), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(req.description, style: const TextStyle(fontSize: 14, color: AppColors.ink, height: 1.4)),
          if (isAdmin && (req.isPending || req.isApproved)) ...[
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                if (busy)
                  const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                else if (req.isPending) ...[
                  TextButton(
                    onPressed: () => _updateStatus(req, 'REJECTED'),
                    style: TextButton.styleFrom(foregroundColor: AppColors.problem),
                    child: const Text('Reject'),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: () => _updateStatus(req, 'APPROVED'),
                    style: FilledButton.styleFrom(minimumSize: const Size(0, 40)),
                    child: const Text('Approve'),
                  ),
                ] else if (req.isApproved) ...[
                  TextButton(
                    onPressed: () => _updateStatus(req, 'REJECTED'),
                    style: TextButton.styleFrom(foregroundColor: AppColors.problem),
                    child: const Text('Reject'),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: () => _updateStatus(req, 'COMPLETED'),
                    style: FilledButton.styleFrom(minimumSize: const Size(0, 40)),
                    child: const Text('Mark completed'),
                  ),
                ],
              ],
            ),
          ],
        ],
      ),
    );
  }
}
