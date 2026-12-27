import type { AppLang } from '../types';

export interface Translations {
  brand: string;
  navHome: string;
  navMovies: string;
  navSeries: string;
  navAnime: string;
  navGenres: string;
  navMyList: string;
  navLiked: string;
  navHistory: string;
  search: string;
  searchPlaceholder: string;
  suggestions: string;
  clear: string;
  close: string;
  playNow: string;
  watchTrailer: string;
  hideTrailer: string;
  moreInfo: string;
  myList: string;
  inMyList: string;
  surpriseMe: string;
  top10: string;
  continueWatching: string;
  seeAll: string;
  movies: string;
  series: string;
  anime: string;
  results: string;
  noResults: string;
  loadMore: string;
  loading: string;
  story: string;
  genres: string;
  creator: string;
  studio: string;
  network: string;
  director: string;
  cast: string;
  episodes: string;
  season: string;
  recommendations: string;
  servers: string;
  directServer: string;
  embedServer: string;
  trailerServer: string;
  resumedToast: string;
  backToTop: string;
  switchProfile: string;
  addProfile: string;
  profileName: string;
  create: string;
  accentTheme: string;
  language: string;
  emptyMyList: string;
  emptyLiked: string;
  emptyHistory: string;
  clearHistory: string;
  stoppedAt: string;
  openSource: string;
  footerText: string;
  retry: string;
  sortLabel: string;
  movieTag: string;
  seriesTag: string;
  animeTag: string;
  officialSite: string;
}

const AR: Translations = {
  brand: 'WATAN TV',
  navHome: 'الرئيسية',
  navMovies: 'أفلام',
  navSeries: 'مسلسلات',
  navAnime: 'أنمي',
  navGenres: 'التصنيفات',
  navMyList: 'قائمتي',
  navLiked: 'المفضلة',
  navHistory: 'السجل',
  search: 'بحث',
  searchPlaceholder: 'ابحث عن فيلم أو مسلسل أو أنمي... (مثل: Attack on Titan أو Sherlock)',
  suggestions: 'عمليات بحث شائعة',
  clear: 'مسح',
  close: 'إغلاق',
  playNow: 'تشغيل الآن',
  watchTrailer: 'العرض التشويقي',
  hideTrailer: 'إخفاء العرض',
  moreInfo: 'التفاصيل',
  myList: 'قائمتي',
  inMyList: 'في قائمتي',
  surpriseMe: 'فاجئني',
  top10: 'أفضل 10 أعمال اليوم',
  continueWatching: 'أكمل المشاهدة',
  seeAll: 'عرض الكل',
  movies: 'أفلام',
  series: 'مسلسلات',
  anime: 'أنمي',
  results: 'نتيجة',
  noResults: 'لا توجد نتائج مطابقة',
  loadMore: 'تحميل المزيد',
  loading: 'جاري التحميل...',
  story: 'القصة',
  genres: 'التصنيف',
  creator: 'المؤلف / المنتج',
  studio: 'الاستوديو',
  network: 'الشبكة المنتجة',
  director: 'المخرج',
  cast: 'طاقم العمل والشخصيات',
  episodes: 'دليل الحلقات',
  season: 'الموسم',
  recommendations: 'أعمال مشابهة قد تعجبك',
  servers: 'السيرفرات',
  directServer: 'سيرفر 1 · بث مباشر',
  embedServer: 'سيرفر 2 · مشغل الأرشيف',
  trailerServer: 'العرض الرسمي',
  resumedToast: 'تم الاستكمال من آخر مشاهدة',
  backToTop: 'للأعلى',
  switchProfile: 'تبديل الملف الشخصي',
  addProfile: 'إضافة ملف',
  profileName: 'اسم الملف',
  create: 'إنشاء',
  accentTheme: 'لون الواجهة',
  language: 'اللغة',
  emptyMyList: 'قائمتك فارغة حالياً — اضغط على «+» في أي عمل لحفظه هنا.',
  emptyLiked: 'لم تقم بالإعجاب بأي عمل بعد — اضغط على رمز القلب لإضافته هنا.',
  emptyHistory: 'سجل المشاهدة فارغ حالياً.',
  clearHistory: 'مسح السجل',
  stoppedAt: 'توقفت عند',
  openSource: 'فتح المصدر الأصلي',
  footerText: 'بث الأفلام المفتوحة من Internet Archive · بيانات المسلسلات من TVMaze · بيانات وعروض الأنمي من AniList',
  retry: 'إعادة المحاولة',
  sortLabel: 'الترتيب:',
  movieTag: 'فيلم متاح للبث المباشر',
  seriesTag: 'مسلسل عالمي',
  animeTag: 'أنمي',
  officialSite: 'الموقع الرسمي',
};

const EN: Translations = {
  brand: 'WATAN TV',
  navHome: 'Home',
  navMovies: 'Movies',
  navSeries: 'Series',
  navAnime: 'Anime',
  navGenres: 'Genres',
  navMyList: 'My List',
  navLiked: 'Liked',
  navHistory: 'History',
  search: 'Search',
  searchPlaceholder: 'Search movies, TV series, or anime... (e.g. Attack on Titan, Sherlock)',
  suggestions: 'Popular searches',
  clear: 'Clear',
  close: 'Close',
  playNow: 'Play Now',
  watchTrailer: 'Official Trailer',
  hideTrailer: 'Hide Trailer',
  moreInfo: 'More Info',
  myList: 'My List',
  inMyList: 'In My List',
  surpriseMe: 'Surprise Me',
  top10: 'Top 10 Today',
  continueWatching: 'Continue Watching',
  seeAll: 'See All',
  movies: 'Movies',
  series: 'TV Series',
  anime: 'Anime',
  results: 'results',
  noResults: 'No matching results found',
  loadMore: 'Load More',
  loading: 'Loading...',
  story: 'Synopsis',
  genres: 'Genres',
  creator: 'Creator',
  studio: 'Studio',
  network: 'Network',
  director: 'Director',
  cast: 'Cast & Characters',
  episodes: 'Episodes',
  season: 'Season',
  recommendations: 'More Like This',
  servers: 'Servers',
  directServer: 'Server 1 · Direct HD',
  embedServer: 'Server 2 · Archive Embed',
  trailerServer: 'Official Trailer',
  resumedToast: 'Resumed from last watched',
  backToTop: 'Back to top',
  switchProfile: 'Switch Profile',
  addProfile: 'Add Profile',
  profileName: 'Profile name',
  create: 'Create',
  accentTheme: 'Accent Color',
  language: 'Language',
  emptyMyList: 'Your list is empty — tap + on any title to save it here.',
  emptyLiked: 'No liked titles yet — tap the heart icon on any title.',
  emptyHistory: 'No watch history yet.',
  clearHistory: 'Clear History',
  stoppedAt: 'Stopped at',
  openSource: 'Open Original Source',
  footerText: 'Free Movies via Internet Archive · TV Series via TVMaze · Anime & Trailers via AniList',
  retry: 'Retry',
  sortLabel: 'Sort:',
  movieTag: 'Free Full Movie',
  seriesTag: 'TV Series',
  animeTag: 'Anime',
  officialSite: 'Official Site',
};

export function getTranslations(lang: AppLang): Translations {
  return lang === 'en' ? EN : AR;
}
