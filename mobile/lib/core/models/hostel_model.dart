class HostelModel {
  final String id;
  final String name;
  final String? hostelId;
  final bool isActive;

  HostelModel({
    required this.id,
    required this.name,
    this.hostelId,
    required this.isActive,
  });

  factory HostelModel.fromJson(Map<String, dynamic> json) {
    return HostelModel(
      id: json['_id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      hostelId: json['hostelId']?.toString(),
      isActive: json['isActive'] != false,
    );
  }

  Map<String, dynamic> toJson() => {
    '_id': id,
    'name': name,
    'hostelId': hostelId,
    'isActive': isActive,
  };
}
