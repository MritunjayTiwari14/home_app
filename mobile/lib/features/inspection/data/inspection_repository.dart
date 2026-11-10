import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/inspection_model.dart';
import '../../../core/network/api_client.dart';

final inspectionRepositoryProvider = Provider<InspectionRepository>((ref) {
  final dio = ref.watch(dioProvider);
  return InspectionRepository(dio);
});

class InspectionRepository {
  final Dio _dio;

  InspectionRepository(this._dio);

  Future<InspectionModel> createInspection({
    required String hostelId,
    required String roomId,
    required List<ChecklistItemModel> checklist,
    String? studentSignature,
    String? securitySignature,
    String? inspectionSignature,
  }) async {
    final payload = {
      'hostelId': hostelId,
      'roomId': roomId,
      'inspectionType': 'CHECK_OUT',
      'checklist': checklist.map((c) => c.toJson()).toList(),
      if (studentSignature != null) 'studentSignature': studentSignature,
      if (securitySignature != null) 'securitySignature': securitySignature,
      if (inspectionSignature != null) 'inspectionSignature': inspectionSignature,
    };

    final res = await _dio.post('/inspections', data: payload);
    return InspectionModel.fromJson(res.data['data']['inspection']);
  }

  Future<void> uploadPhotos(String inspectionId, List<File> photoFiles) async {
    if (photoFiles.isEmpty) return;

    final formData = FormData();
    for (final file in photoFiles) {
      final filename = file.path.split('/').last.split('\\').last;
      formData.files.add(
        MapEntry(
          'photos',
          await MultipartFile.fromFile(file.path, filename: filename),
        ),
      );
    }

    await _dio.post(
      '/inspections/$inspectionId/photos',
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
  }

  Future<void> uploadSignatures({
    required String inspectionId,
    File? studentSigFile,
    File? securitySigFile,
  }) async {
    final formData = FormData();
    if (studentSigFile != null) {
      formData.files.add(
        MapEntry('studentSignature', await MultipartFile.fromFile(studentSigFile.path, filename: 'student_sig.png')),
      );
    }
    if (securitySigFile != null) {
      formData.files.add(
        MapEntry('securitySignature', await MultipartFile.fromFile(securitySigFile.path, filename: 'security_sig.png')),
      );
    }

    await _dio.post(
      '/inspections/$inspectionId/signatures',
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
  }

  Future<List<InspectionModel>> getInspections({String? hostelId, String? roomId}) async {
    final params = <String, dynamic>{'limit': 100};
    if (hostelId != null) params['hostelId'] = hostelId;
    if (roomId != null) params['roomId'] = roomId;

    final res = await _dio.get('/inspections', queryParameters: params);
    final list = res.data['data']['inspections'] as List<dynamic>? ?? [];
    return list.map((i) => InspectionModel.fromJson(i as Map<String, dynamic>)).toList();
  }

  Future<InspectionModel> getInspection(String inspectionId) async {
    final res = await _dio.get('/inspections/$inspectionId');
    return InspectionModel.fromJson(res.data['data']['inspection']);
  }

  Future<String?> getPhotoSignedUrl(String inspectionId, String photoId) async {
    final res = await _dio.get('/inspections/$inspectionId/photos/$photoId?format=json');
    return res.data['data']?['signedUrl']?.toString();
  }
}
