class RoomModel {
  final String id;
  final String hostelId;
  final String roomNumber;
  final List<String> assignedStudentIds;
  final bool isActive;

  RoomModel({
    required this.id,
    required this.hostelId,
    required this.roomNumber,
    required this.assignedStudentIds,
    required this.isActive,
  });

  factory RoomModel.fromJson(Map<String, dynamic> json) {
    final hId = json['hostelId'];
    final parsedHostelId = (hId is Map<String, dynamic>) ? (hId['_id']?.toString() ?? '') : (hId?.toString() ?? '');

    final students = (json['assignedStudentIds'] as List<dynamic>? ?? [])
        .map((s) => s.toString())
        .toList();

    return RoomModel(
      id: json['_id']?.toString() ?? '',
      hostelId: parsedHostelId,
      roomNumber: json['roomNumber']?.toString() ?? '',
      assignedStudentIds: students,
      isActive: json['isActive'] != false,
    );
  }

  Map<String, dynamic> toJson() => {
    '_id': id,
    'hostelId': hostelId,
    'roomNumber': roomNumber,
    'assignedStudentIds': assignedStudentIds,
    'isActive': isActive,
  };
}
