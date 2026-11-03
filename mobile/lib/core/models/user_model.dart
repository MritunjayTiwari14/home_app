class UserModel {
  final String id;
  final String firebaseUid;
  final String displayName;
  final String email;
  final String phoneNumber;
  final String role;
  final List<String> assignedHostelIds;
  final bool isActive;

  UserModel({
    required this.id,
    required this.firebaseUid,
    required this.displayName,
    required this.email,
    required this.phoneNumber,
    required this.role,
    required this.assignedHostelIds,
    required this.isActive,
  });

  bool get isHostelAdmin => role == 'HOSTEL_ADMIN';
  bool get isWarden => role == 'WARDEN';
  bool get isSecurity => role == 'SECURITY';

  bool hasHostelAccess(String hostelId) {
    if (isHostelAdmin) return true;
    return assignedHostelIds.contains(hostelId);
  }

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final rawHostels = json['assignedHostelIds'] as List<dynamic>? ?? [];
    final hostelIds = rawHostels.map((h) {
      if (h is Map<String, dynamic>) {
        return h['_id']?.toString() ?? '';
      }
      return h.toString();
    }).where((id) => id.isNotEmpty).toList();

    return UserModel(
      id: json['_id']?.toString() ?? '',
      firebaseUid: json['firebaseUid']?.toString() ?? '',
      displayName: json['displayName']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      phoneNumber: json['phoneNumber']?.toString() ?? '',
      role: json['role']?.toString() ?? 'SECURITY',
      assignedHostelIds: hostelIds,
      isActive: json['isActive'] == true,
    );
  }

  Map<String, dynamic> toJson() => {
    '_id': id,
    'firebaseUid': firebaseUid,
    'displayName': displayName,
    'email': email,
    'phoneNumber': phoneNumber,
    'role': role,
    'assignedHostelIds': assignedHostelIds,
    'isActive': isActive,
  };
}
