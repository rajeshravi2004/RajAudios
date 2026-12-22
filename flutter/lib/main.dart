import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_state.dart';
import 'services/background_audio.dart';
import 'player_state.dart';
import 'services/music_api.dart';
import 'ui/browse.dart';
import 'ui/library.dart';
import 'ui/player.dart';
import 'ui/settings.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  const url = String.fromEnvironment('SUPABASE_URL');
  const key = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
  SupabaseClient? client;
  String? startupMessage;
  if (url.isNotEmpty && key.isNotEmpty) {
    try {
      await Supabase.initialize(url: url, publishableKey: key);
      client = Supabase.instance.client;
    } catch (_) {
      startupMessage =
          'Cloud sign-in could not initialize. You can listen as a guest.';
    }
  }
  final app = AppState(
    await SharedPreferences.getInstance(),
    MusicApi(),
    supabase: client,
  );
  app.message = startupMessage;
  final player = PlayerStateModel(app);
  await initializeBackgroundAudio(player);
  runApp(RajifyApp(app: app, player: player));
}

class RajifyApp extends StatefulWidget {
  const RajifyApp({super.key, required this.app, this.player});
  final PlayerStateModel? player;
  final AppState app;
  @override
  State<RajifyApp> createState() => _RajifyAppState();
}

class _RajifyAppState extends State<RajifyApp> {
  late final PlayerStateModel _player;
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  @override
  void initState() {
    super.initState();
    _player = widget.player ?? PlayerStateModel(widget.app);
    widget.app.addListener(_message);
    WidgetsBinding.instance.addPostFrameCallback((_) => _message());
  }

