import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/hostel_model.dart';
import '../../../core/models/room_model.dart';
import '../../../core/models/asset_model.dart';
import '../../../core/network/api_client.dart';

final hostelRepositoryProvider = Provider<HostelRepository>((ref) {
  final dio = ref.watch(dioProvider);
  return HostelRepository(dio);
});

class HostelRepository {
  final Dio _dio;

  HostelRepository(this._dio);

  /// The backend paginates every list (default 20, max 100 per page). Fetch all
  /// pages so hostels with more than 20 rooms/assets are shown completely.
  Future<List<Map<String, dynamic>>> _fetchAllPages(
    String path,
    String listKey, [
    Map<String, dynamic> query = const {},
  ]) async {
    final items = <Map<String, dynamic>>[];
    var page = 1;
    while (true) {
      final res = await _dio.get(path, queryParameters: {...query, 'page': page, 'limit': 100});
      final data = res.data['data'] as Map<String, dynamic>;
      final list = (data[listKey] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
      items.addAll(list);
      final totalPages = (data['pagination']?['totalPages'] as num?)?.toInt() ?? 1;
      if (list.isEmpty || page >= totalPages) break;
      page++;
    }
    return items;
  }

  // ==========================================
  // HOSTEL ENDPOINTS
  // ==========================================

  Future<List<HostelModel>> getHostels({bool? isActive}) async {
    final queryParams = <String, dynamic>{};
    if (isActive != null) queryParams['isActive'] = isActive;

    final list = await _fetchAllPages('/hostels', 'hostels', queryParams);
    return list.map(HostelModel.fromJson).toList();
  }

  Future<HostelModel> getHostel(String hostelId) async {
    final res = await _dio.get('/hostels/$hostelId');
    return HostelModel.fromJson(res.data['data']['hostel']);
  }

  Future<HostelModel> createHostel({required String name, String? hostelId}) async {
    final res = await _dio.post('/hostels', data: {
      'name': name.trim(),
      if (hostelId != null && hostelId.trim().isNotEmpty) 'hostelId': hostelId.trim(),
      'isActive': true,
    });
    return HostelModel.fromJson(res.data['data']['hostel']);
  }

  Future<HostelModel> updateHostel(String hostelId, {String? name, String? customHostelId, bool? isActive}) async {
    final res = await _dio.patch('/hostels/$hostelId', data: {
      if (name != null) 'name': name.trim(),
      if (customHostelId != null) 'hostelId': customHostelId.trim(),
      if (isActive != null) 'isActive': isActive,
    });
    return HostelModel.fromJson(res.data['data']['hostel']);
  }

  // ==========================================
  // ROOM ENDPOINTS
  // ==========================================

  Future<List<RoomModel>> getRooms(String hostelId, {bool? isActive}) async {
    final queryParams = <String, dynamic>{};
    if (isActive != null) queryParams['isActive'] = isActive;

    final list = await _fetchAllPages('/hostels/$hostelId/rooms', 'rooms', queryParams);
    return list.map(RoomModel.fromJson).toList();
  }

  Future<RoomModel> getRoom(String roomId) async {
    final res = await _dio.get('/rooms/$roomId');
    return RoomModel.fromJson(res.data['data']['room']);
  }

  Future<RoomModel> createRoom(
    String hostelId, {
    required String roomNumber,
    List<String>? assignedStudentIds,
    bool? isActive,
  }) async {
    final res = await _dio.post('/hostels/$hostelId/rooms', data: {
      'roomNumber': roomNumber.trim(),
      if (assignedStudentIds != null) 'assignedStudentIds': assignedStudentIds,
      if (isActive != null) 'isActive': isActive,
    });
    return RoomModel.fromJson(res.data['data']['room']);
  }

  Future<RoomModel> updateRoom(
    String roomId, {
    String? roomNumber,
    List<String>? assignedStudentIds,
    bool? isActive,
  }) async {
    final res = await _dio.patch('/rooms/$roomId', data: {
      if (roomNumber != null) 'roomNumber': roomNumber.trim(),
      if (assignedStudentIds != null) 'assignedStudentIds': assignedStudentIds,
      if (isActive != null) 'isActive': isActive,
    });
    return RoomModel.fromJson(res.data['data']['room']);
  }

  // ==========================================
  // ASSET ENDPOINTS
  // ==========================================

  Future<List<AssetModel>> getRoomAssets(String roomId, {bool? isActive}) async {
    final queryParams = <String, dynamic>{};
    if (isActive != null) queryParams['isActive'] = isActive;

    final list = await _fetchAllPages('/rooms/$roomId/assets', 'assets', queryParams);
    return list.map(AssetModel.fromJson).toList();
  }

  Future<AssetModel> getAsset(String assetId) async {
    final res = await _dio.get('/assets/$assetId');
    return AssetModel.fromJson(res.data['data']['asset']);
  }

  Future<AssetModel> createRoomAsset(
    String roomId, {
    required String name,
    required int quantity,
    String? condition,
    bool? isActive,
  }) async {
    final res = await _dio.post('/rooms/$roomId/assets', data: {
      'name': name.trim().toLowerCase(),
      'quantity': quantity,
      if (condition != null) 'condition': condition,
      if (isActive != null) 'isActive': isActive,
    });
    return AssetModel.fromJson(res.data['data']['asset']);
  }

  Future<AssetModel> updateAsset(
    String assetId, {
    String? name,
    int? quantity,
    String? condition,
    bool? isActive,
  }) async {
    final res = await _dio.patch('/assets/$assetId', data: {
      if (name != null) 'name': name.trim().toLowerCase(),
      if (quantity != null) 'quantity': quantity,
      if (condition != null) 'condition': condition,
      if (isActive != null) 'isActive': isActive,
    });
    return AssetModel.fromJson(res.data['data']['asset']);
  }
}
