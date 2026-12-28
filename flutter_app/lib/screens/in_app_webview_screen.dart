import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';
import '../models/ai_service.dart';

class InAppWebViewScreen extends StatefulWidget {
  final List<AIService> tabs;
  final String activeTabId;
  final bool isThai;
  final Set<String> favoriteIds;
  final ValueChanged<String> onSelectTab;
  final ValueChanged<String> onCloseTab;
  final ValueChanged<String> onToggleFavorite;
  final VoidCallback onBackToHub;

  const InAppWebViewScreen({
    super.key,
    required this.tabs,
    required this.activeTabId,
    required this.isThai,
    required this.favoriteIds,
    required this.onSelectTab,
    required this.onCloseTab,
    required this.onToggleFavorite,
    required this.onBackToHub,
  });

  @override
  State<InAppWebViewScreen> createState() => _InAppWebViewScreenState();
}

class _InAppWebViewScreenState extends State<InAppWebViewScreen> {
  final Map<String, WebViewController> _controllers = {};
  final Map<String, int> _progress = {};

  static final RegExp _downloadExt = RegExp(
    r'\.(pdf|zip|rar|7z|tar|gz|csv|xlsx?|docx?|pptx?|mp3|wav|m4a|mp4|webm|mov|apk|dmg|exe)(\?.*)?$',
    caseSensitive: false,
  );

  @override
  void initState() {
    super.initState();
    _syncControllers();
  }

  @override
  void didUpdateWidget(covariant InAppWebViewScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    _syncControllers();
  }

  void _syncControllers() {
    final openIds = widget.tabs.map((t) => t.id).toSet();
    _controllers.removeWhere((id, _) => !openIds.contains(id));
    _progress.removeWhere((id, _) => !openIds.contains(id));

    for (final tab in widget.tabs) {
      if (!_controllers.containsKey(tab.id)) {
        _controllers[tab.id] = _createController(tab);
        _progress[tab.id] = 0;
      }
    }
  }

