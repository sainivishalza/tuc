/** Privacy and terms, kept to what the site really does. When a form, cookie or outside service changes, change the words here too. */
import type { Locale } from "@/lib/i18n";
import { LEGAL_AR, LEGAL_HI, OPTIONAL_FEATURES } from "@/lib/legalMore";

export interface LegalPage {
  title: string;
  intro: string;
  updated: string;
  sections: { heading: string; points: string[] }[];
}

const PAGES: Record<Locale, { privacy: LegalPage; terms: LegalPage }> = {
  hi: LEGAL_HI,
  ar: LEGAL_AR,
  en: {
    privacy: {
      title: "Privacy Policy",
      intro: "What The Unique Choice collects through this website, why, and how to ask us to change or delete it.",
      updated: "Last updated: 27 December 2026",
      sections: [
        { heading: "What you give us", points: [
          "Quote and sourcing requests: your name, email, WhatsApp number if you add it, and what you tell us about the product, quantity, budget, destination and timeline, with any photos or files.",
          "Client accounts: your name, email, and company and phone if you add them. You sign in by an emailed link; we do not keep a password for you.",
          "Suppliers: company and contact details, address, product details, photos and documents such as a business licence. Once we approve a supplier, the company name, address, description, photos, documents and products can appear on this website. The email and phone number are not shown there.",
          "Reviews, newsletter sign-ups and messages you send us by email, WhatsApp, Facebook or Instagram. The email address on a review is not published.",
        ] },
        { heading: "What the site records by itself", points: [
          "Which pages and buttons are used, the page you came from, and a random number for that visit. It is not linked to your name.",
          "Words typed in the product search, without who typed them.",
          "Your internet (IP) address, to limit repeated form, login and tracking attempts.",
          "Errors on the site, with email addresses removed.",
        ] },
        { heading: "Cookies and browser storage", points: [
          "A sign-in cookie for up to 30 days if you use the client or supplier portal.",
          "A referral cookie for 30 days if you arrive through a client's referral link.",
          "Your chosen currency and saved products stay in your own browser.",
          "We do not use advertising cookies.",
        ] },
        { heading: "Why we use it", points: [
          "To answer you, prepare quotes, arrange orders, inspection and shipping, and keep records of that work.",
          "To protect the site from abuse and improve it.",
          "To send the newsletter or offers. Every campaign email has an unsubscribe link.",
        ] },
        { heading: "Who else handles it", points: [
          "Services that run the site for us: Hostinger (hosting), Supabase (database and files), Resend (email), Plausible (visitor counts without cookies) and Cloudflare (spam check on forms, when it is on).",
          "Factories, inspectors, carriers and customs agents, but only what your order needs.",
          "AI services may be used to translate a request or help our team draft a reply. They then receive the text of that request or message. If you use the chat box, your questions go to an AI service to be answered, and the chat is saved.",
          "We do not sell your details. These companies may store data in other countries.",
        ] },
        { heading: "How long we keep it, and your choices", points: [
          "We keep requests, orders and messages while we work with you and afterwards as business records, until they are no longer needed or you ask us to delete them.",
          "You can ask what we hold about you, and ask us to correct or delete it. In the client portal you can download it and ask for deletion yourself. We may have to keep some order records where the law requires it.",
          "Write to hello@theuniquechoice.com from the address you used with us.",
        ] },
      ],
    },
    terms: {
      title: "Terms of Use",
      intro: "The basic rules for using this website. An order has its own written agreement.",
      updated: "Last updated: 27 December 2026",
      sections: [
        { heading: "What we do", points: [
          "The Unique Choice helps businesses find suppliers and products, and can arrange samples, inspection and shipping.",
          "No payment is taken on this website.",
        ] },
        { heading: "Quotes and orders", points: [
          "Sending a request does not commit you to buy, or us to supply.",
          "Prices, delivery times and calculator results on this site are estimates. Only the written quote or agreement for your order counts.",
          "Accepting a quote online tells us you want to go ahead. We then confirm the order details and payment steps with you in writing.",
        ] },
        { heading: "Payments and fraud", points: [
          "Pay only to the account details confirmed in writing for your order. If you receive changed bank details, check with us through a contact shown on this website before you pay.",
        ] },
        { heading: "Suppliers and listings", points: [
          "Suppliers provide their own product and company details. We review a supplier before listing it, but a listing is not a guarantee of a product or a delivery.",
          "Suppliers must send true information, and only photos and documents they have the right to use.",
        ] },
        { heading: "Tracking and tools", points: [
          "Shipment status comes from carriers and our team and can be late or incomplete.",
          "Guides, checklists and calculators are general help, not legal, tax or customs advice.",
        ] },
        { heading: "Fair use", points: [
          "Do not send false requests or reviews, try to open other people's accounts, or overload the site.",
          "We may remove content or close access that breaks these rules.",
          "Our text, logo and design may not be copied without permission.",
        ] },
        { heading: "Changes and contact", points: [
          "We may update this page; the date above shows the latest version. Nothing here removes rights the law gives you.",
          "Questions: hello@theuniquechoice.com",
        ] },
      ],
    },
  },
  zh: {
    privacy: {
      title: "隐私政策",
      intro: "The Unique Choice 通过本网站收集哪些信息、用途是什么，以及如何要求我们更正或删除。",
      updated: "最后更新：2026年12月27日",
      sections: [
        { heading: "您提供给我们的信息", points: [
          "询价和采购需求：您的姓名、邮箱、WhatsApp 号码（如填写），以及您告诉我们的产品、数量、预算、目的地和时间，还有您上传的照片或文件。",
          "客户账户：您的姓名和邮箱，以及您填写的公司和电话。您通过邮件链接登录，我们不保存您的密码。",
          "供应商：公司和联系人信息、地址、产品信息、照片以及营业执照等文件。供应商通过审核后，公司名称、地址、简介、照片、文件和产品可能显示在本网站上；邮箱和电话不会显示。",
          "评价、订阅信息，以及您通过邮件、WhatsApp、Facebook 或 Instagram 发给我们的消息。评价中的邮箱不会公开。",
        ] },
        { heading: "网站自动记录的信息", points: [
          "使用了哪些页面和按钮、您从哪个页面过来，以及本次访问的随机编号。这些信息不与您的姓名关联。",
          "在产品搜索中输入的词语，但不记录是谁输入的。",
          "您的 IP 地址，用于限制重复提交表单、登录和查询。",
          "网站错误信息，其中的邮箱地址会被移除。",
        ] },
        { heading: "Cookie 和浏览器存储", points: [
          "使用客户或供应商门户时，登录 Cookie 最多保留 30 天。",
          "通过客户推荐链接访问时，推荐 Cookie 保留 30 天。",
          "您选择的货币和收藏的产品只保存在您自己的浏览器中。",
          "我们不使用广告 Cookie。",
        ] },
        { heading: "使用目的", points: [
          "回复您、准备报价、安排订单、验货和运输，并保留相关记录。",
          "防止网站被滥用并改进网站。",
          "发送订阅邮件或优惠信息。每封推广邮件都有退订链接。",
        ] },
        { heading: "还有谁会处理这些信息", points: [
          "为我们运行网站的服务商：Hostinger（托管）、Supabase（数据库和文件）、Resend（邮件）、Plausible（不使用 Cookie 的访问统计）和 Cloudflare（启用时用于表单防垃圾验证）。",
          "工厂、验货人员、承运人和报关代理，但仅限您的订单所需的信息。",
          "我们可能使用 AI 服务翻译需求或协助团队起草回复，此时该服务会收到相关需求或消息的文字。如果您使用网站聊天框，您的问题会发送给 AI 服务以生成回答，聊天内容会被保存。",
          "我们不出售您的信息。这些公司可能在其他国家存储数据。",
        ] },
        { heading: "保存时间和您的选择", points: [
          "在合作期间及之后，我们会将需求、订单和消息作为业务记录保存，直到不再需要或您要求删除。",
          "您可以询问我们保存了您的哪些信息，并要求更正或删除。您也可以在客户门户中自行下载并申请删除。法律要求保留的部分订单记录可能需要继续保存。",
          "请用您与我们联系时使用的邮箱写信至 hello@theuniquechoice.com。",
        ] },
      ],
    },
    terms: {
      title: "使用条款",
      intro: "使用本网站的基本规则。每个订单另有书面协议。",
      updated: "最后更新：2026年12月27日",
      sections: [
        { heading: "我们的服务", points: [
          "The Unique Choice 帮助企业寻找供应商和产品，并可安排样品、验货和运输。",
          "本网站不收取任何款项。",
        ] },
        { heading: "报价和订单", points: [
          "提交需求并不代表您必须购买，也不代表我们必须供货。",
          "网站上的价格、交货时间和计算结果均为估算，以您订单的书面报价或协议为准。",
          "在线接受报价表示您希望继续。随后我们会以书面形式与您确认订单细节和付款步骤。",
        ] },
        { heading: "付款和防诈骗", points: [
          "请只向订单书面确认的账户付款。如果收到变更后的银行信息，请在付款前通过本网站显示的联系方式向我们核实。",
        ] },
        { heading: "供应商和产品信息", points: [
          "产品和公司信息由供应商自行提供。我们在展示前会审核供应商，但展示并不构成对产品或交付的保证。",
          "供应商必须提供真实信息，并且只能使用其有权使用的照片和文件。",
        ] },
        { heading: "物流查询和工具", points: [
          "物流状态来自承运人和我们的团队，可能延迟或不完整。",
          "指南、清单和计算器仅供一般参考，不构成法律、税务或海关建议。",
        ] },
        { heading: "合理使用", points: [
          "请勿提交虚假需求或评价、尝试进入他人账户或使网站过载。",
          "对于违反规则的内容或访问，我们可以删除或关闭。",
          "未经许可，不得复制我们的文字、标志和设计。",
        ] },
        { heading: "变更和联系方式", points: [
          "我们可能更新本页面，上方日期为最新版本。本页面不影响法律赋予您的权利。",
          "如有疑问，请联系：hello@theuniquechoice.com",
        ] },
      ],
    },
  },
  ru: {
    privacy: {
      title: "Политика конфиденциальности",
      intro: "Какие данные The Unique Choice собирает через этот сайт, зачем и как попросить их исправить или удалить.",
      updated: "Обновлено: 27 декабря 2026 г.",
      sections: [
        { heading: "Что вы нам сообщаете", points: [
          "Запросы цены и поиска: имя, email, номер WhatsApp, если вы его указали, а также сведения о товаре, количестве, бюджете, стране и сроках, фото и файлы.",
          "Кабинет клиента: имя, email, а также компания и телефон, если вы их указали. Вход выполняется по ссылке из письма; пароль мы не храним.",
          "Поставщики: данные компании и контактного лица, адрес, сведения о товарах, фото и документы, например лицензия. После одобрения на сайте могут появиться название, адрес, описание, фото, документы и товары компании. Email и телефон на сайте не показываются.",
          "Отзывы, подписка на рассылку и сообщения по email, WhatsApp, Facebook или Instagram. Email автора отзыва не публикуется.",
        ] },
        { heading: "Что сайт записывает сам", points: [
          "Какие страницы и кнопки используются, откуда вы пришли, и случайный номер визита. С вашим именем это не связано.",
          "Слова из поиска товаров, без указания, кто их ввёл.",
          "Ваш IP-адрес, чтобы ограничивать повторные отправки форм, входы и запросы отслеживания.",
          "Ошибки сайта; адреса email из них удаляются.",
        ] },
        { heading: "Cookie и хранилище браузера", points: [
          "Cookie входа до 30 дней, если вы пользуетесь кабинетом клиента или поставщика.",
          "Реферальный cookie на 30 дней, если вы пришли по ссылке клиента.",
          "Выбранная валюта и сохранённые товары остаются в вашем браузере.",
          "Рекламные cookie мы не используем.",
        ] },
        { heading: "Зачем это нужно", points: [
          "Чтобы отвечать вам, готовить предложения, организовывать заказы, проверку и доставку и хранить записи об этой работе.",
          "Чтобы защищать сайт от злоупотреблений и улучшать его.",
          "Чтобы отправлять рассылку или предложения. В каждом рекламном письме есть ссылка для отписки.",
        ] },
        { heading: "Кто ещё обрабатывает данные", points: [
          "Сервисы, на которых работает сайт: Hostinger (хостинг), Supabase (база данных и файлы), Resend (почта), Plausible (подсчёт посещений без cookie) и Cloudflare (проверка форм от спама, когда она включена).",
          "Фабрики, инспекторы, перевозчики и таможенные агенты, но только в объёме, нужном для вашего заказа.",
          "Мы можем использовать сервисы ИИ для перевода запроса или подготовки черновика ответа. Тогда они получают текст этого запроса или сообщения. Если вы пишете в чат на сайте, ваши вопросы передаются сервису ИИ для ответа, а переписка сохраняется.",
          "Мы не продаём ваши данные. Эти компании могут хранить данные в других странах.",
        ] },
        { heading: "Срок хранения и ваш выбор", points: [
          "Запросы, заказы и сообщения мы храним во время работы с вами и после неё как деловые записи, пока они нужны или пока вы не попросите их удалить.",
          "Вы можете узнать, какие данные о вас мы храним, и попросить исправить или удалить их. В кабинете клиента можно самостоятельно скачать их и запросить удаление. Часть записей о заказах может храниться дольше, если этого требует закон.",
          "Напишите на hello@theuniquechoice.com с адреса, который вы использовали при обращении к нам.",
        ] },
      ],
    },
    terms: {
      title: "Условия использования",
      intro: "Основные правила пользования сайтом. На каждый заказ заключается отдельное письменное соглашение.",
      updated: "Обновлено: 27 декабря 2026 г.",
      sections: [
        { heading: "Что мы делаем", points: [
          "The Unique Choice помогает бизнесу находить поставщиков и товары и может организовать образцы, проверку и доставку.",
          "Оплата на этом сайте не принимается.",
        ] },
        { heading: "Предложения и заказы", points: [
          "Отправка запроса не обязывает вас покупать, а нас поставлять.",
          "Цены, сроки и результаты калькуляторов на сайте являются оценкой. Действует только письменное предложение или соглашение по вашему заказу.",
          "Принимая предложение онлайн, вы сообщаете, что готовы продолжать. Затем мы письменно подтверждаем детали заказа и порядок оплаты.",
        ] },
        { heading: "Оплата и мошенничество", points: [
          "Платите только по реквизитам, письменно подтверждённым для вашего заказа. Если вы получили изменённые реквизиты, до оплаты свяжитесь с нами по контактам на этом сайте.",
        ] },
        { heading: "Поставщики и товары", points: [
          "Сведения о компании и товарах предоставляют сами поставщики. Мы проверяем поставщика до публикации, но публикация не гарантирует товар или поставку.",
          "Поставщики обязаны давать достоверные сведения и использовать только те фото и документы, на которые имеют право.",
        ] },
        { heading: "Отслеживание и инструменты", points: [
          "Статус доставки поступает от перевозчиков и нашей команды и может быть неполным или запаздывать.",
          "Руководства, списки и калькуляторы дают общую информацию и не являются юридической, налоговой или таможенной консультацией.",
        ] },
        { heading: "Добросовестное использование", points: [
          "Не отправляйте ложные запросы и отзывы, не пытайтесь войти в чужие кабинеты и не перегружайте сайт.",
          "Мы можем удалить материалы или закрыть доступ при нарушении этих правил.",
          "Наши тексты, логотип и дизайн нельзя копировать без разрешения.",
        ] },
        { heading: "Изменения и контакты", points: [
          "Мы можем обновлять эту страницу; дата выше указывает последнюю версию. Эти условия не отменяют прав, данных вам законом.",
          "Вопросы: hello@theuniquechoice.com",
        ] },
      ],
    },
  },
};

/** The part about optional features comes before the last section, which says how to ask us to change or delete data. */
export const LEGAL = Object.fromEntries(
  Object.entries(PAGES).map(([locale, { privacy, terms }]) => [locale, { terms, privacy: { ...privacy, sections: [...privacy.sections.slice(0, -1), OPTIONAL_FEATURES[locale as Locale], ...privacy.sections.slice(-1)] } }]),
) as typeof PAGES;
