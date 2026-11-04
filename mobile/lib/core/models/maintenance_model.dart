class MaintenanceRequestModel {
  final String id;
  final String hostelId;
  final String roomId;
  final String assetId;
  final String? inspectionId;
  // Populated by the backend list endpoint (hostelId/roomId/assetId are expanded).
  final String? hostelName;
  final String? roomNumber;
  final String? assetName;
  final String description;
  final String status;
  final String reportedByUid;
  final DateTime? createdAt;

  MaintenanceRequestModel({
    required this.id,
    required this.hostelId,
    required this.roomId,
    required this.assetId,
    this.inspectionId,
    this.hostelName,
    this.roomNumber,
    this.assetName,
    required this.description,
    required this.status,
    required this.reportedByUid,
    this.createdAt,
  });

  bool get isPending => status == 'PENDING';
  bool get isApproved => status == 'APPROVED';
  bool get isRejected => status == 'REJECTED';
  bool get isCompleted => status == 'COMPLETED';

  factory MaintenanceRequestModel.fromJson(Map<String, dynamic> json) {
    return MaintenanceRequestModel(
      id: json['_id']?.toString() ?? '',
      hostelId: json['hostelId'] is Map ? json['hostelId']['_id'].toString() : json['hostelId']?.toString() ?? '',
      roomId: json['roomId'] is Map ? json['roomId']['_id'].toString() : json['roomId']?.toString() ?? '',
      assetId: json['assetId'] is Map ? json['assetId']['_id'].toString() : json['assetId']?.toString() ?? '',
      inspectionId: json['inspectionId'] is Map ? json['inspectionId']['_id']?.toString() : json['inspectionId']?.toString(),
      hostelName: json['hostelId'] is Map ? json['hostelId']['name']?.toString() : null,
      roomNumber: json['roomId'] is Map ? json['roomId']['roomNumber']?.toString() : null,
      assetName: json['assetId'] is Map ? json['assetId']['name']?.toString() : null,
      description: json['description']?.toString() ?? '',
      status: json['status']?.toString() ?? 'PENDING',
      reportedByUid: json['reportedByUid']?.toString() ?? '',
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}
