# Guardian Terminology Database v1

Status: seven-language development baseline. Japanese, Korean, German, and French require native review before international public release. Legal copy remains `LEGAL_REVIEW_REQUIRED`.

| Concept ID | zh-TW | zh-CN | en-US | ja-JP | ko-KR | de-DE | fr-FR |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `BASELINE` | 基準線 | 基线 | Baseline | ベースライン | 기준선 | Ausgangswert | Valeur de référence |
| `OBSERVATION` | 觀察 | 观察 | Observation | 観察 | 관찰 | Beobachtung | Observation |
| `TREND` | 趨勢 | 趋势 | Trend | 傾向 | 추세 | Trend | Tendance |
| `TIMELINE` | 時間軸 | 时间轴 | Timeline | タイムライン | 타임라인 | Zeitleiste | Chronologie |
| `GUARDIAN_SCAN` | Guardian Scan | Guardian Scan | Guardian Scan | Guardian Scan | Guardian Scan | Guardian Scan | Guardian Scan |
| `SCAN_REPORT` | 掃描報告 | 扫描报告 | Scan Report | スキャンレポート | 스캔 보고서 | Scan-Bericht | Rapport d’analyse |
| `EMERGENCY_RECORD` | 緊急紀錄 | 紧急记录 | Emergency Record | 緊急記録 | 응급 기록 | Notfallaufzeichnung | Dossier d’urgence |
| `MEMORY` | 回憶 | 回忆 | Memory | 思い出 | 추억 | Erinnerung | Souvenir |
| `REMINDER` | 提醒 | 提醒 | Reminder | リマインダー | 알림 | Erinnerung | Rappel |
| `COMMUNITY` | 社群 | 社区 | Community | コミュニティ | 커뮤니티 | Community | Communauté |
| `HEALTH_RECORD` | 健康紀錄 | 健康记录 | Health Record | 健康記録 | 건강 기록 | Gesundheitsakte | Dossier de santé |
| `LIFE_JOURNAL` | 生活日誌 | 生活日志 | Life Journal | ライフジャーナル | 생활 일지 | Lebenstagebuch | Journal de vie |
| `PET` | 毛孩 | 宠物 | Pet | ペット | 반려동물 | Haustier | Animal de compagnie |
| `MY_PETS` | 我的毛孩 | 我的宠物 | My Pets | うちの子 | 내 반려동물 | Meine Haustiere | Mes animaux |
| `TODAYS_CARE` | 今日照護 | 今日照护 | Today’s Care | 今日のケア | 오늘의 돌봄 | Heutige Pflege | Soins du jour |
| `MEDICATION` | 用藥 | 用药 | Medication | 服薬 | 투약 | Medikation | Médication |
| `DOSE` | 劑量 | 剂量 | Dose | 用量 | 용량 | Dosis | Dose |
| `VETERINARIAN` | 獸醫師 | 兽医师 | Veterinarian | 獣医師 | 수의사 | Tierärztin/Tierarzt | Vétérinaire |
| `DIAGNOSIS` | 診斷 | 诊断 | Diagnosis | 診断 | 진단 | Diagnose | Diagnostic |

## Terminology rules

- `Guardian`, `Guardian OS`, and `Guardian Scan` are product names and remain unchanged.
- `Timeline`, `Reminder`, and `Life Journal` may remain English only where the product UI explicitly treats them as feature names; ordinary prose uses the localized term above.
- Health and care wording describes recording, organizing, and observing. It must not imply diagnosis, treatment, triage, or a substitute for a qualified veterinarian.
- Stored numbers, dates, units, identifiers, and source records are locale-neutral. Localization applies only to presentation.
- One concept ID maps to one approved term per locale. Incremental translation changes update this database and the matching dictionary entries together.
