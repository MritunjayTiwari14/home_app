import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/maintenance_model.dart';
import '../../../core/network/api_client.dart';

final maintenanceRepositoryProvider = Provider<MaintenanceRepository>((ref) {
  final dio = ref.watch(dioProvider);
  return MaintenanceRepository(dio);
});

class MaintenanceRepository {
  final Dio _dio;

  MaintenanceRepository(this._dio);

  Future<List<MaintenanceRequestModel>> getRequests({String? hostelId, String? roomId, String? status}) async {
    final params = <String, dynamic>{'limit': 100};
    if (hostelId != null) params['hostelId'] = hostelId;
    if (roomId != null) params['roomId'] = roomId;
    if (status != null) params['status'] = status;

    final res = await _dio.get('/maintenance-requests', queryParameters: params);
    final list = res.data['data']['maintenanceRequests'] as List<dynamic>? ?? [];
    return list.map((m) => MaintenanceRequestModel.fromJson(m as Map<String, dynamic>)).toList();
  }

  Future<MaintenanceRequestModel> createRequest({
    required String hostelId,
    required String roomId,
    required String assetId,
    required String description,
  }) async {
    final res = await _dio.post('/maintenance-requests', data: {
      'hostelId': hostelId,
      'roomId': roomId,
      'assetId': assetId,
      'description': description.trim(),
    });
    return MaintenanceRequestModel.fromJson(res.data['data']['maintenanceRequest']);
  }

  Future<MaintenanceRequestModel> updateStatus(String requestId, String status, {String? description}) async {
    final res = await _dio.patch('/maintenance-requests/$requestId', data: {
      'status': status,
      if (description != null) 'description': description,
    });
    return MaintenanceRequestModel.fromJson(res.data['data']['maintenanceRequest']);
  }
}
