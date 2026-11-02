import 'package:dio/dio.dart';
import 'package:flutter/material.dart';

/// Single source of truth for colours. Keep this list short: one brand colour
/// for primary actions, three status colours, and neutrals.
class AppColors {
  static const primary = Color(0xFF173D32); // institutional green
  static const primarySoft = Color(0xFFE3ECE7);
  static const ink = Color(0xFF1B1F1D);
  static const muted = Color(0xFF5E6560);
  static const line = Color(0xFFE2E5E2);
  static const subtle = Color(0xFFF5F6F5);

  static const ok = Color(0xFF1E6B45);
  static const problem = Color(0xFFB3261E);
  static const problemSoft = Color(0xFFFBECEA);
  static const pending = Color(0xFF8A5A00);
  static const info = Color(0xFF2F5A8A);
}

ThemeData buildAppTheme() {
  final radius = BorderRadius.circular(8);
  const inputBorder = OutlineInputBorder(
    borderRadius: BorderRadius.all(Radius.circular(8)),
    borderSide: BorderSide(color: AppColors.line),
  );

  return ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.primary,
      primary: AppColors.primary,
      surface: Colors.white,
      error: AppColors.problem,
    ),
    scaffoldBackgroundColor: Colors.white,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: AppColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      centerTitle: false,
      titleTextStyle: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: AppColors.ink),
      shape: Border(bottom: BorderSide(color: AppColors.line)),
    ),
    dividerTheme: const DividerThemeData(color: AppColors.line, thickness: 1, space: 1),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 48),
        shape: RoundedRectangleBorder(borderRadius: radius),
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.ink,
        minimumSize: const Size(0, 48),
        side: const BorderSide(color: AppColors.line),
        shape: RoundedRectangleBorder(borderRadius: radius),
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.primary,
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      border: inputBorder,
      enabledBorder: inputBorder,
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(8)),
        borderSide: BorderSide(color: AppColors.primary, width: 1.5),
      ),
      contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      labelStyle: TextStyle(color: AppColors.muted),
      hintStyle: TextStyle(color: AppColors.muted),
    ),
    listTileTheme: const ListTileThemeData(
      contentPadding: EdgeInsets.symmetric(horizontal: 16),
      titleTextStyle: TextStyle(fontSize: 15, fontWeight: FontWeight.w500, color: AppColors.ink),
      subtitleTextStyle: TextStyle(fontSize: 13, color: AppColors.muted),
      iconColor: AppColors.muted,
    ),
    chipTheme: ChipThemeData(
      shape: RoundedRectangleBorder(borderRadius: radius),
      side: const BorderSide(color: AppColors.line),
      showCheckmark: false,
      backgroundColor: Colors.white,
      selectedColor: AppColors.primarySoft,
      labelStyle: const TextStyle(fontSize: 13, color: AppColors.ink),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      titleTextStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: AppColors.ink),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
    ),
    popupMenuTheme: const PopupMenuThemeData(color: Colors.white, surfaceTintColor: Colors.transparent),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: AppColors.primary),
  );
}

// ---------------------------------------------------------------------------
// Wording helpers: show people words, not API enums.
// ---------------------------------------------------------------------------

String conditionLabel(String condition) {
  switch (condition.toUpperCase()) {
    case 'GOOD':
      return 'Good';
    case 'WORKING':
      return 'Working';
    case 'NOT_WORKING':
      return 'Not working';
    case 'DAMAGED':
      return 'Damaged';
    default:
      return 'Not checked';
  }
}

Color conditionColor(String condition) {
  switch (condition.toUpperCase()) {
    case 'GOOD':
    case 'WORKING':
      return AppColors.ok;
    case 'NOT_WORKING':
    case 'DAMAGED':
      return AppColors.problem;
    default:
      return AppColors.muted;
  }
}

bool isProblemCondition(String condition) =>
    condition == 'NOT_WORKING' || condition == 'DAMAGED';

