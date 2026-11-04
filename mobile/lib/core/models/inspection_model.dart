class ChecklistItemModel {
  final String assetId;
  final String assetName;
  final String observedCondition;
  final String note;

  ChecklistItemModel({
    required this.assetId,
    required this.assetName,
    required this.observedCondition,
    this.note = '',
  });

  factory ChecklistItemModel.fromJson(Map<String, dynamic> json) {
    return ChecklistItemModel(
      assetId: json['assetId']?.toString() ?? '',
      assetName: json['assetName']?.toString() ?? '',
      observedCondition: json['observedCondition']?.toString() ?? 'WORKING',
      note: json['note']?.toString() ?? '',
    );
  }

  Map<String, dynamic> toJson() => {
    'assetId': assetId,
    'assetName': assetName,
    'observedCondition': observedCondition,
    'note': note,
  };
}

class PhotoMetadataModel {
  final String photoId;
  final String publicId;
  final String? format;
  final String? mimeType;
  final int? size;
  final String? secureUrl;
  final DateTime? uploadedAt;

  PhotoMetadataModel({
    required this.photoId,
    required this.publicId,
    this.format,
    this.mimeType,
    this.size,
    this.secureUrl,
    this.uploadedAt,
  });

  factory PhotoMetadataModel.fromJson(Map<String, dynamic> json) {
    return PhotoMetadataModel(
      photoId: json['photoId']?.toString() ?? '',
      publicId: json['publicId']?.toString() ?? '',
      format: json['format']?.toString(),
      mimeType: json['mimeType']?.toString(),
      size: (json['size'] as num?)?.toInt(),
      secureUrl: json['secureUrl']?.toString(),
      uploadedAt: json['uploadedAt'] != null ? DateTime.tryParse(json['uploadedAt'].toString()) : null,
    );
  }

  Map<String, dynamic> toJson() => {
    'photoId': photoId,
    'publicId': publicId,
    'format': format,
    'mimeType': mimeType,
    'size': size,
    'secureUrl': secureUrl,
    'uploadedAt': uploadedAt?.toIso8601String(),
  };
}

class InspectionModel {
  final String id;
  final String hostelId;
  final String? hostelName;
  final String roomId;
  final String? roomNumber;
  final String inspectionType;
  final String performedByUid;
  final List<ChecklistItemModel> checklist;
  final String result;
  final List<PhotoMetadataModel> photos;
  final String? studentSignature;
  final String? securitySignature;
  final String? inspectionSignature;
  final DateTime? inspectedAt;

  InspectionModel({
    required this.id,
    required this.hostelId,
    this.hostelName,
    required this.roomId,
    this.roomNumber,
    required this.inspectionType,
    required this.performedByUid,
    required this.checklist,
    required this.result,
    required this.photos,
    this.studentSignature,
    this.securitySignature,
    this.inspectionSignature,
    this.inspectedAt,
  });

  bool get isPassed => result == 'PASS';

  factory InspectionModel.fromJson(Map<String, dynamic> json) {
    final rawChecklist = json['checklist'] as List<dynamic>? ?? [];
    final rawPhotos = json['photos'] as List<dynamic>? ?? [];

    return InspectionModel(
      id: json['_id']?.toString() ?? '',
      hostelId: json['hostelId'] is Map ? json['hostelId']['_id'].toString() : json['hostelId']?.toString() ?? '',
      hostelName: json['hostelId'] is Map ? json['hostelId']['name']?.toString() : null,
      roomId: json['roomId'] is Map ? json['roomId']['_id'].toString() : json['roomId']?.toString() ?? '',
      roomNumber: json['roomId'] is Map ? json['roomId']['roomNumber']?.toString() : null,
      inspectionType: json['inspectionType']?.toString() ?? 'CHECK_OUT',
      performedByUid: json['performedByUid']?.toString() ?? '',
      checklist: rawChecklist.map((c) => ChecklistItemModel.fromJson(c as Map<String, dynamic>)).toList(),
      result: json['result']?.toString() ?? 'PASS',
      photos: rawPhotos.map((p) => PhotoMetadataModel.fromJson(p as Map<String, dynamic>)).toList(),
      studentSignature: json['studentSignature']?.toString(),
      securitySignature: json['securitySignature']?.toString(),
      inspectionSignature: json['inspectionSignature']?.toString(),
      inspectedAt: json['inspectedAt'] != null ? DateTime.tryParse(json['inspectedAt'].toString()) : null,
    );
  }
}
