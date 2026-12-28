export interface ServiceCategoryItem {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  categorySlug: string;
  name: string;
  slug: string;
  description: string;
  durationMin: number;
  priceUzs: number;
  isPopular: boolean;
  sortOrder: number;
  includes: string[];
}

export interface BarberPortfolioItem {
  id: string;
  imageUrl: string;
  caption: string;
  sortOrder: number;
}

export interface BarberServiceOverride {
  priceUzs?: number;
  durationMin?: number;
}

export interface BarberItem {
  id: string;
  slug: string;
  name: string;
  grade: string;
  experienceYears: number;
  rating: number;
  reviewsCount: number;
  bio: string;
  approach: string;
  specialties: string[];
  avatarUrl: string;
  nextSlotLabel: string;
  nextSlotDate: string;
  nextSlotTime: string;
  weeklyDayOff: number;
  sortOrder: number;
  isActive: boolean;
  serviceIds: string[];
  serviceOverrides?: Record<string, BarberServiceOverride>;
  portfolio: BarberPortfolioItem[];
}

export interface ReviewItem {
  id: string;
  barberId: string;
  barberName: string;
  barberSlug: string;
  clientName: string;
  serviceName: string;
  rating: number;
  comment: string;
  dateLabel: string;
  adminReply?: string;
}

export interface ShopInfo {
  name: string;
  tagline: string;
  city: string;
  address: string;
  landmark: string;
  phone: string;
  phoneHref: string;
  workingHours: string;
  coordinates: string;
  lat: number;
  lng: number;
  telegramBotUsername: string;
  telegramUrl: string;
  googleMapsUrl: string;
  yandexMapsUrl: string;
  rating: number;
  haircutsCount: string;
}

const BOT_USERNAME =
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "noir_atelier_bot";

export const SHOP_INFO: ShopInfo = {
  name: "NOIR ATELIER",
  tagline: "Ателье мужской стрижки и бритья в Ташкенте",
  city: "Ташкент",
  address: "ул. Тараса Шевченко, 24",
  landmark: "ориентир — парк им. Алишера Навои",
  phone: "+998 71 200 45 67",
  phoneHref: "tel:+998712004567",
  workingHours: "Ежедневно, 10:00 — 22:00",
  coordinates: "41.3046° N, 69.2797° E",
  lat: 41.3046,
  lng: 69.2797,
  telegramBotUsername: BOT_USERNAME,
  telegramUrl: `https://t.me/${BOT_USERNAME}`,
  googleMapsUrl: "https://maps.google.com/?q=41.3046,69.2797",
  yandexMapsUrl: "https://yandex.uz/maps/?pt=69.2797,41.3046&z=16&l=map",
  rating: 4.98,
  haircutsCount: "12 400+",
};

export const SERVICE_CATEGORIES: ServiceCategoryItem[] = [
  { id: "cat-hair", name: "Стрижки", slug: "haircuts", sortOrder: 1 },
  {
    id: "cat-beard",
    name: "Борода и бритьё",
    slug: "beard-shave",
    sortOrder: 2,
  },
  { id: "cat-combo", name: "Комплексы", slug: "complex", sortOrder: 3 },
  {
    id: "cat-care",
    name: "Уход и стайлинг",
    slug: "care-styling",
    sortOrder: 4,
  },
];

