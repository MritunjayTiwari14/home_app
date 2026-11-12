import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/hostel_model.dart';
import '../../../core/ui/app_theme.dart';
import '../../hostel/data/hostel_repository.dart';
import '../data/report_repository.dart';

class ReportsScreen extends ConsumerStatefulWidget {
  const ReportsScreen({super.key});

  @override
  ConsumerState<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends ConsumerState<ReportsScreen> {
  late Future<Map<String, dynamic>> _maintenanceFuture;
  late Future<List<HostelModel>> _hostelsFuture;

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _load() {
    _maintenanceFuture = ref.read(reportRepositoryProvider).getMaintenanceSummary();
    _hostelsFuture = ref.read(hostelRepositoryProvider).getHostels();
  }

  void _showInventory(HostelModel hostel) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => FutureBuilder<Map<String, dynamic>>(
        future: ref.read(reportRepositoryProvider).getHostelInventoryReport(hostel.id),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const SizedBox(height: 240, child: Center(child: CircularProgressIndicator()));
          }
          if (snapshot.hasError) {
            return Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
              child: Text("Couldn't load inventory: ${friendlyError(snapshot.error!)}"),
            );
          }

          final inv = snapshot.data?['inventorySummary'] as Map<String, dynamic>? ?? {};
          final counts = inv['conditionCounts'] as Map<String, dynamic>? ?? {};

          // conditionCounts values are {records, physicalQuantity}; show quantities.
          int qty(String key) => ((counts[key] as Map?)?['physicalQuantity'] as num?)?.toInt() ?? 0;

          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(hostel.name, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 16),
                  _Row('Rooms', '${inv['activeRooms'] ?? 0} active of ${inv['totalRooms'] ?? 0}'),
                  _Row('Items', '${inv['totalPhysicalAssetQuantity'] ?? 0}'),
                  const SizedBox(height: 16),
                  const Text('By condition', style: TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 4),
                  for (final c in const ['GOOD', 'WORKING', 'NOT_WORKING', 'DAMAGED', 'UNKNOWN'])
                    _Row(conditionLabel(c), '${qty(c)}', valueColor: qty(c) > 0 ? conditionColor(c) : null),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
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
        title: const Text('Reports'),
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          setState(_load);
          await Future.wait([_maintenanceFuture, _hostelsFuture]);
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 32),
          children: [
            const SectionHeader('Maintenance requests'),
            FutureBuilder<Map<String, dynamic>>(
              future: _maintenanceFuture,
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()));
                }
                if (snapshot.hasError) {
                  return Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Text(friendlyError(snapshot.error!), style: const TextStyle(color: AppColors.problem)),
                  );
                }
                final summary = snapshot.data?['summary'] as Map<String, dynamic>? ?? {};
                final byStatus = summary['byStatus'] as Map<String, dynamic>? ?? {};
                return Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Column(
                    children: [
                      for (final s in const ['PENDING', 'APPROVED', 'COMPLETED', 'REJECTED'])
                        _Row(requestStatusLabel(s), '${byStatus[s] ?? 0}'),
                      const Divider(),
                      _Row('Total', '${summary['totalRequests'] ?? 0}', bold: true),
                    ],
                  ),
                );
              },
            ),
            const SectionHeader('Inventory by hostel'),
            FutureBuilder<List<HostelModel>>(
              future: _hostelsFuture,
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()));
                }
                final hostels = snapshot.data ?? [];
                if (hostels.isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 16),
                    child: Text('No hostels yet.', style: TextStyle(color: AppColors.muted)),
                  );
                }
                return Column(
                  children: [
                    for (final hostel in hostels) ...[
                      ListTile(
                        title: Text(hostel.name),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => _showInventory(hostel),
                      ),
                      const Divider(indent: 16),
                    ],
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  final String label;
  final String value;
  final bool bold;
  final Color? valueColor;
  const _Row(this.label, this.value, {this.bold = false, this.valueColor});

  @override
  Widget build(BuildContext context) {
    final weight = bold ? FontWeight.w600 : FontWeight.w400;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Expanded(child: Text(label, style: TextStyle(fontSize: 15, fontWeight: weight))),
          Text(
            value,
            style: TextStyle(
              fontSize: 15,
              fontWeight: bold ? FontWeight.w600 : FontWeight.w500,
              color: valueColor ?? AppColors.ink,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