String requestStatusLabel(String status) {
  switch (status.toUpperCase()) {
    case 'PENDING':
      return 'Pending';
    case 'APPROVED':
      return 'Approved';
    case 'COMPLETED':
      return 'Completed';
    case 'REJECTED':
      return 'Rejected';
    default:
      return status;
  }
}

Color requestStatusColor(String status) {
  switch (status.toUpperCase()) {
    case 'PENDING':
      return AppColors.pending;
    case 'APPROVED':
      return AppColors.info;
    case 'COMPLETED':
      return AppColors.ok;
    default:
      return AppColors.muted;
  }
}

String roleLabel(String role) {
  switch (role) {
    case 'HOSTEL_ADMIN':
      return 'Hostel administrator';
    case 'WARDEN':
      return 'Warden';
    case 'SECURITY':
      return 'Security';
    default:
      return role;
  }
}

/// "ceiling fan" -> "Ceiling fan"
String sentenceCase(String text) {
  final t = text.trim();
  if (t.isEmpty) return t;
  return t[0].toUpperCase() + t.substring(1);
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/// 10 Nov 2026  /  10 Nov 2026, 14:05
String formatDate(DateTime? date, {bool withTime = false}) {
  if (date == null) return '';
  final d = date.toLocal();
  final base = '${d.day} ${_months[d.month - 1]} ${d.year}';
  if (!withTime) return base;
  final hh = d.hour.toString().padLeft(2, '0');
  final mm = d.minute.toString().padLeft(2, '0');
  return '$base, $hh:$mm';
}

/// Turn any thrown error into one readable sentence (no "DioException [bad response]:").
String friendlyError(Object error) {
  if (error is DioException) {
    switch (error.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
        return "Can't reach the server. Check your connection and try again.";
      default:
        final msg = error.error?.toString() ?? error.message ?? '';
        if (msg.isNotEmpty) return msg;
        return 'Something went wrong (${error.response?.statusCode ?? 'no response'}).';
    }
  }
  return error.toString().replaceFirst('Exception: ', '');
}

void showMessage(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

// ---------------------------------------------------------------------------
// Small shared widgets
// ---------------------------------------------------------------------------

/// A coloured dot followed by a word. Used instead of filled "pill" badges.
class StatusText extends StatelessWidget {
  final String label;
  final Color color;
  const StatusText(this.label, this.color, {super.key});

  factory StatusText.condition(String condition) =>
      StatusText(conditionLabel(condition), conditionColor(condition));

  factory StatusText.request(String status) =>
      StatusText(requestStatusLabel(status), requestStatusColor(status));

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(label, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: color)),
      ],
    );
  }
}

class SectionHeader extends StatelessWidget {
  final String title;
  final Widget? trailing;
  const SectionHeader(this.title, {super.key, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 24, 8, 8),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: AppColors.ink),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// Centered message for empty and error states, with an optional action.
class MessageView extends StatelessWidget {
  final String title;
  final String? message;
  final String? actionLabel;
  final VoidCallback? onAction;

  const MessageView({super.key, required this.title, this.message, this.actionLabel, this.onAction});

  @override
  Widget build(BuildContext context) {
    // Wrapped in a scrollable so it works inside RefreshIndicator.
    return LayoutBuilder(
      builder: (context, constraints) => SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: constraints.maxHeight),
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: AppColors.ink),
                  ),
                  if (message != null) ...[
                    const SizedBox(height: 6),
                    Text(
                      message!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 14, color: AppColors.muted, height: 1.4),
                    ),
                  ],
                  if (actionLabel != null && onAction != null) ...[
                    const SizedBox(height: 16),
                    OutlinedButton(onPressed: onAction, child: Text(actionLabel!)),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Primary action pinned to the bottom of a screen.
class BottomAction extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  const BottomAction({super.key, required this.label, this.onPressed, this.busy = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: AppColors.line)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          child: FilledButton(
            onPressed: busy ? null : onPressed,
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
            child: busy
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : Text(label),
          ),
        ),
      ),
    );
  }
}