export const SERVICES: ServiceItem[] = [
  {
    id: "srv-signature-cut",
    categoryId: "cat-hair",
    categorySlug: "haircuts",
    name: "Фирменная стрижка",
    slug: "signature-cut",
    description:
      "Архитектурный подбор формы под геометрию лица, тип и направление роста волос. Работа ножницами и машинкой без спешки.",
    durationMin: 60,
    priceUzs: 220000,
    isPopular: true,
    sortOrder: 1,
    includes: [
      "Персональная консультация по форме",
      "Мытьё головы и массаж кожи",
      "Стрижка ножницами и fade-доработка",
      "Финальный стайлинг и рекомендации",
    ],
  },
  {
    id: "srv-skin-fade",
    categoryId: "cat-hair",
    categorySlug: "haircuts",
    name: "Skin Fade & Текстура",
    slug: "skin-fade",
    description:
      "Безупречный плавный переход от нуля с шейвером, чёткий контур и лёгкая текстура на топ-зоне.",
    durationMin: 50,
    priceUzs: 190000,
    isPopular: true,
    sortOrder: 2,
    includes: [
      "Разметка переходов под форму черепа",
      "Плавный fade с шейвером",
      "Мытьё и проработка текстуры",
      "Укладка матовой глиной",
    ],
  },
  {
    id: "srv-executive-combo",
    categoryId: "cat-combo",
    categorySlug: "complex",
    name: "Комплекс «Ателье»",
    slug: "atelier-complex",
    description:
      "Главный ритуал пространства: фирменная стрижка, моделирование бороды горячим полотенцем и уход за лицом.",
    durationMin: 105,
    priceUzs: 360000,
    isPopular: true,
    sortOrder: 3,
    includes: [
      "Фирменная мужская стрижка",
      "Моделирование бороды с распариванием",
      "Контур опасной бритвой",
      "Питательная маска и премиальный стайлинг",
    ],
  },
  {
    id: "srv-beard-sculpt",
    categoryId: "cat-beard",
    categorySlug: "beard-shave",
    name: "Моделирование бороды",
    slug: "beard-sculpt",
    description:
      "Чёткая геометрия бороды, выравнивание плотности и безупречная окантовка опасным лезвием с распариванием.",
    durationMin: 40,
    priceUzs: 140000,
    isPopular: true,
    sortOrder: 4,
    includes: [
      "Подбор линии щёк и шеи",
      "Горячий компресс с эфирным маслом",
      "Бритьё контура опасной бритвой",
      "Охлаждающий бальзам и масло для бороды",
    ],
  },
  {
    id: "srv-royal-shave",
    categoryId: "cat-beard",
    categorySlug: "beard-shave",
    name: "Королевское бритьё",
    slug: "royal-shave",
    description:
      "Классический ритуал влажного бритья опасной бритвой в два прохода с горячими и холодными полотенцами.",
    durationMin: 45,
    priceUzs: 170000,
    isPopular: true,
    sortOrder: 5,
    includes: [
      "Распаривание и пре-шейв масло",
      "Плотная пена и два прохода бритвой",
      "Холодный компресс для тонуса",
      "Успокаивающий крем без спирта",
    ],
  },
  {
    id: "srv-black-mask",
    categoryId: "cat-care",
    categorySlug: "care-styling",
    name: "Уход за лицом & Детокс",
    slug: "face-detox",
    description:
      "Глубокое очищение кожи, паровая подготовка, угольная маска и увлажняющий финиш для свежего вида.",
    durationMin: 40,
    priceUzs: 160000,
    isPopular: true,
    sortOrder: 6,
    includes: [
      "Очищение и лёгкий пилинг",
      "Распаривание горячим полотенцем",
      "Очищающая угольная маска",
      "Тонизирующий крем и массаж",
    ],
  },
  {
    id: "srv-scissor-cut",
    categoryId: "cat-hair",
    categorySlug: "haircuts",
    name: "Стрижка удлинённых волос",
    slug: "long-scissor-cut",
    description:
      "Работа исключительно ножницами для сохранения естественного объёма и пластичной формы на среднюю и длинную длину.",
    durationMin: 70,
    priceUzs: 250000,
    isPopular: false,
    sortOrder: 7,
    includes: [
      "Оценка направления роста и текстуры",
      "Точная геометрия ножницами",
      "Питательный уход для длины",
      "Сушка диффузором и лёгкая фиксация",
    ],
  },
  {
    id: "srv-buzz-cut",
    categoryId: "cat-hair",
    categorySlug: "haircuts",
    name: "Buzz Cut & Контур",
    slug: "buzz-cut",
    description:
      "Минималистичная стрижка одной или двумя насадками с выверенным контуром висков и затылка.",
    durationMin: 30,
    priceUzs: 120000,
    isPopular: false,
    sortOrder: 8,
    includes: [
      "Ровная работа машинкой",
      "Окантовка шейвером",
      "Мытьё головы",
    ],
  },
  {
    id: "srv-camo-beard",
    categoryId: "cat-beard",
    categorySlug: "beard-shave",
    name: "Тонирование бороды",
    slug: "beard-camo",
    description:
      "Деликатный камуфляж седины и выравнивание плотности оттенка с максимально естественным результатом.",
    durationMin: 35,
    priceUzs: 150000,
    isPopular: false,
    sortOrder: 9,
    includes: [
      "Подбор натурального тона",
      "Аккуратное нанесение без окрашивания кожи",
      "Смывание и кондиционер",
    ],
  },
  {
    id: "srv-express-combo",
    categoryId: "cat-combo",
    categorySlug: "complex",
    name: "Стрижка + Борода",
    slug: "cut-and-beard",
    description:
      "Сбалансированный дуэт: классическая или современная стрижка вместе с аккуратным оформлением бороды.",
    durationMin: 85,
    priceUzs: 310000,
    isPopular: false,
    sortOrder: 10,
    includes: [
      "Мужская стрижка под форму",
      "Оформление бороды и контуров",
      "Мытьё головы и укладка",
    ],
  },
  {
    id: "srv-grey-camo",
    categoryId: "cat-care",
    categorySlug: "care-styling",
    name: "Камуфляж седины (волосы)",
    slug: "hair-camo",
    description:
      "Мягкое приглушение седины без эффекта окрашивания и резкой границы при отрастании.",
    durationMin: 35,
    priceUzs: 180000,
    isPopular: false,
    sortOrder: 11,
    includes: [
      "Диагностика оттенка",
      "Безаммиачное тонирование",
      "Увлажняющий финиш",
    ],
  },
  {
    id: "srv-event-styling",
    categoryId: "cat-care",
    categorySlug: "care-styling",
    name: "Укладка на событие",
    slug: "event-styling",
    description:
      "Быстрая подготовка к деловой встрече, съёмке или вечернему выходу: мытьё, окантовка и стойкая укладка.",
    durationMin: 30,
    priceUzs: 100000,
    isPopular: false,
    sortOrder: 12,
    includes: [
      "Мытьё с тонизирующим шампунем",
      "Освежение контуров",
      "Стойкий премиальный стайлинг",
    ],
  },
];

