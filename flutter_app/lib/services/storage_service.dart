import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/ai_service.dart';
import 'catalog_service.dart';

class StorageService {
  static const String _servicesKey = 'aihub_services_v1';
  static const String _isThaiKey = 'aihub_is_thai_v1';
  static const String _versionKey = 'aihub_catalog_version_v1';
  static const String _syncedAtKey = 'aihub_last_synced_v1';

  static Future<HubState> load() async {
    final prefs = await SharedPreferences.getInstance();
    final isThai = prefs.getBool(_isThaiKey) ?? true;
    final version = prefs.getString(_versionKey);
    final syncedRaw = prefs.getString(_syncedAtKey);
    final syncedAt = syncedRaw != null ? DateTime.tryParse(syncedRaw) : null;

    final rawServices = prefs.getString(_servicesKey);
    List<AIService> services = [];
    if (rawServices != null && rawServices.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawServices);
        if (decoded is List) {
          services = decoded
              .whereType<Map<String, dynamic>>()
              .map(AIService.fromJson)
              .where((s) => s.url.startsWith('http://') || s.url.startsWith('https://'))
              .toList();
        }
      } catch (_) {
        services = [];
      }
    }

    if (services.isEmpty) {
      services = CatalogService.starterServices();
    }

    return HubState(
      isThai: isThai,
      services: services,
      catalogVersion: version,
      lastSyncedAt: syncedAt,
    );
  }

  static Future<void> save(HubState state) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_isThaiKey, state.isThai);
    await prefs.setString(
      _servicesKey,
      jsonEncode(state.services.map((s) => s.toJson()).toList()),
    );
    if (state.catalogVersion != null) {
      await prefs.setString(_versionKey, state.catalogVersion!);
    }
    if (state.lastSyncedAt != null) {
      await prefs.setString(_syncedAtKey, state.lastSyncedAt!.toIso8601String());
    }
  }
}
