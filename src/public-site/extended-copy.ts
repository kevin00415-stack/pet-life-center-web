import type { LiveLocale } from './routes'
export type ExtendedPageKey = 'online' | 'services' | 'lostPet' | 'knowledge' | 'business' | 'support' | 'privacy' | 'terms'
export type ExtendedCopy = { heading: string; sections: [string, [string,string][]][]; faq: [string,string][] }
export const extendedCopy: Record<LiveLocale, Record<ExtendedPageKey, ExtendedCopy>> = {
  "zh-TW": {
    "online": {
      "heading": "從本機紀錄，走向未來連結",
      "sections": [
        [
          "規劃方向",
          [
            [
              "帳號與同步",
              "帳號、跨裝置同步與雲端備份仍在規劃中，現在無法註冊或上傳資料。"
            ],
            [
              "AI 輔助",
              "AI 分析尚未開放，也不提供診斷或治療服務。功能範圍與資料使用方式須另行確認。"
            ],
            [
              "方案與發布",
              "尚無訂閱方案、價格或開放日期；本頁不是預購或服務承諾。"
            ]
          ]
        ],
        [
          "現在可以了解",
          [
            [
              "Guardian Local",
              "先了解本機紀錄與備份；網站只提供介紹，不能操作 App 的個人資料。"
            ],
            [
              "Guardian Care",
              "照護工作台已接入個人毛孩與提醒紀錄；多人協作與任務指派尚未開放。"
            ]
          ]
        ]
      ],
      "faq": [
        [
          "現在可以申請測試嗎？",
          "尚未提供測試申請或候補登記管道，請查看下載頁與正式公告。"
        ],
        [
          "本機資料會自動轉入 Online 嗎？",
          "目前沒有 Online 資料移轉或自動同步服務。若未來開放，會另行說明同意與移轉方式。"
        ]
      ]
    },
    "services": {
      "heading": "先認識服務方向，再等待正式開放",
      "sections": [
        [
          "預計整理的服務分類",
          [
            [
              "日常照護",
              "用品、清潔與日常照護資訊方向；目前無商家名單或推薦排名。"
            ],
            [
              "生活服務",
              "美容、寄宿與生活服務方向；目前無查詢、預約或付款。"
            ],
            [
              "專業服務資訊",
              "專業機構資訊需核實資格、來源與更新日期後才會刊登，目前未開放。"
            ]
          ]
        ],
        [
          "開放前的必要準備",
          [
            [
              "資料核實",
              "商家資訊、授權與服務範圍須確認；不把未核實資料包裝成推薦。"
            ],
            [
              "服務界線",
              "未來實際服務內容、費用及取消規則，須由提供者清楚揭露。"
            ]
          ]
        ]
      ],
      "faq": [
        [
          "可以在這裡預約嗎？",
          "不可以，目前沒有預約系統、訂單或付款功能。"
        ],
        [
          "分類卡片代表已合作商家嗎？",
          "不代表。這些是規劃分類，目前沒有已核實的合作名單。"
        ]
      ]
    },
    "lostPet": {
      "heading": "協尋入口預留，案件服務尚未開放",
      "sections": [
        [
          "目前服務界線",
          [
            [
              "沒有案件受理",
              "瀏覽本頁不會建立案件，也不會通知任何單位。"
            ],
            [
              "沒有即時定位",
              "本網站不追蹤毛孩位置，不提供定位裝置或尋獲保證。"
            ],
            [
              "沒有刊登或推播",
              "目前不能提交照片、聯絡方式或協尋公告，也沒有協尋通知。"
            ]
          ]
        ],
        [
          "自行整理的資訊",
          [
            [
              "辨識資料",
              "可在自己的裝置整理近期照片、外觀特徵與最後見到的時間地點，供向實際受理單位說明。"
            ],
            [
              "公開資訊前",
              "確認照片使用權，避免公開完整住址、證件或無關個人資料；請自行核實接收者身分。"
            ]
          ]
        ]
      ],
      "faq": [
        [
          "我已經完成通報了嗎？",
          "沒有。本頁未受理任何通報；需要協助時，請另向所在地實際提供受理的單位確認管道。"
        ],
        [
          "可以填寫資料等待聯絡嗎？",
          "目前沒有登記或聯絡表單，請勿將本頁視為緊急求助管道。"
        ]
      ]
    },
    "knowledge": {
      "heading": "從紀錄方法開始，建立可靠的內容入口",
      "sections": [
        [
          "知識分類",
          [
            [
              "日常紀錄",
              "整理時間、觀察與生活片段。可先透過使用指南了解產品入口；完整文章待編輯審核。"
            ],
            [
              "資料與備份",
              "了解本機資料與備份的產品範圍；操作教學須配合正式版本補齊。"
            ],
            [
              "健康觀察",
              "健康文章須完成來源核實與專業審核，目前尚未刊登，不提供症狀判讀或用藥建議。"
            ]
          ]
        ],
        [
          "內容發布原則",
          [
            [
              "可追溯來源",
              "文章發布前應列出作者、來源、審核狀態與更新日期；目前沒有可供引用的專業文章。"
            ],
            [
              "清楚的使用界線",
              "產品功能介紹與健康知識分開呈現；照護紀錄不能替代專業評估。"
            ]
          ]
        ]
      ],
      "faq": [
        [
          "這裡有醫療建議嗎？",
          "沒有。目前僅提供分類入口，未發布診斷、治療或藥物劑量內容。"
        ],
        [
          "從哪裡了解現有產品？",
          "請使用下方使用指南，或從主導覽開啟功能介紹。"
        ]
      ]
    },
    "business": {
      "heading": "一起規劃更清楚的毛孩服務資訊",
      "sections": [
        [
          "合作對象方向",
          [
            [
              "服務提供者",
              "美容、寄宿與日常照護服務者；合作資格與刊登條件待確認。"
            ],
            [
              "內容與專業夥伴",
              "願意提供有來源、可授權內容的創作者及專業人員；審核機制待訂。"
            ],
            [
              "在地組織",
              "關心毛孩生活的在地團體；不代表目前已有簽約或合作背書。"
            ]
          ]
        ],
        [
          "預計合作流程",
          [
            [
              "01・準備簡介",
              "整理服務範圍、資格及可授權資料，先自行保存，暫勿提交個資。"
            ],
            [
              "02・等待管道公布",
              "合作條件仍待確認，聯絡方式請見支援頁。"
            ],
            [
              "03・確認合作內容",
              "預計先核實資料、授權與刊登範圍，再確認書面條件；目前不收款或締約。"
            ]
          ]
        ]
      ],
      "faq": [
        [
          "可以付費刊登嗎？",
          "尚未開放申請、刊登或付款，沒有承諾曝光量或合作成果。"
        ],
        [
          "如何聯絡？",
          "下方支援頁提供正式聯絡信箱；商務合作尚未開放申請，點擊不會送出申請。"
        ]
      ]
    },
    "support": {
      "heading": "先確認版本與範圍，再整理需要的協助",
      "sections": [
        [
          "支援方式",
          [
            [
              "產品自助資訊",
              "使用指南、功能介紹與下載頁可協助確認目前公開資訊。"
            ],
            [
              "正式電子郵件聯絡",
              "可使用下方正式信箱提出產品建議、無障礙問題或公開測試回報。營運主體、服務時間與回覆時程仍待確認；本站沒有客服表單。"
            ],
            [
              "問題整理",
              "可先自行記下 App 版本、裝置系統、操作步驟與錯誤訊息；分享前遮蔽個人或毛孩敏感資訊。"
            ]
          ]
        ],
        [
          "版本狀態",
          [
            [
              "公開商店版本",
              "尚無可公開下載的商店版本資訊，下載按鈕維持停用。"
            ],
            [
              "網站與 App",
              "網站提供產品介紹，不讀取 App 紀錄，也不能替你備份、還原或處理 App 內資料。"
            ]
          ]
        ]
      ],
      "faq": [
        [
          "在哪裡下載？",
          "請查看下載頁；正式商店連結尚未開放。"
        ],
        [
          "可以透過網站還原資料嗎？",
          "不可以。網站沒有存取 App 本機資料的能力，請妥善保管自己的備份。"
        ],
        [
          "為什麼找不到 Online 或共同照護？",
          "Online、多人協作與任務服務尚未開放，介面介紹不代表已提供這些能力。"
        ],
        [
          "多久會收到客服回覆？",
          "可使用下方正式信箱聯絡。服務時程待確認，目前不承諾回覆時間。"
        ]
      ]
    },
    "privacy": {
      "heading": "隱私政策草案・待法務確認",
      "sections": [
        [
          "草案範圍與營運資訊",
          [
            [
              "文件狀態",
              "本頁為公開揭露用的結構化草案，未經正式法律審核，不能視為完整核定政策。生效日期：【待補／待法務確認】。"
            ],
            [
              "營運主體與窗口",
              "營運主體名稱、地址及隱私聯絡方式：【待補／待法務確認】。適用地區與法規：【待法務確認】。"
            ]
          ]
        ],
        [
          "資料與處理範圍",
          [
            [
              "網站與 App 分界",
              "本網站提供公開搜尋與產品導覽。分類、縣市與選填關鍵字會送至本站 API 篩選政府開放資料與官方公示名冊，不傳送 Google；請勿輸入個人資料。本網站不提供 App 紀錄上傳或讀取介面。App 的本機紀錄與備份政策需依正式版本另行確認。"
            ],
            [
              "主機紀錄與第三方",
              "政府資料搜尋不寫入商家資料庫、Google Place ID 或搜尋紀錄；查詢參數只用於本站篩選公開名冊。主機供應商可能處理連線或安全紀錄；實際欄位、目的、依據、保存期限、處理地區與供應商名單：【待部署設定盤點／待法務確認】。"
            ],
            [
              "Cookie 與瀏覽器儲存",
              "完整 Cookie、分析服務及瀏覽器儲存清單：【待技術盤點／待法務確認】。不得把未新增表單解讀為完全沒有資料處理。"
            ]
          ]
        ],
        [
          "權利、保存與更新",
          [
            [
              "個人資料請求",
              "查詢、更正、刪除等權利的適用條件、驗證方式與聯絡管道：【待補／待法務確認】；目前本頁不受理請求。"
            ],
            [
              "安全與保存",
              "保存及刪除規則、保護措施、跨境處理及事件聯絡流程：【待補／待法務確認】。"
            ],
            [
              "未成年人與修訂",
              "適用年齡、監護人機制與重大變更通知方式：【待補／待法務確認】。正式生效前應完成上述欄位及中英文一致性審核。"
            ]
          ]
        ]
      ],
      "faq": []
    },
    "terms": {
      "heading": "網站使用條款草案・待法務確認",
      "sections": [
        [
          "文件與服務範圍",
          [
            [
              "草案狀態",
              "本頁為結構化草案，未經正式法律審核，不是完整核定服務契約。營運主體、生效日期及聯絡方式：【待補／待法務確認】。"
            ],
            [
              "目前提供的內容",
              "網站提供免登入的毛孩服務搜尋與 Guardian 產品資訊；不提供交易、訂閱、Online 帳號、預約或協尋受理。未來功能並非開放日期、價格或成果承諾。"
            ]
          ]
        ],
        [
          "內容使用與權利",
          [
            [
              "智慧財產與授權",
              "品牌、程式、照片與文字的權利歸屬及可使用範圍，須依實際授權確認。第三方素材與商標清單：【待補／待法務確認】；本頁不授予未經確認的商業使用權。"
            ],
            [
              "使用界線",
              "請勿以網站介紹冒充正式合作、醫療建議或已受理案件。完整禁止行為與處理程序：【待法務確認】。"
            ],
            [
              "外部服務",
              "搜尋使用政府開放資料與官方公示紀錄，標示各來源及版本。依政府資料開放授權條款第1版釋出的資料遵守該授權，其他公示依各來源說明。政府登記／許可不等於所有營運行為均合法或政府推薦；現況與接診資訊須向業者確認。目前商店下載未開放。"
            ]
          ]
        ],
        [
          "責任與變更",
          [
            [
              "資訊與專業界線",
              "產品介紹不構成診斷或治療服務。內容更新、可用性及責任限制的合法範圍：【待法務確認】，不以本草案排除法定權利。"
            ],
            [
              "爭議與適用規範",
              "適用法律、管轄、消費者權利及爭議處理方式：【待補／待法務確認】。"
            ],
            [
              "修訂與通知",
              "條款修訂、重大變更通知及正式版本保存方式：【待補／待法務確認】。付費或帳號服務開放前，須另行完成適用條款。"
            ]
          ]
        ]
      ],
      "faq": []
    }
  },
  "en-US": {
    "online": {
      "heading": "From local records to future connections",
      "sections": [
        [
          "Planned directions",
          [
            [
              "Accounts and sync",
              "Accounts, cross-device sync and cloud backup are being planned. Registration and uploads are unavailable."
            ],
            [
              "AI assistance",
              "AI analysis is unavailable. No diagnosis or treatment service is provided. Scope and data use remain to be confirmed."
            ],
            [
              "Plans and release",
              "There are no subscription plans, prices or opening dates. This is not a preorder or service commitment."
            ]
          ]
        ],
        [
          "Explore today",
          [
            [
              "Guardian Local",
              "Learn about local records and backups. This website cannot operate your personal App data."
            ],
            [
              "Guardian Care",
              "The workspace uses existing local pets and reminders. Shared care and task assignment are unavailable."
            ]
          ]
        ]
      ],
      "faq": [
        [
          "Can I apply for testing?",
          "No testing application or waitlist channel is available. Check the download page and official announcements."
        ],
        [
          "Will local data move to Online automatically?",
          "No Online migration or automatic sync service exists. Consent and migration procedures would be explained separately if introduced."
        ]
      ]
    },
    "services": {
      "heading": "Explore the direction before services open",
      "sections": [
        [
          "Proposed service categories",
          [
            [
              "Everyday care",
              "Supplies, grooming and everyday care information. No business listings or recommendation rankings are available."
            ],
            [
              "Pet life services",
              "Grooming, boarding and lifestyle services. Search, booking and payments are unavailable."
            ],
            [
              "Professional service information",
              "Credentials, sources and update dates must be verified before professional listings are published. Listings are not open."
            ]
          ]
        ],
        [
          "Before opening",
          [
            [
              "Verify information",
              "Business details, permissions and scope must be confirmed. Unverified information will not be presented as recommendations."
            ],
            [
              "Define service boundaries",
              "Providers would need to disclose actual services, fees and cancellation rules."
            ]
          ]
        ]
      ],
      "faq": [
        [
          "Can I book here?",
          "No. There is no booking system, order processing or payment service."
        ],
        [
          "Do categories represent existing partners?",
          "No. These are planned categories, not a verified partner directory."
        ]
      ]
    },
    "lostPet": {
      "heading": "A reserved entry, not an active reporting service",
      "sections": [
        [
          "Current boundaries",
          [
            [
              "No case intake",
              "Visiting this page does not create a case or notify any organization."
            ],
            [
              "No live tracking",
              "This website does not track pets or provide tracking devices or recovery guarantees."
            ],
            [
              "No listings or alerts",
              "Photos, contact details and lost-pet notices cannot be submitted. There are no lost-pet alerts."
            ]
          ]
        ],
        [
          "Information to organize yourself",
          [
            [
              "Identification details",
              "You can keep recent photos, identifying features and the last seen time and location on your own device for an actual reporting organization."
            ],
            [
              "Before sharing publicly",
              "Check photo permissions and avoid exposing full addresses, identity documents or unrelated personal data. Verify the recipient yourself."
            ]
          ]
        ]
      ],
      "faq": [
        [
          "Have I submitted a report?",
          "No. This page accepts no reports. Confirm the contact channel with an organization that actually handles reports in your location."
        ],
        [
          "Can I leave details for a callback?",
          "No registration or contact form is available. This page is not an emergency help channel."
        ]
      ]
    },
    "knowledge": {
      "heading": "A reliable content entry, starting with records",
      "sections": [
        [
          "Knowledge categories",
          [
            [
              "Everyday records",
              "Organize times, observations and daily moments. Explore product entry points in the guide; full articles await editorial review."
            ],
            [
              "Data and backups",
              "Understand the scope of local data and backups. Detailed instructions still need to be matched to a public release."
            ],
            [
              "Health observations",
              "Health articles require source verification and professional review. None are published here; symptom interpretation and medication advice are not provided."
            ]
          ]
        ],
        [
          "Publishing principles",
          [
            [
              "Traceable sources",
              "Articles should identify authors, sources, review status and update dates before publication. No professional articles are currently available to cite."
            ],
            [
              "Clear boundaries",
              "Product information and health knowledge are separate. Care records cannot replace professional assessment."
            ]
          ]
        ]
      ],
      "faq": [
        [
          "Is medical advice available here?",
          "No. These are category entry points. No diagnosis, treatment or dosage content is published."
        ],
        [
          "Where can I learn about the product?",
          "Use the guide below or open Features in the main navigation."
        ]
      ]
    },
    "business": {
      "heading": "Plan clearer pet service information together",
      "sections": [
        [
          "Potential partners",
          [
            [
              "Service providers",
              "Grooming, boarding and everyday care providers. Eligibility and listing requirements remain to be confirmed."
            ],
            [
              "Content and professional partners",
              "Creators and professionals with traceable, licensable content. Review procedures are pending."
            ],
            [
              "Local organizations",
              "Local groups interested in pet life. This does not imply existing contracts or endorsements."
            ]
          ]
        ],
        [
          "Proposed cooperation process",
          [
            [
              "01 · Prepare an introduction",
              "Keep your scope, qualifications and licensable materials yourself. Do not submit personal data yet."
            ],
            [
              "02 · Wait for a confirmed channel",
              "Partnership requirements are pending. See Support for the existing contact channel."
            ],
            [
              "03 · Confirm the scope",
              "Information, permissions and listing scope would be checked before written terms. No payments or contracts are accepted now."
            ]
          ]
        ]
      ],
      "faq": [
        [
          "Can I pay for a listing?",
          "Applications, listings and payments are unavailable. No exposure or partnership outcomes are promised."
        ],
        [
          "How can I contact you?",
          "The support page provides the official email. Partnership applications are not open; the button does not submit an application."
        ]
      ]
    },
    "support": {
      "heading": "Check the version and scope, then organize your question",
      "sections": [
        [
          "Support options",
          [
            [
              "Self-service product information",
              "The guide, feature catalogue and download page explain currently published product information."
            ],
            [
              "Official email contact",
              "Use the official email below for product feedback, accessibility issues and public beta reports. Operator details and response hours are pending. No support form is available."
            ],
            [
              "Prepare an issue description",
              "Keep the App version, device system, steps and error message yourself. Hide sensitive personal or pet information before sharing."
            ]
          ]
        ],
        [
          "Release status",
          [
            [
              "Public store release",
              "No public store release information is available. Download buttons remain disabled."
            ],
            [
              "Website and App",
              "This website provides product information. It cannot access, back up, restore or manage App records."
            ]
          ]
        ]
      ],
      "faq": [
        [
          "Where can I download?",
          "Check Downloads. Official store links are not open yet."
        ],
        [
          "Can the website restore my data?",
          "No. It cannot access local App data. Keep your own backups safe."
        ],
        [
          "Why can I not find Online or shared care?",
          "Online, shared care and task services are unavailable. Interface previews do not establish service availability."
        ],
        [
          "When will support respond?",
          "Use the official email below. Service hours are pending; no response time is promised."
        ]
      ]
    },
    "privacy": {
      "heading": "Draft privacy policy · legal review pending",
      "sections": [
        [
          "Scope and operator",
          [
            [
              "Document status",
              "This structured draft is provided for disclosure and has not undergone formal legal review. It is not a complete approved policy. Effective date: [PENDING / LEGAL REVIEW]."
            ],
            [
              "Operator and contact",
              "Operator name, address and privacy contact: [PENDING / LEGAL REVIEW]. Applicable regions and requirements: [LEGAL REVIEW PENDING]."
            ]
          ]
        ],
        [
          "Data and processing",
          [
            [
              "Website and App boundary",
              "The website provides government registry search and product information without an interface to upload or read App records. Policies for local App records and backups need separate confirmation against the public release."
            ],
            [
              "Hosting logs and third parties",
              "Categories, cities and optional keywords are filtered by our API against government open data and official public notices; they are not sent to Google. Do not include personal data. Government search does not write business data, Google Place IDs or search histories to a database. Hosting providers may process connection or security logs. Actual fields, purposes, grounds, retention periods, processing regions and vendors: [DEPLOYMENT AUDIT / LEGAL REVIEW PENDING]."
            ],
            [
              "Cookies and browser storage",
              "The complete inventory of cookies, analytics services and browser storage: [TECHNICAL AUDIT / LEGAL REVIEW PENDING]. The absence of new forms does not establish an absence of data processing."
            ]
          ]
        ],
        [
          "Rights, retention and updates",
          [
            [
              "Data requests",
              "Conditions, verification and channels for access, correction, deletion and other applicable rights: [PENDING / LEGAL REVIEW]. This page does not accept requests."
            ],
            [
              "Security and retention",
              "Retention and deletion rules, safeguards, international processing and incident contact procedures: [PENDING / LEGAL REVIEW]."
            ],
            [
              "Minors and changes",
              "Age requirements, guardian procedures and material-change notices: [PENDING / LEGAL REVIEW]. Complete these fields and review Chinese-English consistency before formal effect."
            ]
          ]
        ]
      ],
      "faq": []
    },
    "terms": {
      "heading": "Draft website terms · legal review pending",
      "sections": [
        [
          "Document and service scope",
          [
            [
              "Draft status",
              "This structured draft has not undergone formal legal review and is not a complete approved agreement. Operator, effective date and contact details: [PENDING / LEGAL REVIEW]."
            ],
            [
              "Current content",
              "The website provides public pet-service search and Guardian product information. Transactions, subscriptions, Online accounts, bookings and lost-pet reporting are unavailable. Future features do not promise dates, prices or outcomes."
            ]
          ]
        ],
        [
          "Content and rights",
          [
            [
              "Intellectual property and permissions",
              "Ownership and permitted use of brands, code, photos and text must follow actual licenses. Third-party assets and trademarks: [PENDING / LEGAL REVIEW]. This draft grants no unverified commercial rights."
            ],
            [
              "Use boundaries",
              "Do not present product information as a formal partnership, medical advice or an accepted report. Full prohibited-use rules and procedures: [LEGAL REVIEW PENDING]."
            ],
            [
              "External services",
              "Search includes government open data and official public notices, with source and edition shown on result cards. Data released under Open Government Data License 1.0 follows that license; other notices follow their source terms. Registration / permits do not guarantee all legal compliance or government endorsement. Confirm current services and care availability with providers. Store downloads are currently unavailable."
            ]
          ]
        ],
        [
          "Responsibility and changes",
          [
            [
              "Information and professional boundaries",
              "Product information is not diagnosis or treatment. Lawful terms for updates, availability and liability: [LEGAL REVIEW PENDING]. This draft does not exclude statutory rights."
            ],
            [
              "Disputes and applicable rules",
              "Applicable law, jurisdiction, consumer rights and dispute procedures: [PENDING / LEGAL REVIEW]."
            ],
            [
              "Updates and notices",
              "Revision procedures, material-change notices and retention of official versions: [PENDING / LEGAL REVIEW]. Paid or account services require applicable terms before opening."
            ]
          ]
        ]
      ],
      "faq": []
    }
  }
}
