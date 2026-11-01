import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:home_app/main.dart';

void main() {
  testWidgets('HomeApp smoke test loads MaterialApp', (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: HomeApp()));
    await tester.pumpAndSettle();
    expect(find.byType(HomeApp), findsOneWidget);
  });
}