  WebViewController _createController(AIService service) {
    late final PlatformWebViewControllerCreationParams params;
    if (WebViewPlatform.instance is WebKitWebViewPlatform) {
      params = WebKitWebViewControllerCreationParams(
        allowsInlineMediaPlayback: true,
        mediaTypesRequiringUserAction: const <PlaybackMediaTypes>{},
      );
    } else {
      params = const PlatformWebViewControllerCreationParams();
    }

    final controller = WebViewController.fromPlatformCreationParams(params)
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF0B0F17))
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (p) {
            if (!mounted) return;
            setState(() => _progress[service.id] = p);
          },
          onNavigationRequest: (request) async {
            final uri = Uri.tryParse(request.url);
            if (uri == null) return NavigationDecision.prevent;

            // Open non-HTTP schemes (mailto, tel, intent, etc.) externally
            if (uri.scheme != 'http' && uri.scheme != 'https') {
              await _launchExternal(uri);
              return NavigationDecision.prevent;
            }

            // Route direct file downloads to the system browser/downloader
            if (_downloadExt.hasMatch(uri.path)) {
              await _launchExternal(uri);
              return NavigationDecision.prevent;
            }

            return NavigationDecision.navigate;
          },
        ),
      );

    final platformController = controller.platform;
    if (platformController is AndroidWebViewController) {
      platformController.setMediaPlaybackRequiresUserGesture(false);

      // Enable native file uploads (<input type="file">)
      platformController.setOnShowFileSelector((params) async {
        final result = await FilePicker.platform.pickFiles(
          allowMultiple: params.mode == FileSelectorMode.openMultiple,
        );
        if (result == null) return [];
        return result.paths
            .whereType<String>()
            .map((path) => Uri.file(path).toString())
            .toList();
      });

      // Handle camera & microphone permission requests inside WebView
      platformController.setOnPlatformPermissionRequest((request) async {
        final permissions = <Permission>[];
        for (final type in request.types) {
          if (type == WebViewPermissionResourceType.camera) {
            permissions.add(Permission.camera);
          } else if (type == WebViewPermissionResourceType.microphone) {
            permissions.add(Permission.microphone);
          }
        }
        if (permissions.isEmpty) {
          await request.grant();
          return;
        }
        final statuses = await permissions.request();
        final allGranted = statuses.values.every((s) => s.isGranted);
        if (allGranted) {
          await request.grant();
        } else {
          await request.deny();
        }
      });

      if (kDebugMode) {
        AndroidWebViewController.enableDebugging(true);
      }
    }

    controller.loadRequest(Uri.parse(service.url));
    return controller;
  }

  Future<void> _launchExternal(Uri uri) async {
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      // Ignore launcher errors cleanly
    }
  }

  AIService? get _activeService {
    for (final t in widget.tabs) {
      if (t.id == widget.activeTabId) return t;
    }
    return widget.tabs.isNotEmpty ? widget.tabs.first : null;
  }

  @override
  Widget build(BuildContext context) {
    final active = _activeService;
    if (active == null) return const SizedBox.shrink();

    final activeController = _controllers[active.id];
    final activeIndex = widget.tabs.indexWhere((t) => t.id == active.id);
    final loadingProgress = _progress[active.id] ?? 0;
    final isFav = widget.favoriteIds.contains(active.id);

    return Scaffold(
      backgroundColor: const Color(0xFF0B0F17),
      body: SafeArea(
        child: Column(
          children: [
            // Slim multi-tab toolbar
            Container(
              height: 48,
              padding: const EdgeInsets.symmetric(horizontal: 8),
              decoration: const BoxDecoration(
                color: Color(0xFF111827),
                border: Border(bottom: BorderSide(color: Color(0xFF1F2937))),
              ),
              child: Row(
                children: [
                  IconButton(
                    onPressed: widget.onBackToHub,
                    tooltip: widget.isThai ? 'กลับหน้ารวม AI' : 'Back to AI Hub',
                    icon: const Icon(Icons.arrow_back_rounded, size: 20),
                    color: Colors.white70,
                    visualDensity: VisualDensity.compact,
                  ),
                  Expanded(
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                      itemCount: widget.tabs.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 6),
                      itemBuilder: (context, index) {
                        final tab = widget.tabs[index];
                        final selected = tab.id == active.id;
                        return InkWell(
                          onTap: () => widget.onSelectTab(tab.id),
                          borderRadius: BorderRadius.circular(8),
                          child: Container(
                            constraints: const BoxConstraints(maxWidth: 160),
                            padding: const EdgeInsets.only(left: 10, right: 4),
                            decoration: BoxDecoration(
                              color: selected
                                  ? const Color(0xFF0B0F17)
                                  : Colors.transparent,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                color: selected
                                    ? const Color(0x8038BDF8)
                                    : Colors.transparent,
                              ),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  tab.category.icon,
                                  size: 14,
                                  color: tab.accentColor,
                                ),
                                const SizedBox(width: 6),
                                Flexible(
                                  child: Text(
                                    tab.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight:
                                          selected ? FontWeight.w600 : FontWeight.w400,
                                      color: selected
                                          ? const Color(0xFFF1F5F9)
                                          : const Color(0xFF94A3B8),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 2),
                                InkWell(
                                  onTap: () => widget.onCloseTab(tab.id),
                                  borderRadius: BorderRadius.circular(4),
                                  child: const Padding(
                                    padding: EdgeInsets.all(4),
                                    child: Icon(
                                      Icons.close_rounded,
                                      size: 14,
                                      color: Color(0xFF64748B),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  IconButton(
                    onPressed: () => widget.onToggleFavorite(active.id),
                    tooltip: widget.isThai ? 'รายการโปรด' : 'Favorite',
                    icon: Icon(
                      isFav ? Icons.star_rounded : Icons.star_border_rounded,
                      size: 19,
                      color: isFav ? const Color(0xFFFBBF24) : Colors.white60,
                    ),
                    visualDensity: VisualDensity.compact,
                  ),
                  IconButton(
                    onPressed: () => activeController?.reload(),
                    tooltip: widget.isThai ? 'โหลดใหม่' : 'Reload',
                    icon: const Icon(Icons.refresh_rounded, size: 19),
                    color: Colors.white60,
                    visualDensity: VisualDensity.compact,
                  ),
                  IconButton(
                    onPressed: () => _launchExternal(Uri.parse(active.url)),
                    tooltip: widget.isThai ? 'เปิดในเบราว์เซอร์' : 'Open externally',
                    icon: const Icon(Icons.open_in_new_rounded, size: 18),
                    color: Colors.white60,
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
            if (loadingProgress > 0 && loadingProgress < 100)
              LinearProgressIndicator(
                value: loadingProgress / 100,
                minHeight: 2,
                backgroundColor: const Color(0xFF111827),
                valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFF38BDF8)),
              ),
            Expanded(
              child: IndexedStack(
                index: activeIndex < 0 ? 0 : activeIndex,
                children: widget.tabs.map((tab) {
                  final controller = _controllers[tab.id];
                  if (controller == null) return const SizedBox.shrink();
                  return WebViewWidget(controller: controller);
                }).toList(),
              ),
            ),
            // Compact bottom WebView navigation bar
            Container(
              height: 40,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: const BoxDecoration(
                color: Color(0xFF111827),
                border: Border(top: BorderSide(color: Color(0xFF1F2937))),
              ),
              child: Row(
                children: [
                  IconButton(
                    onPressed: () async {
                      if (await activeController?.canGoBack() ?? false) {
                        await activeController?.goBack();
                      }
                    },
                    icon: const Icon(Icons.chevron_left_rounded, size: 22),
                    color: Colors.white70,
                    visualDensity: VisualDensity.compact,
                  ),
                  IconButton(
                    onPressed: () async {
                      if (await activeController?.canGoForward() ?? false) {
                        await activeController?.goForward();
                      }
                    },
                    icon: const Icon(Icons.chevron_right_rounded, size: 22),
                    color: Colors.white70,
                    visualDensity: VisualDensity.compact,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      active.host,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: Color(0xFF64748B),
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