export const BARBERS: BarberItem[] = [
  {
    id: "brb-timur",
    slug: "timur-karimov",
    name: "Тимур Каримов",
    grade: "Art Director",
    experienceYears: 11,
    rating: 5.0,
    reviewsCount: 184,
    bio: "Основатель NOIR ATELIER и преподаватель мужской геометрии стрижки. Специализируется на строгих силуэтах, которые держат форму даже спустя три недели.",
    approach:
      "Начинаю с анализа костной структуры и привычек укладки. Хорошая стрижка должна выглядеть собранно утром без десяти минут у зеркала.",
    specialties: ["Архитектура волос", "Удлинённые формы", "Опасная бритва"],
    avatarUrl: "/images/barber-timur.jpg",
    nextSlotLabel: "Сегодня, 16:30",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "16:30",
    weeklyDayOff: 1,
    sortOrder: 1,
    isActive: true,
    serviceIds: [
      "srv-signature-cut",
      "srv-executive-combo",
      "srv-scissor-cut",
      "srv-beard-sculpt",
      "srv-royal-shave",
      "srv-express-combo",
    ],
    serviceOverrides: {
      "srv-signature-cut": { priceUzs: 250000 },
      "srv-executive-combo": { priceUzs: 390000 },
    },
    portfolio: [
      {
        id: "pf-t1",
        imageUrl: "/images/hero-atelier.jpg",
        caption: "Авторская геометрия в основном зале NOIR ATELIER",
        sortOrder: 1,
      },
      {
        id: "pf-t2",
        imageUrl: "/images/craft-tools.jpg",
        caption: "Японская сталь и индивидуальная подготовка инструмента",
        sortOrder: 2,
      },
      {
        id: "pf-t3",
        imageUrl: "/images/atmosphere-lounge.jpg",
        caption: "Приватная атмосфера для неспешной консультации",
        sortOrder: 3,
      },
      {
        id: "pf-t4",
        imageUrl: "/images/barber-timur.jpg",
        caption: "Тимур Каримов — контроль линии и силуэта",
        sortOrder: 4,
      },
    ],
  },
  {
    id: "brb-ruslan",
    slug: "ruslan-alimov",
    name: "Руслан Алимов",
    grade: "Top Barber",
    experienceYears: 8,
    rating: 4.97,
    reviewsCount: 142,
    bio: "Мастер безупречного skin fade и плотной архитектуры бороды. Проходил интенсивы в Алматы и Стамбуле.",
    approach:
      "Максимальная чистота переходов и внимание к симметрии на каждом сантиметре. Всегда показываю, как легко поддерживать контур дома.",
    specialties: ["Skin Fade", "Чёткая борода", "Камуфляж"],
    avatarUrl: "/images/barber-ruslan.jpg",
    nextSlotLabel: "Сегодня, 17:00",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "17:00",
    weeklyDayOff: 2,
    sortOrder: 2,
    isActive: true,
    serviceIds: [
      "srv-signature-cut",
      "srv-skin-fade",
      "srv-beard-sculpt",
      "srv-camo-beard",
      "srv-express-combo",
      "srv-buzz-cut",
    ],
    portfolio: [
      {
        id: "pf-r1",
        imageUrl: "/images/craft-tools.jpg",
        caption: "Точность деталей и чистый контур fade",
        sortOrder: 1,
      },
      {
        id: "pf-r2",
        imageUrl: "/images/barber-ruslan.jpg",
        caption: "Руслан Алимов — работа над симметрией переходов",
        sortOrder: 2,
      },
      {
        id: "pf-r3",
        imageUrl: "/images/hero-atelier.jpg",
        caption: "Свет и зеркала для контроля идеального градиента",
        sortOrder: 3,
      },
    ],
  },
  {
    id: "brb-aziz",
    slug: "aziz-rahimov",
    name: "Азиз Рахимов",
    grade: "Senior Barber",
    experienceYears: 6,
    rating: 4.96,
    reviewsCount: 118,
    bio: "Отвечает за современные текстурные формы, crop и расслабленную европейскую классику без тяжёлого стайлинга.",
    approach:
      "Ценю естественное движение волос. Подбираю текстуру так, чтобы образ органично работал и в офисе, и на вечерней встрече.",
    specialties: ["Textured Crop", "Modern Classic", "Уход за лицом"],
    avatarUrl: "/images/barber-aziz.jpg",
    nextSlotLabel: "Сегодня, 18:30",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "18:30",
    weeklyDayOff: 3,
    sortOrder: 3,
    isActive: true,
    serviceIds: [
      "srv-signature-cut",
      "srv-skin-fade",
      "srv-black-mask",
      "srv-event-styling",
      "srv-express-combo",
      "srv-grey-camo",
    ],
    portfolio: [
      {
        id: "pf-a1",
        imageUrl: "/images/atmosphere-lounge.jpg",
        caption: "Спокойный ритм и персональный сервис в ателье",
        sortOrder: 1,
      },
      {
        id: "pf-a2",
        imageUrl: "/images/barber-aziz.jpg",
        caption: "Азиз Рахимов — современные текстурные формы",
        sortOrder: 2,
      },
      {
        id: "pf-a3",
        imageUrl: "/images/craft-tools.jpg",
        caption: "Лёгкий стайлинг и забота о структуре волос",
        sortOrder: 3,
      },
    ],
  },
  {
    id: "brb-dmitry",
    slug: "dmitry-volkov",
    name: "Дмитрий Волков",
    grade: "Master Barber",
    experienceYears: 10,
    rating: 4.99,
    reviewsCount: 165,
    bio: "Эксперт по классическому влажному бритью, бородам сложной густоты и деловым стрижкам slick back и side part.",
    approach:
      "Традиция и тишина. Визит в кресло — это 60 минут, когда можно выдохнуть, получить идеальный сервис и выйти полностью собранным.",
    specialties: ["Королевское бритьё", "Классика", "Борода"],
    avatarUrl: "/images/barber-dmitry.jpg",
    nextSlotLabel: "Завтра, 11:00",
    nextSlotDate: "2026-12-27",
    nextSlotTime: "11:00",
    weeklyDayOff: 0,
    sortOrder: 4,
    isActive: true,
    serviceIds: [
      "srv-signature-cut",
      "srv-executive-combo",
      "srv-beard-sculpt",
      "srv-royal-shave",
      "srv-camo-beard",
      "srv-grey-camo",
    ],
    portfolio: [
      {
        id: "pf-d1",
        imageUrl: "/images/hero-atelier.jpg",
        caption: "Классический ритуал влажного бритья и ухода",
        sortOrder: 1,
      },
      {
        id: "pf-d2",
        imageUrl: "/images/barber-dmitry.jpg",
        caption: "Дмитрий Волков — экспертиза классических форм",
        sortOrder: 2,
      },
      {
        id: "pf-d3",
        imageUrl: "/images/atmosphere-lounge.jpg",
        caption: "Комфорт и тишина перед деловым днём",
        sortOrder: 3,
      },
    ],
  },
];

