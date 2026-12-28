import 'package:flutter/material.dart';

enum ServiceCategory {
  chatbot,
  research,
  writing,
  image,
  video,
  voice,
  music,
  translator,
  presentation,
  allInOne,
  custom,
}

extension ServiceCategoryX on ServiceCategory {
  String get key {
    switch (this) {
      case ServiceCategory.allInOne:
        return 'all_in_one';
      default:
        return name;
    }
  }

  String label(bool isThai) {
    if (isThai) {
      switch (this) {
        case ServiceCategory.chatbot:
          return 'แชทบอท';
        case ServiceCategory.research:
          return 'ค้นคว้า';
        case ServiceCategory.writing:
          return 'เขียนงาน';
        case ServiceCategory.image:
          return 'รูปภาพ';
        case ServiceCategory.video:
          return 'วิดีโอ';
        case ServiceCategory.voice:
          return 'เสียง';
        case ServiceCategory.music:
          return 'เพลง';
        case ServiceCategory.translator:
          return 'แปลภาษา';
        case ServiceCategory.presentation:
          return 'สไลด์';
        case ServiceCategory.allInOne:
          return 'รวมหลายอย่าง';
        case ServiceCategory.custom:
          return 'กำหนดเอง';
      }
    }
    switch (this) {
      case ServiceCategory.chatbot:
        return 'Chatbot';
      case ServiceCategory.research:
        return 'Research';
      case ServiceCategory.writing:
        return 'Writing';
      case ServiceCategory.image:
        return 'Image';
      case ServiceCategory.video:
        return 'Video';
      case ServiceCategory.voice:
        return 'Voice';
      case ServiceCategory.music:
        return 'Music';
      case ServiceCategory.translator:
        return 'Translator';
      case ServiceCategory.presentation:
        return 'Slides';
      case ServiceCategory.allInOne:
        return 'Many-in-one';
      case ServiceCategory.custom:
        return 'Custom';
    }
  }

  IconData get icon {
    switch (this) {
      case ServiceCategory.chatbot:
        return Icons.chat_bubble_outline_rounded;
      case ServiceCategory.research:
        return Icons.travel_explore_rounded;
      case ServiceCategory.writing:
        return Icons.edit_note_rounded;
      case ServiceCategory.image:
        return Icons.image_outlined;
      case ServiceCategory.video:
        return Icons.videocam_outlined;
      case ServiceCategory.voice:
        return Icons.mic_none_rounded;
      case ServiceCategory.music:
        return Icons.music_note_outlined;
      case ServiceCategory.translator:
        return Icons.translate_rounded;
      case ServiceCategory.presentation:
        return Icons.slideshow_rounded;
      case ServiceCategory.allInOne:
        return Icons.apps_rounded;
      case ServiceCategory.custom:
        return Icons.link_rounded;
    }
  }

  static ServiceCategory fromKey(String raw) {
    final normalized = raw.trim().toLowerCase();
    if (normalized == 'all_in_one' || normalized == 'many in one') {
      return ServiceCategory.allInOne;
    }
    if (normalized.contains('research')) return ServiceCategory.research;
    if (normalized.contains('writing')) return ServiceCategory.writing;
    if (normalized.contains('image')) return ServiceCategory.image;
    if (normalized.contains('video')) return ServiceCategory.video;
    if (normalized.contains('voice') || normalized.contains('audio')) {
      return ServiceCategory.voice;
    }
    if (normalized.contains('music')) return ServiceCategory.music;
    if (normalized.contains('translator') || normalized.contains('translate')) {
      return ServiceCategory.translator;
    }
    if (normalized.contains('presentation') || normalized.contains('slide')) {
      return ServiceCategory.presentation;
    }
    if (normalized == 'custom') return ServiceCategory.custom;
    return ServiceCategory.chatbot;
  }
}

class AIService {
  final String id;
  final String name;
  final String url;
  final ServiceCategory category;
  final String descriptionTh;
  final String descriptionEn;
  final int accentColorValue;
  final bool isFavorite;
  final bool isCustom;
  final int order;
  final String? pricing;
  final String? privacy;
  final bool? loginRequired;
  final List<String> bestFor;

