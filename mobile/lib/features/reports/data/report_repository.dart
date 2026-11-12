import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_client.dart';

final reportRepositoryProvider = Provider<ReportRepository>((ref) {
  final dio = ref.watch(dioProvider);
  return ReportRepository(dio);
});

class ReportRepository {
  final Dio _dio;

  ReportRepository(this._dio);

  Future<Map<String, dynamic>> getHostelInventoryReport(String hostelId) async {
    final res = await _dio.get('/reports/hostels/$hostelId/inventory');
    return res.data['data'] as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> getRoomAssetsReport(String roomId) async {
    final res = await _dio.get('/reports/rooms/$roomId/assets');
    return res.data['data'] as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> getMaintenanceSummary({String? hostelId}) async {
    final params = <String, dynamic>{};
    if (hostelId != null) params['hostelId'] = hostelId;
    final res = await _dio.get('/reports/maintenance', queryParameters: params);
    return res.data['data'] as Map<String, dynamic>;
  }
}
