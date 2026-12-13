/*
  МЕДИА-МАНИФЕСТ
  Подписи и порядок медиа. Список файлов при запуске через локальный сервер
  определяется автоматически по содержимому папок assets/gallery и assets/videos.
  Для статического хостинга обновите этот файл скриптом update-media.py.
*/
window.GUT_MEDIA_LIBRARY = {
  photos: [
    { file: "01-diagnostics.jpg", title: "Точная диагностика", alt: "Мастер за диагностикой электронной платы", code: "01 / WORKSHOP" },
    { file: "02-workbench.jpg", title: "Порядок в деталях", alt: "Организованное рабочее место с инструментами", code: "02 / BENCH" },
    { file: "03-soldering.jpg", title: "Точность до миллиметра", alt: "Пайка электронных компонентов", code: "03 / SOLDERING" },
    { file: "04-electrician.jpg", title: "Электрика и проводка", alt: "Электрик проверяет проводку", code: "04 / ELECTRICS" },
    { file: "05-washer.jpg", title: "Чистота после ремонта", alt: "Стиральная машина после обслуживания", code: "05 / APPLIANCE" },
    { file: "06-coffee.jpg", title: "Техника снова работает", alt: "Кофемашина после ремонта", code: "06 / APPLIANCE" },
    { file: "07-laundry.jpg", title: "Чистое бельё после теста", alt: "Прачечная после обслуживания техники", code: "07 / LAUNDRY" },
    { file: "08-fridge.jpg", title: "Холодильники в работе", alt: "Холодильник в работе после ремонта", code: "08 / COOLING" },
    { file: "09-microwave.jpg", title: "Микроволновки на проверке", alt: "Микроволновая печь после проверки", code: "09 / APPLIANCE" },
    { file: "10-owner.jpg", title: "Наш мастер", alt: "Мастер сервисного центра «Гут Сервис»", code: "10 / TEAM" }
  ],
  videos: [
    { file: "01-diagnostics.mp4", title: "Точная диагностика", alt: "Видео диагностики электронной платы", code: "01 / WORKSHOP", poster: "assets/gallery/01-diagnostics.jpg" },
    { file: "02-workbench.mp4", title: "Порядок в деталях", alt: "Видео рабочего места с инструментами", code: "02 / BENCH", poster: "assets/gallery/02-workbench.jpg" },
    { file: "04-electrician.mp4", title: "Электрика и проводка", alt: "Видео проверки электрики", code: "03 / ELECTRICS", poster: "assets/gallery/04-electrician.jpg" }
  ]
};