  const AIService({
    required this.id,
    required this.name,
    required this.url,
    required this.category,
    this.descriptionTh = '',
    this.descriptionEn = '',
    this.accentColorValue = 0xFF38BDF8,
    this.isFavorite = false,
    this.isCustom = false,
    this.order = 0,
    this.pricing,
    this.privacy,
    this.loginRequired,
    this.bestFor = const [],
  });

  Color get accentColor => Color(accentColorValue);

  String get host {
    try {
      final uri = Uri.parse(url);
      final path = uri.path == '/' ? '' : uri.path;
      return '${uri.host}$path';
    } catch (_) {
      return url;
    }
  }

  AIService copyWith({
    String? id,
    String? name,
    String? url,
    ServiceCategory? category,
    String? descriptionTh,
    String? descriptionEn,
    int? accentColorValue,
    bool? isFavorite,
    bool? isCustom,
    int? order,
    String? pricing,
    String? privacy,
    bool? loginRequired,
    List<String>? bestFor,
  }) {
    return AIService(
      id: id ?? this.id,
      name: name ?? this.name,
      url: url ?? this.url,
      category: category ?? this.category,
      descriptionTh: descriptionTh ?? this.descriptionTh,
      descriptionEn: descriptionEn ?? this.descriptionEn,
      accentColorValue: accentColorValue ?? this.accentColorValue,
      isFavorite: isFavorite ?? this.isFavorite,
      isCustom: isCustom ?? this.isCustom,
      order: order ?? this.order,
      pricing: pricing ?? this.pricing,
      privacy: privacy ?? this.privacy,
      loginRequired: loginRequired ?? this.loginRequired,
      bestFor: bestFor ?? this.bestFor,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'url': url,
        'category': category.key,
        'descriptionTh': descriptionTh,
        'descriptionEn': descriptionEn,
        'accentColorValue': accentColorValue,
        'isFavorite': isFavorite,
        'isCustom': isCustom,
        'order': order,
        'pricing': pricing,
        'privacy': privacy,
        'loginRequired': loginRequired,
        'bestFor': bestFor,
      };

  factory AIService.fromJson(Map<String, dynamic> json) {
    final bestForRaw = json['bestFor'];
    return AIService(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? 'AI Service').toString(),
      url: (json['url'] ?? '').toString(),
      category: ServiceCategoryX.fromKey((json['category'] ?? 'chatbot').toString()),
      descriptionTh: (json['descriptionTh'] ?? '').toString(),
      descriptionEn: (json['descriptionEn'] ?? '').toString(),
      accentColorValue: json['accentColorValue'] is int
          ? json['accentColorValue'] as int
          : 0xFF38BDF8,
      isFavorite: json['isFavorite'] == true,
      isCustom: json['isCustom'] == true,
      order: json['order'] is int ? json['order'] as int : 0,
      pricing: json['pricing']?.toString(),
      privacy: json['privacy']?.toString(),
      loginRequired: json['loginRequired'] is bool ? json['loginRequired'] as bool : null,
      bestFor: bestForRaw is List
          ? bestForRaw.map((e) => e.toString()).toList()
          : const [],
    );
  }
}

class CatalogFetchResult {
  final String version;
  final List<AIService> services;
  final DateTime fetchedAt;

  const CatalogFetchResult({
    required this.version,
    required this.services,
    required this.fetchedAt,
  });
}

class HubState {
  final bool isThai;
  final List<AIService> services;
  final String? catalogVersion;
  final DateTime? lastSyncedAt;

  const HubState({
    required this.isThai,
    required this.services,
    this.catalogVersion,
    this.lastSyncedAt,
  });

  HubState copyWith({
    bool? isThai,
    List<AIService>? services,
    String? catalogVersion,
    DateTime? lastSyncedAt,
  }) {
    return HubState(
      isThai: isThai ?? this.isThai,
      services: services ?? this.services,
      catalogVersion: catalogVersion ?? this.catalogVersion,
      lastSyncedAt: lastSyncedAt ?? this.lastSyncedAt,
    );
  }
}