export const REVIEWS: ReviewItem[] = [
  {
    id: "rev-1",
    barberId: "brb-timur",
    barberName: "Тимур Каримов",
    barberSlug: "timur-karimov",
    clientName: "Санжар М.",
    serviceName: "Комплекс «Ателье»",
    rating: 5,
    comment:
      "Лучший сервис в Ташкенте. Тимур выстроил форму так, что спустя три недели стрижка ложится сама. Отдельное удовольствие — свет, тишина и эспрессо.",
    dateLabel: "19 декабря 2026",
  },
  {
    id: "rev-2",
    barberId: "brb-ruslan",
    barberName: "Руслан Алимов",
    barberSlug: "ruslan-alimov",
    clientName: "Фаррух А.",
    serviceName: "Skin Fade & Текстура",
    rating: 5,
    comment:
      "Хожу только к Руслану за fade. Переход идеально плавный без единой жёсткой линии, борода ровная. Очень удобно записываться и получать напоминания в Telegram.",
    dateLabel: "15 декабря 2026",
  },
  {
    id: "rev-3",
    barberId: "brb-dmitry",
    barberName: "Дмитрий Волков",
    barberSlug: "dmitry-volkov",
    clientName: "Александр К.",
    serviceName: "Королевское бритьё",
    rating: 5,
    comment:
      "Впервые попробовал влажное бритьё опасной бритвой у Дмитрия — ноль раздражения, идеальное распаривание и настоящая культура работы. Вернусь обязательно.",
    dateLabel: "11 декабря 2026",
  },
  {
    id: "rev-4",
    barberId: "brb-aziz",
    barberName: "Азиз Рахимов",
    barberSlug: "aziz-rahimov",
    clientName: "Жасур Т.",
    serviceName: "Фирменная стрижка",
    rating: 5,
    comment:
      "Азиз с первого раза понял, что мне нужно, и отговорил от формы, которая не подошла бы под рост волос. Интерьер — чистый кайф, как закрытый клуб.",
    dateLabel: "6 декабря 2026",
  },
  {
    id: "rev-5",
    barberId: "brb-timur",
    barberName: "Тимур Каримов",
    barberSlug: "timur-karimov",
    clientName: "Даниёр Б.",
    serviceName: "Стрижка удлинённых волос",
    rating: 5,
    comment:
      "Наконец-то нашёл место, где не боятся работать ножницами на среднюю длину. Аккуратно, вдумчиво и точно по времени без ожидания.",
    dateLabel: "2 декабря 2026",
  },
];

