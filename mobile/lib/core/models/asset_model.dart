class AssetModel {
  final String id;
  final String hostelId;
  final String roomId;
  final String name;
  final int quantity;
  final String condition;
  final bool isActive;

  AssetModel({
    required this.id,
    required this.hostelId,
    required this.roomId,
    required this.name,
    required this.quantity,
    required this.condition,
    required this.isActive,
  });

  factory AssetModel.fromJson(Map<String, dynamic> json) {
    return AssetModel(
      id: json['_id']?.toString() ?? '',
      hostelId: json['hostelId'] is Map ? json['hostelId']['_id'].toString() : json['hostelId']?.toString() ?? '',
      roomId: json['roomId'] is Map ? json['roomId']['_id'].toString() : json['roomId']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      quantity: (json['quantity'] as num?)?.toInt() ?? 1,
      condition: json['condition']?.toString() ?? 'WORKING',
      isActive: json['isActive'] != false,
    );
  }

  Map<String, dynamic> toJson() => {
    '_id': id,
    'hostelId': hostelId,
    'roomId': roomId,
    'name': name,
    'quantity': quantity,
    'condition': condition,
    'isActive': isActive,
  };
}