  void _message() {
    final text = widget.app.message;
    if (text == null) return;
    widget.app.dismissMessage();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _messenger.currentState?.showSnackBar(SnackBar(content: Text(text)));
      }
    });
  }

  @override
  void dispose() {
    widget.app.removeListener(_message);
    _player.dispose();
    super.dispose();
  }

  // Neon Grid: near-black canvas, one acid-lime accent, hard square edges.
  static const _lime = Color(0xffc8ff2e);
  static const _ink = Color(0xff0a0a0a);

  ThemeData _theme(Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final bg = dark ? _ink : const Color(0xfff4f4f0);
    final panel = dark ? const Color(0xff121212) : const Color(0xffffffff);
    final line = dark ? const Color(0xff262626) : const Color(0xffd6d6cf);
    final text = dark ? const Color(0xfff4f4f0) : _ink;
    // Lime on dark; on light backgrounds lime text is unreadable, so use ink.
    final primary = dark ? _lime : _ink;
    final onPrimary = dark ? _ink : _lime;

    final scheme = ColorScheme(
      brightness: brightness,
      primary: primary,
      onPrimary: onPrimary,
      secondary: const Color(0xffff4d8d),
      onSecondary: _ink,
      tertiary: const Color(0xff7c5cff),
      onTertiary: _ink,
      error: const Color(0xffff5a5f),
      onError: _ink,
      surface: bg,
      onSurface: text,
      onSurfaceVariant: dark ? const Color(0xff9a9a92) : const Color(0xff55554f),
      outline: line,
      outlineVariant: line,
      surfaceContainerLowest: bg,
      surfaceContainerLow: panel,
      surfaceContainer: panel,
      surfaceContainerHigh: dark ? const Color(0xff161616) : const Color(0xffffffff),
      surfaceContainerHighest: dark ? const Color(0xff1c1c1c) : const Color(0xffeaeae4),
      inverseSurface: text,
      onInverseSurface: bg,
      inversePrimary: _lime,
      shadow: Colors.black,
      scrim: Colors.black,
      surfaceTint: Colors.transparent,
    );
    const square = RoundedRectangleBorder(borderRadius: BorderRadius.zero);
    final mono = TextStyle(
      fontFamily: 'monospace',
      fontWeight: FontWeight.w600,
      letterSpacing: 1.0,
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      brightness: brightness,
      scaffoldBackgroundColor: bg,
      dividerColor: line,
      splashFactory: NoSplash.splashFactory,
      textTheme: Typography.material2021(platform: TargetPlatform.android)
          .black
          .apply(bodyColor: text, displayColor: text)
          .copyWith(
            headlineLarge: TextStyle(fontWeight: FontWeight.w800, letterSpacing: -1.5, color: text),
            headlineMedium: TextStyle(fontWeight: FontWeight.w800, letterSpacing: -1.2, color: text),
            headlineSmall: TextStyle(fontWeight: FontWeight.w800, letterSpacing: -0.8, color: text),
            titleLarge: TextStyle(fontWeight: FontWeight.w800, letterSpacing: -0.6, color: text),
            titleMedium: TextStyle(fontWeight: FontWeight.w700, letterSpacing: -0.2, color: text),
            labelSmall: mono.copyWith(fontSize: 10, color: scheme.onSurfaceVariant),
          ),
      appBarTheme: AppBarTheme(
        centerTitle: false,
        elevation: 0,
        scrolledUnderElevation: 0,
        backgroundColor: bg,
        surfaceTintColor: Colors.transparent,
        shape: Border(bottom: BorderSide(color: line)),
        titleTextStyle: TextStyle(
          color: text,
          fontSize: 22,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.8,
        ),
      ),
      dialogTheme: DialogThemeData(
        elevation: 0,
        backgroundColor: panel,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.zero,
          side: BorderSide(color: line),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        elevation: 0,
        modalElevation: 0,
        showDragHandle: true,
        backgroundColor: panel,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.zero,
          side: BorderSide(color: line),
        ),
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        margin: EdgeInsets.zero,
        color: panel,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.zero,
          side: BorderSide(color: line),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(0, 46),
          padding: const EdgeInsets.symmetric(horizontal: 18),
          shape: square,
          backgroundColor: _lime,
          foregroundColor: _ink,
          textStyle: mono.copyWith(fontSize: 12),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(0, 46),
          padding: const EdgeInsets.symmetric(horizontal: 18),
          shape: square,
          foregroundColor: text,
          side: BorderSide(color: line),
          textStyle: mono.copyWith(fontSize: 12),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          shape: square,
          foregroundColor: dark ? _lime : _ink,
          textStyle: mono.copyWith(fontSize: 12),
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(shape: square),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.zero,
          side: BorderSide(color: line),
        ),
        side: BorderSide(color: line),
        backgroundColor: Colors.transparent,
        selectedColor: _lime,
        checkmarkColor: _ink,
        labelStyle: mono.copyWith(fontSize: 11, color: text),
        secondaryLabelStyle: mono.copyWith(fontSize: 11, color: _ink),
      ),
      switchTheme: SwitchThemeData(
        trackOutlineColor: WidgetStatePropertyAll(line),
        thumbColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? _ink : scheme.onSurfaceVariant,
        ),
        trackColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? _lime : Colors.transparent,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 68,
        elevation: 0,
        backgroundColor: bg,
        surfaceTintColor: Colors.transparent,
        indicatorColor: _lime,
        indicatorShape: square,
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(
            color: s.contains(WidgetState.selected) ? _ink : scheme.onSurfaceVariant,
          ),
        ),
        labelTextStyle: WidgetStatePropertyAll(
          mono.copyWith(fontSize: 9.5, color: scheme.onSurfaceVariant),
        ),
      ),
      sliderTheme: SliderThemeData(
        trackHeight: 4,
        trackShape: const RectangularSliderTrackShape(),
        thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 0, disabledThumbRadius: 0),
        overlayShape: SliderComponentShape.noOverlay,
        activeTrackColor: _lime,
        inactiveTrackColor: const Color(0xff33332f),
        thumbColor: _lime,
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: _lime),
      listTileTheme: const ListTileThemeData(
        contentPadding: EdgeInsets.symmetric(horizontal: 20, vertical: 4),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: panel,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.zero,
          borderSide: BorderSide(color: line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.zero,
          borderSide: BorderSide(color: line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.zero,
          borderSide: BorderSide(color: primary, width: 1.5),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.zero,
          side: BorderSide(color: line),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.app,
    builder: (context, _) => MaterialApp(
      title: 'Rajify',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: _messenger,
      theme: _theme(Brightness.light),
      darkTheme: _theme(Brightness.dark),
      themeMode: switch (widget.app.settings['theme']) {
        'light' => ThemeMode.light,
        'system' => ThemeMode.system,
        _ => ThemeMode.dark,
      },
      home: widget.app.needsWelcome
          ? WelcomePage(app: widget.app)
          : AppShell(app: widget.app, player: _player),
    ),
  );
}

class WelcomePage extends StatelessWidget {
  const WelcomePage({super.key, required this.app});
  final AppState app;
  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(32),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.zero,
                  child: Image.asset(
                    'assets/logo.jpg',
                    width: 100,
                    height: 100,
                    fit: BoxFit.cover,
                  ),
                ),
                const SizedBox(height: 28),
                Text(
                  'Rajify',
                  style: Theme.of(context).textTheme.displayMedium
                      ?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                Text(
                  'Your world. Your sound.',
                  style: Theme.of(context).textTheme.headlineSmall,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                const Text(
                  'Discover music in your language. Build playlists, save the songs you love, and keep the good ones on repeat.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 40),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: app.supabase == null ? null : app.signIn,
                    icon: const Icon(Icons.login),
                    label: const Padding(
                      padding: EdgeInsets.all(12),
                      child: Text('Continue with Google'),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    onPressed: app.continueAsGuest,
                    child: const Padding(
                      padding: EdgeInsets.all(12),
                      child: Text('Explore as a guest'),
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                Text(
                  app.supabase == null
                      ? 'Guest mode is ready. Google sign-in is not configured in this build.'
                      : 'Sign in to sync your preferences across Rajify apps.',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.app, required this.player});
  final AppState app;
  final PlayerStateModel player;
  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  final _navigator = GlobalKey<NavigatorState>();
  final _dockKey = GlobalKey();
  final _tabState = ValueNotifier<int>(0);
  final Set<int> _visited = {0};
  void _open(Widget page) {
    widget.player.minimize();
    _navigator.currentState!.push(
      MaterialPageRoute<void>(builder: (_) => page),
    );
  }

  void _select(int tab) {
    widget.player.minimize();
    _navigator.currentState?.popUntil((route) => route.isFirst);
    _visited.add(tab);
    _tabState.value = tab;
    setState(() {});
  }

  @override
  void dispose() {
    _tabState.dispose();
    super.dispose();
  }

  Widget _pages() => ListenableBuilder(
    listenable: Listenable.merge([widget.app, _tabState]),
    builder: (context, _) => Material(
      child: IndexedStack(
        index: _tabState.value,
        children: [
          HomePage(app: widget.app, player: widget.player),
          _visited.contains(1)
              ? SearchPage(
                  key: const ValueKey('search'),
                  app: widget.app,
                  player: widget.player,
                )
              : const SizedBox.shrink(),
          _visited.contains(2)
              ? SearchPage(
                  key: const ValueKey('trending'),
                  app: widget.app,
                  player: widget.player,
                  trending: true,
                )
              : const SizedBox.shrink(),
          _visited.contains(3)
              ? LibraryPage(app: widget.app, player: widget.player)
              : const SizedBox.shrink(),
        ],
      ),
    ),
  );
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.player,
    builder: (context, _) => PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) async {
        if (didPop) return;
        if (widget.player.expanded) {
          widget.player.minimize();
          return;
        }
        if (await _navigator.currentState!.maybePop()) return;
        if (_tabState.value != 0) {
          _select(0);
          return;
        }
        await const MethodChannel('com.rajaudios.rajify/device')
            .invokeMethod<void>('moveToBackground');
      },
      child: Scaffold(
        appBar: widget.player.expanded
            ? null
            : AppBar(
                title: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.zero,
                      child: Image.asset(
                        'assets/logo.jpg',
                        width: 30,
                        height: 30,
                        fit: BoxFit.cover,
                      ),
                    ),
                    const SizedBox(width: 10),
                    const Text(
                      'Rajify',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ],
                ),
                actions: [
                  IconButton(
                    tooltip: 'Settings',
                    onPressed: () => _open(
                      SettingsPage(app: widget.app, player: widget.player),
                    ),
                    icon: const Icon(Icons.settings_outlined),
                  ),
                ],
              ),
        body: SafeArea(
          top: widget.player.expanded,
          bottom: widget.player.expanded,
          child: ListenableBuilder(
            listenable: widget.player,
            builder: (context, _) => LayoutBuilder(
              builder: (context, constraints) {
                final showPlayer = widget.player.current != null;
                final expanded = showPlayer && widget.player.expanded;
                return Stack(
                  children: [
                    Positioned.fill(
                      bottom: showPlayer ? 86 : 0,
                      child: ExcludeFocus(
                        excluding: expanded,
                        child: Offstage(
                          offstage: expanded,
                          child: Navigator(
                            key: _navigator,
                            onGenerateRoute: (_) => MaterialPageRoute<void>(
                              builder: (_) => _pages(),
                            ),
                          ),
                        ),
                      ),
                    ),
                    if (showPlayer)
                      Positioned(
                        left: expanded ? 0 : 10,
                        right: expanded ? 0 : 10,
                        bottom: expanded ? 0 : 6,
                        height: expanded ? constraints.maxHeight : 76,
                        child: PlayerDock(
                          key: _dockKey,
                          app: widget.app,
                          player: widget.player,
                          openQueue: () {
                            widget.player.minimize();
                            _open(
                              QueuePage(app: widget.app, player: widget.player),
                            );
                          },
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
        ),
        bottomNavigationBar: widget.player.expanded
            ? null
            : NavigationBar(
                selectedIndex: _tabState.value,
                onDestinationSelected: _select,
                destinations: const [
                  NavigationDestination(
                    icon: Icon(Icons.home_outlined),
                    selectedIcon: Icon(Icons.home),
                    label: 'Home',
                  ),
                  NavigationDestination(
                    icon: Icon(Icons.search),
                    label: 'Search',
                  ),
                  NavigationDestination(
                    icon: Icon(Icons.trending_up),
                    label: 'Trending',
                  ),
                  NavigationDestination(
                    icon: Icon(Icons.library_music_outlined),
                    selectedIcon: Icon(Icons.library_music),
                    label: 'Library',
                  ),
                ],
              ),
      ),
    ),
  );
}