export const LANDING_STATS = [
  { label: "Средний рейтинг", value: "4.98" },
  { label: "Выполнено стрижек", value: "12 400+" },
  { label: "Ведущих мастеров", value: "04" },
  { label: "Двойных записей", value: "00" },
];

export interface BarberServiceTerms {
  priceUzs: number;
  durationMin: number;
  isCustomPrice: boolean;
}

export function getBarberServiceTerms(
  barber: BarberItem,
  service: ServiceItem
): BarberServiceTerms {
  const override = barber.serviceOverrides?.[service.id];
  const priceUzs = override?.priceUzs ?? service.priceUzs;
  const durationMin = override?.durationMin ?? service.durationMin;
  return {
    priceUzs,
    durationMin,
    isCustomPrice: override?.priceUzs !== undefined && override.priceUzs !== service.priceUzs,
  };
}

export function getBarberBySlugOrId(
  value: string | null | undefined
): BarberItem | undefined {
  if (!value) return undefined;
  return BARBERS.find(
    (barber) => barber.isActive && (barber.slug === value || barber.id === value)
  );
}

export function getServiceBySlugOrId(
  value: string | null | undefined
): ServiceItem | undefined {
  if (!value) return undefined;
  return SERVICES.find(
    (service) => service.slug === value || service.id === value
  );
}

export function getReviewsByBarberId(barberId: string): ReviewItem[] {
  return REVIEWS.filter((review) => review.barberId === barberId);
}
