import 'dart:convert';
import 'package:http/http.dart' as http;
import '../models/ai_service.dart';

class CatalogService {
  static const String _servicesListUrl =
      'https://raw.githubusercontent.com/SilentCoderHere/aihub-config-data/main/ai_services_list.json';
  static const String _aisDirectoryUrl =
      'https://raw.githubusercontent.com/SilentCoderHere/aihub-config-data/main/ais.json';

  static String? _normalizeUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return null;
    try {
      final uri = Uri.parse(trimmed);
      if (uri.scheme != 'https' && uri.scheme != 'http') return null;
      if (uri.host.isEmpty) return null;
      return uri.toString();
    } catch (_) {
      return null;
    }
  }

  static String _dedupeKey(String rawUrl) {
    try {
      final uri = Uri.parse(rawUrl);
      final host = uri.host.toLowerCase().replaceFirst(RegExp(r'^www\.'), '');
      final path = uri.path.replaceAll(RegExp(r'/+$'), '').toLowerCase();
      return '$host$path';
    } catch (_) {
      return rawUrl.trim().toLowerCase();
    }
  }

  static int _parseHexColor(String? raw, int fallback) {
    if (raw == null || raw.trim().isEmpty) return fallback;
    final clean = raw.trim().replaceFirst('#', '');
    if (clean.length == 6) {
      final value = int.tryParse('FF$clean', radix: 16);
      if (value != null) return value;
    }
    if (clean.length == 8) {
      final value = int.tryParse(clean, radix: 16);
      if (value != null) return value;
    }
    return fallback;
  }

  static int _defaultColorForCategory(ServiceCategory category) {
    switch (category) {
      case ServiceCategory.chatbot:
        return 0xFF38BDF8;
      case ServiceCategory.research:
        return 0xFF22D3EE;
      case ServiceCategory.writing:
        return 0xFFA78BFA;
      case ServiceCategory.image:
        return 0xFFF472B6;
      case ServiceCategory.video:
        return 0xFFFB7185;
      case ServiceCategory.voice:
        return 0xFF34D399;
      case ServiceCategory.music:
        return 0xFFFBBF24;
      case ServiceCategory.translator:
        return 0xFF60A5FA;
      case ServiceCategory.presentation:
        return 0xFFFB923C;
      case ServiceCategory.allInOne:
        return 0xFF818CF8;
      case ServiceCategory.custom:
        return 0xFF94A3B8;
    }
  }

  static List<AIService> starterServices() {
    return const [
      AIService(
        id: 'starter-chatgpt',
        name: 'ChatGPT',
        url: 'https://chatgpt.com',
        category: ServiceCategory.chatbot,
        descriptionTh: 'ผู้ช่วย AI อเนกประสงค์',
        descriptionEn: 'General AI assistant',
        accentColorValue: 0xFF10A37F,
        isFavorite: true,
        order: 0,
        pricing: 'freemium',
      ),
      AIService(
        id: 'starter-claude',
        name: 'Claude',
        url: 'https://claude.ai',
        category: ServiceCategory.chatbot,
        descriptionTh: 'ถนัดงานเขียนและโค้ด',
        descriptionEn: 'Strong writing & coding',
        accentColorValue: 0xFFD97757,
        isFavorite: true,
        order: 1,
        pricing: 'freemium',
      ),
      AIService(
        id: 'starter-gemini',
        name: 'Gemini',
        url: 'https://gemini.google.com',
        category: ServiceCategory.chatbot,
        descriptionTh: 'AI จาก Google รองรับหลายสื่อ',
        descriptionEn: 'Google multimodal AI',
        accentColorValue: 0xFF4285F4,
        isFavorite: true,
        order: 2,
        pricing: 'freemium',
      ),
      AIService(
        id: 'starter-perplexity',
        name: 'Perplexity',
        url: 'https://www.perplexity.ai',
        category: ServiceCategory.research,
        descriptionTh: 'ค้นหาข้อมูลพร้อมแหล่งอ้างอิง',
        descriptionEn: 'AI search with citations',
        accentColorValue: 0xFF20B2AA,
        order: 3,
        pricing: 'freemium',
      ),
      AIService(
        id: 'starter-deepseek',
        name: 'DeepSeek',
        url: 'https://chat.deepseek.com',
        category: ServiceCategory.chatbot,
        descriptionTh: 'โมเดลวิเคราะห์และเขียนโค้ด',
        descriptionEn: 'Reasoning & coding model',
        accentColorValue: 0xFF4D6BFE,
        order: 4,
        pricing: 'free',
      ),
      AIService(
        id: 'starter-duckai',
        name: 'Duck.ai',
        url: 'https://duck.ai',
        category: ServiceCategory.chatbot,
        descriptionTh: 'แชท AI เน้นความเป็นส่วนตัว ไม่ต้องล็อกอิน',
        descriptionEn: 'Private AI chat, no login',
        accentColorValue: 0xFFDE5833,
        order: 5,
        pricing: 'free',
        privacy: 'friendly',
        loginRequired: false,
      ),
    ];
  }

  static Future<CatalogFetchResult> fetchFullCatalog() async {
    final responses = await Future.wait([
      http.get(Uri.parse(_servicesListUrl)).timeout(const Duration(seconds: 15)),
      http.get(Uri.parse(_aisDirectoryUrl)).timeout(const Duration(seconds: 15)),
    ]);

    final listResp = responses[0];
    final dirResp = responses[1];
    if (listResp.statusCode != 200 && dirResp.statusCode != 200) {
      throw Exception('Catalog API unreachable');
    }

    String version = 'latest';
    final byKey = <String, AIService>{};

    // Parse ai_services_list.json first (provides version & brand hex colors)
    if (listResp.statusCode == 200) {
      final decoded = jsonDecode(utf8.decode(listResp.bodyBytes));
      if (decoded is Map<String, dynamic>) {
        if (decoded['version'] != null) {
          version = decoded['version'].toString();
        }
        final rawList = decoded['ai_services'];
        if (rawList is List) {
          for (final entry in rawList) {
            if (entry is! List || entry.length < 2) continue;
            final name = entry[0].toString().trim();
            final url = _normalizeUrl(entry[1].toString());
            if (name.isEmpty || url == null) continue;
            final pricing = entry.length > 2 ? entry[2]?.toString().toLowerCase() : null;
            final privacyRaw = entry.length > 3 ? entry[3]?.toString().toLowerCase() : null;
            final hex = entry.length > 4 ? entry[4]?.toString() : null;
            final key = _dedupeKey(url);
            byKey[key] = AIService(
              id: 'ai-${key.hashCode.abs()}',
              name: name,
              url: url,
              category: ServiceCategory.chatbot,
              accentColorValue: _parseHexColor(hex, 0xFF38BDF8),
              pricing: (pricing != null && pricing.isNotEmpty) ? pricing : null,
              privacy: (privacyRaw != null && privacyRaw.contains('friendly'))
                  ? 'friendly'
                  : privacyRaw,
            );
          }
        }
      }
    }

    // Parse ais.json (160+ categorized services with login_required & best_for)
    if (dirResp.statusCode == 200) {
      final decoded = jsonDecode(utf8.decode(dirResp.bodyBytes));
      if (decoded is Map<String, dynamic>) {
        decoded.forEach((rawCategory, rawItems) {
          if (rawItems is! List) return;
          final category = ServiceCategoryX.fromKey(rawCategory);
          for (final item in rawItems) {
            if (item is! Map) continue;
            final name = (item['name'] ?? '').toString().trim();
            final url = _normalizeUrl((item['website'] ?? item['url'] ?? '').toString());
            if (name.isEmpty || url == null) continue;
            final pricing = item['pricing']?.toString().trim().toLowerCase();
            final privacy = item['privacy']?.toString().trim().toLowerCase();
            final loginReq = item['login_required'] is bool
                ? item['login_required'] as bool
                : null;
            final bestForRaw = item['best_for'];
            final bestFor = bestForRaw is List
                ? bestForRaw.map((e) => e.toString().trim()).where((e) => e.isNotEmpty).toList()
                : <String>[];
            final descEn = bestFor.join(', ');

            final key = _dedupeKey(url);
            final existing = byKey[key];
            if (existing != null) {
              byKey[key] = existing.copyWith(
                name: existing.name.isNotEmpty ? existing.name : name,
                category: category,
                pricing: (pricing != null && pricing.isNotEmpty) ? pricing : existing.pricing,
                privacy: (privacy != null && privacy.isNotEmpty) ? privacy : existing.privacy,
                loginRequired: loginReq ?? existing.loginRequired,
                bestFor: bestFor.isNotEmpty ? bestFor : existing.bestFor,
                descriptionEn: descEn.isNotEmpty ? descEn : existing.descriptionEn,
              );
            } else {
              byKey[key] = AIService(
                id: 'ai-${key.hashCode.abs()}',
                name: name,
                url: url,
                category: category,
                descriptionEn: descEn,
                accentColorValue: _defaultColorForCategory(category),
                pricing: (pricing != null && pricing.isNotEmpty) ? pricing : null,
                privacy: (privacy != null && privacy.isNotEmpty) ? privacy : null,
                loginRequired: loginReq,
                bestFor: bestFor,
              );
            }
          }
        });
      }
    }

    final merged = byKey.values.toList()
      ..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));

    final indexed = <AIService>[];
    for (var i = 0; i < merged.length; i++) {
      indexed.add(merged[i].copyWith(order: i));
    }

    return CatalogFetchResult(
      version: version,
      services: indexed,
      fetchedAt: DateTime.now(),
    );
  }

  /// Preserves user favorites and custom links when refreshing the catalog.
  static ({List<AIService> services, int addedCount}) mergeIntoExisting(
    List<AIService> existing,
    List<AIService> incoming,
  ) {
    final existingByKey = <String, AIService>{};
    final customServices = <AIService>[];
    for (final svc in existing) {
      if (svc.isCustom) {
        customServices.add(svc);
      } else {
        existingByKey[_dedupeKey(svc.url)] = svc;
      }
    }

    var added = 0;
    final next = <AIService>[...customServices];
    for (final item in incoming) {
      final key = _dedupeKey(item.url);
      final prev = existingByKey[key];
      if (prev != null) {
        next.add(item.copyWith(
          id: prev.id,
          isFavorite: prev.isFavorite,
          descriptionTh: prev.descriptionTh.isNotEmpty ? prev.descriptionTh : item.descriptionTh,
        ));
      } else {
        added++;
        next.add(item);
      }
    }

    final indexed = <AIService>[];
    for (var i = 0; i < next.length; i++) {
      indexed.add(next[i].copyWith(order: i));
    }
    return (services: indexed, addedCount: added);
  }
}
