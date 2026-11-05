import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/models/inspection_model.dart';
import '../../features/auth/presentation/auth_controller.dart';
import '../../features/auth/presentation/login_screen.dart';
import '../../features/hostel/presentation/hostel_list_screen.dart';
import '../../features/hostel/presentation/room_detail_screen.dart';
import '../../features/hostel/presentation/room_list_screen.dart';
import '../../features/inspection/presentation/inspection_detail_screen.dart';
import '../../features/inspection/presentation/inspection_form_screen.dart';
import '../../features/maintenance/presentation/maintenance_list_screen.dart';
import '../../features/reports/presentation/reports_screen.dart';

/// App router with an authentication guard. Previously any route (e.g.
/// /reports or /hostels/<id>/rooms) could be opened without logging in.
final routerProvider = Provider<GoRouter>((ref) {
  final authListenable = ValueNotifier<AuthState>(ref.read(authControllerProvider));
  ref.listen<AuthState>(authControllerProvider, (_, next) => authListenable.value = next);
  ref.onDispose(authListenable.dispose);

  final router = GoRouter(
  initialLocation: '/login',
  refreshListenable: authListenable,
  redirect: (context, state) {
    final auth = authListenable.value;
    final atLogin = state.matchedLocation == '/login';
    if (!auth.isAuthenticated) return atLogin ? null : '/login';
    // Reports are HOSTEL_ADMIN-only on the backend; don't show a screen of 403s.
    if (state.matchedLocation.startsWith('/reports') && auth.user?.isHostelAdmin != true) {
      return '/hostels';
    }
    return null;
  },
  routes: [
    GoRoute(
      path: '/login',
      builder: (_, __) => const LoginScreen(),
    ),
    GoRoute(
      path: '/hostels',
      builder: (_, __) => const HostelListScreen(),
      routes: [
        GoRoute(
          path: ':hostelId/rooms',
          builder: (_, state) => RoomListScreen(
            hostelId: state.pathParameters['hostelId']!,
          ),
          routes: [
            GoRoute(
              path: ':roomId',
              builder: (_, state) => RoomDetailScreen(
                hostelId: state.pathParameters['hostelId']!,
                roomId: state.pathParameters['roomId']!,
              ),
            ),
          ],
        ),
      ],
    ),
    GoRoute(
      path: '/inspections/new/:hostelId/:roomId',
      builder: (_, state) => InspectionFormScreen(
        hostelId: state.pathParameters['hostelId']!,
        roomId: state.pathParameters['roomId']!,
      ),
    ),
    GoRoute(
      path: '/inspections/:inspectionId',
      builder: (_, state) => InspectionDetailScreen(
        inspectionId: state.pathParameters['inspectionId']!,
        inspection: state.extra as InspectionModel?,
      ),
    ),
    GoRoute(
      path: '/maintenance',
      builder: (_, __) => const MaintenanceListScreen(),
    ),
    GoRoute(
      path: '/reports',
      builder: (_, __) => const ReportsScreen(),
    ),
  ],
);
  ref.onDispose(router.dispose);
  return router;
});
