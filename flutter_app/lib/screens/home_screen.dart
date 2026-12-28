import 'package:desktop_webview_window/desktop_webview_window.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../models/ai_service.dart';
import '../services/catalog_service.dart';
import '../services/storage_service.dart';
import 'in_app_webview_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  HubState _state = const HubState(isThai: true, services: []);
  bool _loading = true;
  bool _syncing = false;
  String _query = '';
  ServiceCategory? _selectedCategory;
  bool _onlyFree = false;
  bool _onlyNoLogin = false;
  bool _onlyPrivacy = false;

  final List<AIService> _openTabs = [];
  String? _activeTabId;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    final loaded = await StorageService.load();
    if (!mounted) return;
    setState(() {
      _state = loaded;
      _loading = false;
    });

    final isStarter = loaded.lastSyncedAt == null || loaded.services.length < 20;
    await _syncCatalog(silent: !isStarter);
  }

  Future<void> _syncCatalog({bool silent = false}) async {
    if (_syncing) return;
    setState(() => _syncing = true);
    try {
      final result = await CatalogService.fetchFullCatalog();
      final merged = CatalogService.mergeIntoExisting(_state.services, result.services);
      final next = _state.copyWith(
        services: merged.services,
        catalogVersion: result.version,
        lastSyncedAt: result.fetchedAt,
      );
      await StorageService.save(next);
      if (!mounted) return;
      setState(() => _state = next);
      if (!silent) {
        _showMessage(
          next.isThai
              ? 'อัปเดตแล้ว · ทั้งหมด ${merged.services.length} บริการ${merged.addedCount > 0 ? ' (เพิ่มใหม่ ${merged.addedCount})' : ''}'
              : 'Synced ${merged.services.length} AI services${merged.addedCount > 0 ? ' (+${merged.addedCount} new)' : ''}',
        );
      }
    } catch (_) {
      if (!silent && mounted) {
        _showMessage(
          _state.isThai
              ? 'ไม่สามารถดึงรายการล่าสุดได้ ใช้ข้อมูลที่บันทึกไว้'
              : 'Could not sync catalog — using cached list',
        );
      }
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message, style: const TextStyle(fontSize: 13)),
        backgroundColor: const Color(0xFF161E2E),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  Future<void> _toggleLanguage() async {
    final next = _state.copyWith(isThai: !_state.isThai);
    setState(() => _state = next);
    await StorageService.save(next);
  }

  Future<void> _toggleFavorite(String id) async {
    final updated = _state.services
        .map((s) => s.id == id ? s.copyWith(isFavorite: !s.isFavorite) : s)
        .toList();
    final next = _state.copyWith(services: updated);
    setState(() => _state = next);
    await StorageService.save(next);
  }

  bool get _isDesktopWebViewPlatform =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.linux ||
          defaultTargetPlatform == TargetPlatform.windows);

  final Map<String, Webview> _desktopWindows = {};

  Future<void> _openInApp(AIService service) async {
    // Linux / Windows: open in a native WebKitGTK / WebView2 app window
    if (_isDesktopWebViewPlatform) {
      if (_desktopWindows.containsKey(service.id)) {
        _showMessage(
          _state.isThai
              ? '${service.name} เปิดอยู่แล้วในหน้าต่างแยก'
              : '${service.name} is already open in a window',
        );
        return;
      }
      try {
        final webview = await WebviewWindow.create(
          configuration: CreateConfiguration(
            windowWidth: 1280,
            windowHeight: 820,
            title: '${service.name} — AI Hub',
            brightness: Brightness.dark,
          ),
        );
        _desktopWindows[service.id] = webview;
        webview.onClose.whenComplete(() {
          if (mounted) {
            setState(() => _desktopWindows.remove(service.id));
          } else {
            _desktopWindows.remove(service.id);
          }
        });
        webview.launch(service.url);
        setState(() {});
      } catch (_) {
        _showMessage(
          _state.isThai
              ? 'เปิดหน้าต่างในแอปไม่สำเร็จ กำลังเปิดในเบราว์เซอร์แทน'
              : 'Could not open native window — opening in browser',
        );
        await launchUrl(
          Uri.parse(service.url),
          mode: LaunchMode.externalApplication,
        );
      }
      return;
    }

    // Web or platforms without a registered webview_flutter backend
    if (kIsWeb || WebViewPlatform.instance == null) {
      await launchUrl(
        Uri.parse(service.url),
        mode: LaunchMode.externalApplication,
      );
      return;
    }

    // Android / iOS / macOS: open inside multi-tab embedded WebView
    setState(() {
      if (!_openTabs.any((t) => t.id == service.id)) {
        _openTabs.add(service);
      }
      _activeTabId = service.id;
    });
  }

  void _closeTab(String id) {
    setState(() {
      final idx = _openTabs.indexWhere((t) => t.id == id);
      _openTabs.removeWhere((t) => t.id == id);
      if (_activeTabId == id) {
        if (_openTabs.isEmpty) {
          _activeTabId = null;
        } else {
          _activeTabId = _openTabs[(idx - 1).clamp(0, _openTabs.length - 1)].id;
        }
      }
    });
  }

  Future<void> _showAddLinkDialog() async {
    final th = _state.isThai;
    final nameCtrl = TextEditingController();
    final urlCtrl = TextEditingController(text: 'https://');

    final added = await showDialog<AIService>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF111827),
        title: Text(
          th ? 'เพิ่มลิงก์ AI เอง' : 'Add Custom AI',
          style: const TextStyle(fontSize: 16, color: Color(0xFFF1F5F9)),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: InputDecoration(
                labelText: th ? 'ชื่อบริการ' : 'Name',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: urlCtrl,
              keyboardType: TextInputType.url,
              decoration: const InputDecoration(labelText: 'URL (https://...)'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(th ? 'ยกเลิก' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () {
              final name = nameCtrl.text.trim();
              final url = urlCtrl.text.trim();
              final uri = Uri.tryParse(url);
              if (name.isEmpty ||
                  uri == null ||
                  (uri.scheme != 'https' && uri.scheme != 'http')) {
                return;
              }
              Navigator.pop(
                context,
                AIService(
                  id: 'custom-${DateTime.now().millisecondsSinceEpoch}',
                  name: name,
                  url: uri.toString(),
                  category: ServiceCategory.custom,
                  isCustom: true,
                  isFavorite: true,
                  accentColorValue: 0xFF38BDF8,
                ),
              );
            },
            child: Text(th ? 'เพิ่ม' : 'Add'),
          ),
        ],
      ),
    );

    if (added == null) return;
    final next = _state.copyWith(services: [added, ..._state.services]);
    setState(() => _state = next);
    await StorageService.save(next);
    _showMessage(th ? 'เพิ่มบริการแล้ว' : 'Service added');
  }

  List<AIService> get _filteredServices {
    final q = _query.trim().toLowerCase();
    return _state.services.where((s) {
      if (_selectedCategory != null && s.category != _selectedCategory) return false;
      if (_onlyFree && s.pricing?.toLowerCase() != 'free') return false;
      if (_onlyNoLogin && s.loginRequired != false) return false;
      if (_onlyPrivacy && s.privacy?.toLowerCase() != 'friendly') return false;
      if (q.isEmpty) return true;
      return s.name.toLowerCase().contains(q) ||
          s.url.toLowerCase().contains(q) ||
          s.descriptionEn.toLowerCase().contains(q) ||
          s.descriptionTh.toLowerCase().contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final th = _state.isThai;
    final favoriteIds = _state.services.where((s) => s.isFavorite).map((s) => s.id).toSet();

    // Keep native WebView stack mounted when tabs exist so sessions stay alive
    return Stack(
      children: [
        _buildHomeScaffold(th),
        if (_openTabs.isNotEmpty &&
            _activeTabId != null &&
            !kIsWeb &&
            WebViewPlatform.instance != null)
          Positioned.fill(
            child: InAppWebViewScreen(
              tabs: _openTabs,
              activeTabId: _activeTabId!,
              isThai: th,
              favoriteIds: favoriteIds,
              onSelectTab: (id) => setState(() => _activeTabId = id),
              onCloseTab: _closeTab,
              onToggleFavorite: _toggleFavorite,
              onBackToHub: () => setState(() => _activeTabId = null),
            ),
          ),
      ],
    );
  }

  Widget _buildHomeScaffold(bool th) {
    final filtered = _filteredServices;
    final favorites = filtered.where((s) => s.isFavorite).toList();
    final others = filtered.where((s) => !s.isFavorite).toList();

    final counts = <ServiceCategory, int>{};
    for (final s in _state.services) {
      counts[s.category] = (counts[s.category] ?? 0) + 1;
    }

    return Scaffold(
      backgroundColor: const Color(0xFF0B0F17),
      appBar: AppBar(
        backgroundColor: const Color(0xFF111827),
        surfaceTintColor: Colors.transparent,
        titleSpacing: 16,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'AI Hub',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
            Text(
              '${_state.services.length} ${th ? 'บริการ' : 'services'}'
              '${_state.catalogVersion != null ? ' · v${_state.catalogVersion}' : ''}',
              style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8)),
            ),
          ],
        ),
        actions: [
          if (_openTabs.isNotEmpty && _activeTabId == null)
            TextButton.icon(
              onPressed: () => setState(() => _activeTabId = _openTabs.last.id),
              icon: const Icon(Icons.tab_rounded, size: 16, color: Color(0xFF38BDF8)),
              label: Text(
                '${_openTabs.length}',
                style: const TextStyle(color: Color(0xFF38BDF8)),
              ),
            ),
          IconButton(
            onPressed: _syncing ? null : () => _syncCatalog(silent: false),
            tooltip: th ? 'อัปเดตรายการ AI ทั้งหมด' : 'Sync all AI services',
            icon: _syncing
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.refresh_rounded, size: 20),
          ),
          IconButton(
            onPressed: _showAddLinkDialog,
            tooltip: th ? 'เพิ่มลิงก์ AI' : 'Add AI link',
            icon: const Icon(Icons.add_rounded, size: 22),
          ),
          TextButton(
            onPressed: _toggleLanguage,
            child: Text(
              th ? 'EN' : 'ไทย',
              style: const TextStyle(fontSize: 12.5, color: Color(0xFFE2E8F0)),
            ),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: TextField(
                    onChanged: (v) => setState(() => _query = v),
                    decoration: InputDecoration(
                      prefixIcon: const Icon(Icons.search_rounded, size: 20),
                      hintText: th
                          ? 'ค้นหาจากทั้งหมด ${_state.services.length} บริการ...'
                          : 'Search ${_state.services.length} AI services...',
                      isDense: true,
                    ),
                  ),
                ),
                // Quick attribute toggles
                SizedBox(
                  height: 36,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    children: [
                      _filterChip(
                        label: th ? 'ฟรีเท่านั้น' : 'Free only',
                        active: _onlyFree,
                        onTap: () => setState(() => _onlyFree = !_onlyFree),
                      ),
                      const SizedBox(width: 8),
                      _filterChip(
                        label: th ? 'ไม่ต้องล็อกอิน' : 'No login',
                        active: _onlyNoLogin,
                        onTap: () => setState(() => _onlyNoLogin = !_onlyNoLogin),
                      ),
                      const SizedBox(width: 8),
                      _filterChip(
                        label: th ? 'เน้นส่วนตัว' : 'Privacy',
                        active: _onlyPrivacy,
                        onTap: () => setState(() => _onlyPrivacy = !_onlyPrivacy),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                // Category chips
                SizedBox(
                  height: 38,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    children: [
                      _categoryChip(
                        label: '${th ? 'ทั้งหมด' : 'All'} (${_state.services.length})',
                        selected: _selectedCategory == null,
                        onTap: () => setState(() => _selectedCategory = null),
                      ),
                      for (final cat in ServiceCategory.values)
                        if ((counts[cat] ?? 0) > 0) ...[
                          const SizedBox(width: 8),
                          _categoryChip(
                            label: '${cat.label(th)} (${counts[cat]})',
                            selected: _selectedCategory == cat,
                            onTap: () => setState(() => _selectedCategory = cat),
                          ),
                        ],
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                Expanded(
                  child: filtered.isEmpty
                      ? Center(
                          child: Text(
                            th ? 'ไม่พบบริการที่ตรงกับตัวกรอง' : 'No matching AI services',
                            style: const TextStyle(color: Color(0xFF94A3B8)),
                          ),
                        )
                      : CustomScrollView(
                          slivers: [
                            if (favorites.isNotEmpty) ...[
                              _sectionHeader(
                                th ? 'รายการโปรด' : 'Favorites',
                                favorites.length,
                              ),
                              _serviceGrid(favorites, th),
                            ],
                            if (others.isNotEmpty) ...[
                              _sectionHeader(
                                th ? 'บริการทั้งหมด' : 'All Services',
                                others.length,
                              ),
                              _serviceGrid(others, th),
                            ],
                            const SliverPadding(padding: EdgeInsets.only(bottom: 24)),
                          ],
                        ),
                ),
              ],
            ),
    );
  }

  Widget _filterChip({
    required String label,
    required bool active,
    required VoidCallback onTap,
  }) {
    return ChoiceChip(
      label: Text(label, style: const TextStyle(fontSize: 12)),
      selected: active,
      onSelected: (_) => onTap(),
      visualDensity: VisualDensity.compact,
      backgroundColor: const Color(0xFF111827),
      selectedColor: const Color(0x3338BDF8),
      side: BorderSide(
        color: active ? const Color(0xFF38BDF8) : const Color(0xFF1F2937),
      ),
    );
  }

  Widget _categoryChip({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return ChoiceChip(
      label: Text(label, style: const TextStyle(fontSize: 12)),
      selected: selected,
      onSelected: (_) => onTap(),
      visualDensity: VisualDensity.compact,
      backgroundColor: const Color(0xFF111827),
      selectedColor: const Color(0xFF1E293B),
      side: BorderSide(
        color: selected ? const Color(0xFF475569) : const Color(0xFF1F2937),
      ),
    );
  }

  SliverToBoxAdapter _sectionHeader(String title, int count) {
    return SliverToBoxAdapter(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              title,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w500,
                color: Color(0xFF94A3B8),
              ),
            ),
            Text(
              '$count',
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF64748B),
                fontFamily: 'monospace',
              ),
            ),
          ],
        ),
      ),
    );
  }

  SliverPadding _serviceGrid(List<AIService> items, bool th) {
    return SliverPadding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      sliver: SliverGrid(
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
          maxCrossAxisExtent: 340,
          mainAxisExtent: 146,
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
        ),
        delegate: SliverChildBuilderDelegate(
          (context, index) => _buildServiceCard(items[index], th),
          childCount: items.length,
        ),
      ),
    );
  }

  Widget _buildServiceCard(AIService service, bool th) {
    final parts = <String>[];
    if (service.pricing != null && service.pricing!.isNotEmpty) {
      parts.add(
        service.pricing == 'free'
            ? (th ? 'ฟรี' : 'Free')
            : service.pricing == 'freemium'
                ? (th ? 'ฟรีมีจำกัด' : 'Freemium')
                : service.pricing!,
      );
    }
    if (service.loginRequired == false) {
      parts.add(th ? 'ไม่ต้องล็อกอิน' : 'No login');
    }
    if (service.privacy == 'friendly') {
      parts.add(th ? 'เน้นส่วนตัว' : 'Privacy');
    }
    final metaLine = parts.join(' · ');

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF111827),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF1F2937)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: const Color(0xFF0B0F17),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: const Color(0xFF1F2937)),
                ),
                child: Icon(service.category.icon, size: 18, color: service.accentColor),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      service.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFFF1F5F9),
                      ),
                    ),
                    Text(
                      service.host,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11,
                        color: Color(0xFF64748B),
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => _toggleFavorite(service.id),
                visualDensity: VisualDensity.compact,
                icon: Icon(
                  service.isFavorite ? Icons.star_rounded : Icons.star_border_rounded,
                  size: 19,
                  color: service.isFavorite
                      ? const Color(0xFFFBBF24)
                      : const Color(0xFF475569),
                ),
              ),
            ],
          ),
          if (metaLine.isNotEmpty)
            Text(
              metaLine,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8)),
            ),
          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 34,
                  child: FilledButton.icon(
                    onPressed: () => _openInApp(service),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF0EA5E9),
                      foregroundColor: const Color(0xFF020617),
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                    icon: const Icon(Icons.web_asset_rounded, size: 15),
                    label: Text(
                      th ? 'เปิดในแอป' : 'Open',
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              SizedBox(
                width: 34,
                height: 34,
                child: IconButton(
                  onPressed: () => launchUrl(
                    Uri.parse(service.url),
                    mode: LaunchMode.externalApplication,
                  ),
                  tooltip: th ? 'เปิดในเบราว์เซอร์' : 'Open in browser',
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xFF0B0F17),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                      side: const BorderSide(color: Color(0xFF1F2937)),
                    ),
                  ),
                  icon: const Icon(
                    Icons.open_in_new_rounded,
                    size: 15,
                    color: Color(0xFF94A3B8),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
