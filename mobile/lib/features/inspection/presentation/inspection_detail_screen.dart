import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/inspection_model.dart';
import '../../../core/ui/app_theme.dart';
import '../data/inspection_repository.dart';

class InspectionDetailScreen extends ConsumerStatefulWidget {
  final String inspectionId;
  final InspectionModel? inspection;

  const InspectionDetailScreen({super.key, required this.inspectionId, this.inspection});

  @override
  ConsumerState<InspectionDetailScreen> createState() => _InspectionDetailScreenState();
}

class _InspectionDetailScreenState extends ConsumerState<InspectionDetailScreen> {
  InspectionModel? _inspection;
  bool _loading = false;
  String? _error;

  // Photos are stored as *authenticated* Cloudinary assets, so their public
  // secureUrl is always rejected. We ask the backend for short-lived signed URLs.
  final Map<String, String> _signedUrls = {};

  @override
  void initState() {
    super.initState();
    _inspection = widget.inspection;
    _fetchInspection();
  }

  Future<void> _fetchInspection() async {
    if (_inspection == null) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final fresh = await ref.read(inspectionRepositoryProvider).getInspection(widget.inspectionId);
      if (!mounted) return;
      setState(() {
        _inspection = fresh;
        _loading = false;
      });
      _loadSignedUrls(fresh);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        if (_inspection == null) _error = friendlyError(e);
      });
    }
  }

  Future<void> _loadSignedUrls(InspectionModel insp) async {
    final repo = ref.read(inspectionRepositoryProvider);
    for (final photo in insp.photos) {
      if (_signedUrls.containsKey(photo.photoId)) continue;
      try {
        final url = await repo.getPhotoSignedUrl(insp.id, photo.photoId);
        if (url != null && url.isNotEmpty && mounted) {
          setState(() => _signedUrls[photo.photoId] = url);
        }
      } catch (_) {
        // Leave the placeholder; other photos can still load.
      }
    }
  }

  void _goBack() {
    if (context.canPop()) {
      context.pop();
    } else if (_inspection != null) {
      context.go('/hostels/${_inspection!.hostelId}/rooms/${_inspection!.roomId}');
    } else {
      context.go('/hostels');
    }
  }

  void _openPhoto(PhotoMetadataModel photo) {
    final url = _signedUrls[photo.photoId];
    if (url == null) return;
    showDialog(
      context: context,
      builder: (ctx) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            Positioned.fill(
              child: InteractiveViewer(
                maxScale: 4,
                child: Image.network(
                  url,
                  fit: BoxFit.contain,
                  loadingBuilder: (_, child, progress) =>
                      progress == null ? child : const Center(child: CircularProgressIndicator(color: Colors.white)),
                  errorBuilder: (_, __, ___) => const Center(
                    child: Text("Couldn't load this photo.", style: TextStyle(color: Colors.white70)),
                  ),
                ),
              ),
            ),
            SafeArea(
              child: IconButton(
                tooltip: 'Close',
                icon: const Icon(Icons.close, color: Colors.white),
                onPressed: () => Navigator.of(ctx).pop(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget body;
    if (_loading && _inspection == null) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_error != null && _inspection == null) {
      body = MessageView(
        title: "Couldn't load this inspection",
        message: _error,
        actionLabel: 'Try again',
        onAction: _fetchInspection,
      );
    } else {
      body = RefreshIndicator(onRefresh: _fetchInspection, child: _buildReport(_inspection!));
    }

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(tooltip: 'Back', icon: const Icon(Icons.arrow_back), onPressed: _goBack),
        title: const Text('Inspection report'),
      ),
      body: body,
    );
  }

  Widget _buildReport(InspectionModel insp) {
    final passed = insp.isPassed;
    final location = insp.roomNumber != null
        ? '${insp.hostelName ?? 'Hostel'}, room ${insp.roomNumber}'
        : null;
    final problems = insp.checklist.where((c) => isProblemCondition(c.observedCondition)).length;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        // Summary
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                passed ? 'Passed' : 'Failed',
                style: TextStyle(
                  fontSize: 26,
                  fontWeight: FontWeight.w700,
                  color: passed ? AppColors.ok : AppColors.problem,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                passed
                    ? 'All ${insp.checklist.length} items in order.'
                    : '$problems of ${insp.checklist.length} items damaged or not working. Maintenance requests were created.',
                style: const TextStyle(fontSize: 15, color: AppColors.ink, height: 1.4),
              ),
              const SizedBox(height: 12),
              if (location != null) Text(location, style: const TextStyle(color: AppColors.muted)),
              Text(formatDate(insp.inspectedAt, withTime: true), style: const TextStyle(color: AppColors.muted)),
              Text('Inspected by ${insp.performedByUid}', style: const TextStyle(color: AppColors.muted)),
            ],
          ),
        ),

        const SectionHeader('Items'),
        if (insp.checklist.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: Text('No items recorded.', style: TextStyle(color: AppColors.muted)),
          )
        else
          for (final item in insp.checklist) ...[
            ListTile(
              title: Text(sentenceCase(item.assetName)),
              subtitle: item.note.isNotEmpty ? Text(item.note) : null,
              trailing: StatusText.condition(item.observedCondition),
            ),
            const Divider(indent: 16),
          ],

        SectionHeader('Photos', trailing: insp.photos.isEmpty
            ? null
            : Padding(
                padding: const EdgeInsets.only(right: 8),
                child: Text('${insp.photos.length}', style: const TextStyle(color: AppColors.muted)),
              )),
        if (insp.photos.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: Text('No photos attached.', style: TextStyle(color: AppColors.muted)),
          )
        else
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: GridView.count(
              crossAxisCount: 3,
              crossAxisSpacing: 6,
              mainAxisSpacing: 6,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              children: [for (final photo in insp.photos) _buildPhotoTile(photo)],
            ),
          ),

        const SectionHeader('Signatures'),
        _buildSignature('Student', insp.studentSignature),
        const SizedBox(height: 16),
        _buildSignature('Inspector', insp.securitySignature ?? insp.inspectionSignature),
      ],
    );
  }

  Widget _buildPhotoTile(PhotoMetadataModel photo) {
    final url = _signedUrls[photo.photoId];
    return ClipRRect(
      borderRadius: BorderRadius.circular(6),
      child: Material(
        color: AppColors.subtle,
        child: InkWell(
          onTap: url == null ? null : () => _openPhoto(photo),
          child: url == null
              ? const Center(child: SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)))
              : Image.network(
                  url,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const Center(
                    child: Icon(Icons.broken_image_outlined, color: AppColors.muted, semanticLabel: 'Photo unavailable'),
                  ),
                ),
        ),
      ),
    );
  }

  Widget _buildSignature(String who, String? data) {
    Widget content;
    if (data == null || data.trim().isEmpty) {
      content = const Text('Not signed', style: TextStyle(color: AppColors.muted));
    } else {
      try {
        final raw = data.contains(',') ? data.split(',').last : data;
        final bytes = base64Decode(raw.trim());
        content = Container(
          height: 100,
          width: double.infinity,
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            border: Border.all(color: AppColors.line),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Image.memory(
            bytes,
            fit: BoxFit.contain,
            errorBuilder: (_, __, ___) =>
                const Text("Signature can't be displayed.", style: TextStyle(color: AppColors.muted)),
          ),
        );
      } catch (_) {
        content = const Text("Signature can't be displayed.", style: TextStyle(color: AppColors.muted));
      }
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(who, style: const TextStyle(fontWeight: FontWeight.w500)),
          const SizedBox(height: 6),
          content,
        ],
      ),
    );
  }
}
