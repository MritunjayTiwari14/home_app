import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/models/asset_model.dart';
import '../../../core/models/inspection_model.dart';
import '../../../core/ui/app_theme.dart';
import '../../hostel/data/hostel_repository.dart';
import '../data/inspection_repository.dart';

const _maxPhotos = 5;
const _conditionOptions = ['GOOD', 'WORKING', 'NOT_WORKING', 'DAMAGED'];

class InspectionFormScreen extends ConsumerStatefulWidget {
  final String hostelId;
  final String roomId;
  const InspectionFormScreen({super.key, required this.hostelId, required this.roomId});

  @override
  ConsumerState<InspectionFormScreen> createState() => _InspectionFormScreenState();
}

class _InspectionFormScreenState extends ConsumerState<InspectionFormScreen> {
  final _picker = ImagePicker();
  List<AssetModel> _assets = [];
  bool _isLoadingAssets = true;
  String? _assetsError;

  final Map<String, String> _conditions = {};
  final Map<String, TextEditingController> _noteControllers = {};

  final List<File> _photos = [];
  String? _studentSignature;
  String? _staffSignature;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _fetchRoomAssets();
  }

  @override
  void dispose() {
    for (final c in _noteControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _fetchRoomAssets() async {
    setState(() {
      _isLoadingAssets = true;
      _assetsError = null;
    });
    try {
      final assets = await ref.read(hostelRepositoryProvider).getRoomAssets(widget.roomId, isActive: true);
      if (!mounted) return;
      setState(() {
        _assets = assets;
        _isLoadingAssets = false;
        for (final asset in assets) {
          _conditions[asset.id] = asset.condition == 'UNKNOWN' ? 'WORKING' : asset.condition;
          _noteControllers.putIfAbsent(asset.id, TextEditingController.new);
        }
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _assetsError = friendlyError(e);
        _isLoadingAssets = false;
      });
    }
  }

  Future<void> _addPhoto(ImageSource source) async {
    if (_photos.length >= _maxPhotos) {
      showMessage(context, 'You can attach up to $_maxPhotos photos.');
      return;
    }
    final image = await _picker.pickImage(source: source, imageQuality: 80);
    if (image != null && mounted) setState(() => _photos.add(File(image.path)));
  }

  Future<void> _openSignatureSheet({required bool student}) async {
    final result = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _SignatureSheet(title: student ? 'Student signature' : 'Inspector signature'),
    );
    if (result != null && mounted) {
      setState(() {
        if (student) {
          _studentSignature = result;
        } else {
          _staffSignature = result;
        }
      });
    }
  }

  Future<void> _submitInspection() async {
    if (_assets.isEmpty) return;
    setState(() => _submitting = true);

    try {
      final checklist = _assets
          .map((a) => ChecklistItemModel(
                assetId: a.id,
                assetName: a.name,
                observedCondition: _conditions[a.id] ?? 'WORKING',
                note: _noteControllers[a.id]?.text.trim() ?? '',
              ))
          .toList();

      final repo = ref.read(inspectionRepositoryProvider);
      final created = await repo.createInspection(
        hostelId: widget.hostelId,
        roomId: widget.roomId,
        checklist: checklist,
        studentSignature: _studentSignature,
        securitySignature: _staffSignature,
      );

      // The inspection is saved at this point. A photo failure must not look
      // like a failed submission, or people resubmit and create duplicates.
      String? photoWarning;
      if (_photos.isNotEmpty) {
        try {
          await repo.uploadPhotos(created.id, _photos);
        } catch (e) {
          photoWarning = friendlyError(e);
        }
      }

      if (!mounted) return;
      await _showResult(created, photoWarning);
    } catch (e) {
      if (mounted) showMessage(context, "Couldn't submit inspection: ${friendlyError(e)}");
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _showResult(InspectionModel created, String? photoWarning) {
    final passed = created.isPassed;
    return showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: Text(passed ? 'Inspection passed' : 'Inspection failed'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              passed
                  ? 'All items are in order. The inspection has been saved.'
                  : 'Some items are damaged or not working. Maintenance requests have been created for them.',
            ),
            if (photoWarning != null) ...[
              const SizedBox(height: 12),
              Text(
                "The photos couldn't be uploaded: $photoWarning",
                style: const TextStyle(color: AppColors.problem),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.pop(true);
            },
            child: const Text('Back to room'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.pushReplacement('/inspections/${created.id}');
            },
            child: const Text('View report'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final problemCount = _conditions.values.where(isProblemCondition).length;

    Widget body;
    if (_isLoadingAssets) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_assetsError != null) {
      body = MessageView(
        title: "Couldn't load the room's items",
        message: _assetsError,
        actionLabel: 'Try again',
        onAction: _fetchRoomAssets,
      );
    } else if (_assets.isEmpty) {
      body = const MessageView(
        title: 'This room has no items',
        message: 'A hostel administrator needs to add the room\'s items before it can be inspected.',
      );
    } else {
      body = _buildForm();
    }

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(tooltip: 'Close', icon: const Icon(Icons.close), onPressed: () => context.pop()),
        title: const Text('Checkout inspection'),
      ),
      body: body,
      bottomNavigationBar: _assets.isEmpty
          ? null
          : BottomAction(
              label: problemCount == 0
                  ? 'Submit inspection'
                  : 'Submit with $problemCount problem${problemCount == 1 ? '' : 's'}',
              busy: _submitting,
              onPressed: _submitInspection,
            ),
    );
  }

  Widget _buildForm() {
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        const Padding(
          padding: EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: Text(
            'Set the condition of every item. Items marked damaged or not working get a maintenance request automatically.',
            style: TextStyle(color: AppColors.muted, height: 1.4),
          ),
        ),
        const SectionHeader('Items'),
        for (final asset in _assets) ...[
          _buildAssetRow(asset),
          const Divider(indent: 16),
        ],

        SectionHeader('Photos', trailing: Padding(
          padding: const EdgeInsets.only(right: 8),
          child: Text('${_photos.length} of $_maxPhotos', style: const TextStyle(color: AppColors.muted)),
        )),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _addPhoto(ImageSource.camera),
                  icon: const Icon(Icons.photo_camera_outlined, size: 20),
                  label: const Text('Take photo'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _addPhoto(ImageSource.gallery),
                  icon: const Icon(Icons.photo_outlined, size: 20),
                  label: const Text('From gallery'),
                ),
              ),
            ],
          ),
        ),
        if (_photos.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (var i = 0; i < _photos.length; i++) _buildThumbnail(i),
              ],
            ),
          ),

        const SectionHeader('Signatures'),
        _buildSignatureRow('Student', _studentSignature, () => _openSignatureSheet(student: true)),
        const Divider(indent: 16),
        _buildSignatureRow('Inspector', _staffSignature, () => _openSignatureSheet(student: false)),
      ],
    );
  }

  Widget _buildAssetRow(AssetModel asset) {
    final selected = _conditions[asset.id] ?? 'WORKING';
    final hasProblem = isProblemCondition(selected);

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text.rich(
            TextSpan(
              text: sentenceCase(asset.name),
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink),
              children: [
                TextSpan(
                  text: '  ×${asset.quantity}',
                  style: const TextStyle(fontWeight: FontWeight.w400, color: AppColors.muted),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final c in _conditionOptions)
                ChoiceChip(
                  label: Text(conditionLabel(c)),
                  selected: selected == c,
                  selectedColor: isProblemCondition(c) ? AppColors.problemSoft : AppColors.primarySoft,
                  labelStyle: TextStyle(
                    fontSize: 13,
                    fontWeight: selected == c ? FontWeight.w600 : FontWeight.w400,
                    color: selected == c ? conditionColor(c) : AppColors.ink,
                  ),
                  side: BorderSide(color: selected == c ? conditionColor(c) : AppColors.line),
                  onSelected: (on) {
                    if (on) setState(() => _conditions[asset.id] = c);
                  },
                ),
            ],
          ),
          // Only ask for a note when it matters; keeps the list short.
          if (hasProblem || (_noteControllers[asset.id]?.text.isNotEmpty ?? false)) ...[
            const SizedBox(height: 10),
            TextField(
              controller: _noteControllers[asset.id],
              maxLength: 500,
              decoration: InputDecoration(
                isDense: true,
                counterText: '',
                hintText: hasProblem ? 'Describe the problem' : 'Note',
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildThumbnail(int index) {
    return SizedBox(
      width: 76,
      height: 76,
      child: Stack(
        children: [
          Positioned.fill(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: Image.file(_photos[index], fit: BoxFit.cover),
            ),
          ),
          Positioned(
            top: 2,
            right: 2,
            child: Material(
              color: Colors.black54,
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: () => setState(() => _photos.removeAt(index)),
                child: const Padding(
                  padding: EdgeInsets.all(4),
                  child: Icon(Icons.close, size: 14, color: Colors.white, semanticLabel: 'Remove photo'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSignatureRow(String who, String? signature, VoidCallback onTap) {
    final signed = signature != null;
    return ListTile(
      title: Text('$who signature'),
      subtitle: Text(
        signed ? 'Signed' : 'Not signed',
        style: TextStyle(color: signed ? AppColors.ok : AppColors.muted),
      ),
      trailing: TextButton(onPressed: onTap, child: Text(signed ? 'Sign again' : 'Sign')),
      onTap: onTap,
    );
  }
}

class _SignatureSheet extends StatefulWidget {
  final String title;
  const _SignatureSheet({required this.title});

  @override
  State<_SignatureSheet> createState() => _SignatureSheetState();
}

class _SignatureSheetState extends State<_SignatureSheet> {
  final List<Offset?> _points = [];
  // Real on-screen canvas size, so the exported PNG matches what was drawn.
  Size _canvasSize = const Size(340, 180);

  Future<String?> _exportPngBase64() async {
    if (_points.isEmpty) return null;
    final w = _canvasSize.width;
    final h = _canvasSize.height;

    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder, Rect.fromLTWH(0, 0, w, h));
    canvas.drawRect(Rect.fromLTWH(0, 0, w, h), Paint()..color = Colors.white);
    _paintStrokes(canvas, _points, 3.0);

    final image = await recorder.endRecording().toImage(w.round(), h.round());
    final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
    if (byteData == null) return null;
    return 'data:image/png;base64,${base64Encode(byteData.buffer.asUint8List())}';
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            const Text('Sign inside the box.', style: TextStyle(color: AppColors.muted)),
            const SizedBox(height: 12),
            Container(
              height: 180,
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border.all(color: AppColors.line),
                borderRadius: BorderRadius.circular(8),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: LayoutBuilder(
                  builder: (_, constraints) {
                    _canvasSize = constraints.biggest;
                    return GestureDetector(
                      onPanStart: (d) => setState(() => _points.add(d.localPosition)),
                      onPanUpdate: (d) => setState(() => _points.add(d.localPosition)),
                      onPanEnd: (_) => setState(() => _points.add(null)),
                      child: CustomPaint(
                        painter: _SignaturePainter(_points),
                        child: const SizedBox.expand(),
                      ),
                    );
                  },
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                TextButton(
                  onPressed: _points.isEmpty ? null : () => setState(_points.clear),
                  child: const Text('Clear'),
                ),
                const Spacer(),
                TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
                const SizedBox(width: 8),
                FilledButton(
                  onPressed: _points.isEmpty
                      ? null
                      : () async {
                          final data = await _exportPngBase64();
                          if (context.mounted) Navigator.pop(context, data);
                        },
                  child: const Text('Save signature'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

void _paintStrokes(Canvas canvas, List<Offset?> points, double width) {
  final line = Paint()
    ..color = AppColors.ink
    ..strokeWidth = width
    ..strokeCap = StrokeCap.round
    ..style = PaintingStyle.stroke;
  final dot = Paint()
    ..color = AppColors.ink
    ..style = PaintingStyle.fill;

  for (var i = 0; i < points.length; i++) {
    final p = points[i];
    if (p == null) continue;
    final next = i < points.length - 1 ? points[i + 1] : null;
    if (next != null) {
      canvas.drawLine(p, next, line);
    } else if (i == 0 || points[i - 1] == null) {
      canvas.drawCircle(p, width / 2, dot);
    }
  }
}

class _SignaturePainter extends CustomPainter {
  final List<Offset?> points;
  _SignaturePainter(this.points);

  @override
  void paint(Canvas canvas, Size size) => _paintStrokes(canvas, points, 2.8);

  // The points list is mutated in place, so always repaint.
  @override
  bool shouldRepaint(covariant _SignaturePainter oldDelegate) => true;
}
