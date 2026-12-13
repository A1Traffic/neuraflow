/* ==========================================================================
   ГУТ СЕРВИС — interaction layer
   Vanilla JavaScript, no dependencies, no trackers.
   ========================================================================== */

(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     НАСТРОЙКИ
     PROMO_REVEAL_DELAY — через сколько миллисекунд после захода на сайт
     автоматически раскрывается блок «Горячие предложения». 30 000 = 30 сек.
     ------------------------------------------------------------------------ */
  const PROMO_REVEAL_DELAY = 30000;

  const body = document.body;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const phoneDefault = "+7 ";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const header = $("[data-header]");
  const progressBar = $("[data-scroll-progress]");
  const promo = $("[data-promo]");
  const promoLinks = $$("[data-promo-link]");
  const promoCloseButtons = $$("[data-promo-close]");
  const navLinks = $$("[data-nav-link]");
  const menu = $("[data-mobile-menu]");
  const menuToggle = $("[data-menu-toggle]");
  const menuPanel = menu ? $(".mobile-menu__panel", menu) : null;
  const modal = $("[data-modal]");
  const modalDialog = modal ? $(".modal__dialog", modal) : null;
  const modalOptions = $("[data-modal-options]");
  const modalSuccess = $("[data-form-success]");
  const form = $("[data-request-form]");
  const phoneInput = $("[data-phone-input]");
  const nameInput = $("#field-name");
  const serviceInput = $("[data-service-input]");
  const serviceValue = $("[data-modal-service-value]");
  const successTitle = $("[data-success-title]");
  const successMessage = $("[data-success-message]");
  const submitButton = $("[data-submit-button]");
  const submitLabel = $("[data-submit-label]");
  const socialForm = $("[data-social-form]");
  const socialInput = $("[data-social-input]");
  const socialServiceInput = $("[data-social-service-input]");
  const socialSubmitButton = $("[data-social-submit-button]");
  const socialSubmitLabel = $("[data-social-submit-label]");
  const heroVideo = $("[data-hero-video]");

  const lockState = {
    modal: false,
    menu: false,
  };

  let promoDismissed = false;
  let promoAutoTimer = 0;
  let menuOpen = false;
  let menuLastFocus = null;
  let modalLastFocus = null;
  let formBusy = false;
  let socialBusy = false;

  /* ------------------------------------------------------------------------
     Бесшовная карусель акций.
     На широких экранах трёх карточек недостаточно, чтобы заполнить строку,
     поэтому добавляем визуальные копии. Они не попадают в Tab и озвучку:
     пользователь взаимодействует с первыми тремя карточками.
     ------------------------------------------------------------------------ */
  function expandMarquee() {
    const marquee = $("[data-marquee]");
    if (!marquee) return;

    const track = $(".marquee__track", marquee);
    if (!track) return;

    const groups = $$(".marquee__group", track);
    if (groups.length < 2) return;

    const originals = Array.from(groups[0].children)
      .filter((card) => card.getAttribute("aria-hidden") !== "true");
    if (!originals.length) return;

    const targetWidth = Math.max(window.innerWidth + 220, 1500);
    let safety = 0;

    while (groups[0].scrollWidth < targetWidth && safety < 6) {
      originals.forEach((card) => {
        const clone = card.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        $$("button, a", clone).forEach((control) => {
          control.tabIndex = -1;
        });
        groups[0].append(clone);
      });
      safety += 1;
    }

    const duplicateGroup = groups[0].cloneNode(true);
    duplicateGroup.setAttribute("aria-hidden", "true");
    duplicateGroup.setAttribute("inert", "");
    groups[1].replaceWith(duplicateGroup);
  }

  expandMarquee();

  let marqueeResizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(marqueeResizeTimer);
    marqueeResizeTimer = window.setTimeout(expandMarquee, 220);
  }, { passive: true });

  /* ------------------------------------------------------------------------
     Медиатека: фото и видео из локальных папок
     ------------------------------------------------------------------------ */
  const GALLERY_DIR = "assets/gallery/";
  const VIDEO_DIR = "assets/videos/";
  const IMAGE_EXTENSION = /\.(jpe?g|png|webp|avif|gif)$/i;
  const VIDEO_EXTENSION = /\.(mp4|webm|ogv|mov|m4v)$/i;
  const mediaCollator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });

  function formatIndex(index) {
    return String(index + 1).padStart(2, "0");
  }

  function fileBaseName(filename) {
    return filename.replace(/\.[^.]+$/, "");
  }

  function deriveMediaTitle(filename, fallback) {
    const title = fileBaseName(filename)
      .replace(/^\d+[-_.\s]*/, "")
      .replace(/[-_]+/g, " ")
      .trim();

    if (!title) return fallback;
    return title.charAt(0).toUpperCase() + title.slice(1);
  }

  async function getDirectoryFiles(folder) {
    try {
      const response = await fetch(folder, { cache: "no-store" });
      if (!response.ok) return null;

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("text/html")) return null;

      const markup = await response.text();
      const doc = new DOMParser().parseFromString(markup, "text/html");
      const files = [...doc.querySelectorAll("a[href]")]
        .map((link) => link.getAttribute("href"))
        .map((href) => {
          if (!href || href.startsWith("?") || href.startsWith("/") || href.includes("..")) return null;
          try {
            return decodeURIComponent(href.split("?")[0].split("/").pop());
          } catch {
            return null;
          }
        })
        .filter(Boolean);

      return [...new Set(files)];
    } catch {
      return null;
    }
  }

  function buildPhotoItems(files, declaredPhotos) {
    const metaByFile = new Map(declaredPhotos.map((item) => [item.file, item]));

    return [...new Set(files)]
      .sort((a, b) => mediaCollator.compare(a, b))
      .map((file, index) => {
        const meta = metaByFile.get(file) || {};
        const title = meta.title || deriveMediaTitle(file, "Фото сервиса");
        return {
          file,
          src: `${GALLERY_DIR}${encodeURIComponent(file)}`,
          title,
          alt: meta.alt || `Фотография сервисного центра — ${title}`,
          code: meta.code || `${formatIndex(index)} / PHOTO`
        };
      });
  }

  function buildVideoItems(files, declaredVideos, photos) {
    const metaByFile = new Map(declaredVideos.map((item) => [item.file, item]));
    const photosByBase = new Map(photos.map((photo) => [fileBaseName(photo.file), photo]));

    return [...new Set(files)]
      .sort((a, b) => mediaCollator.compare(a, b))
      .map((file, index) => {
        const meta = metaByFile.get(file) || {};
        const title = meta.title || deriveMediaTitle(file, "Видео сервиса");
        const matchedPhoto = photosByBase.get(fileBaseName(file));

        return {
          file,
          src: `${VIDEO_DIR}${encodeURIComponent(file)}`,
          title,
          alt: meta.alt || `Видео сервисного центра — ${title}`,
          code: meta.code || `${formatIndex(index)} / VIDEO`,
          poster: meta.poster || matchedPhoto?.src || ""
        };
      });
  }

  async function loadMediaLibrary() {
    const manifest = window.GUT_MEDIA_LIBRARY || {};
    const declaredPhotos = Array.isArray(manifest.photos) ? manifest.photos : [];
    const declaredVideos = Array.isArray(manifest.videos) ? manifest.videos : [];

    const [galleryFiles, videoFiles] = await Promise.all([
      getDirectoryFiles(GALLERY_DIR),
      getDirectoryFiles(VIDEO_DIR)
    ]);

    const foundPhotos = (galleryFiles || []).filter((file) => IMAGE_EXTENSION.test(file));
    const foundVideos = (videoFiles || []).filter((file) => VIDEO_EXTENSION.test(file));

    const photoNames = foundPhotos.length
      ? foundPhotos
      : declaredPhotos.map((item) => item.file).filter(Boolean);

    const videoNames = foundVideos.length
      ? foundVideos
      : declaredVideos.map((item) => item.file).filter(Boolean);

    const photos = buildPhotoItems(photoNames, declaredPhotos);
    const videos = buildVideoItems(videoNames, declaredVideos, photos);

    return { photos, videos };
  }

  function initPhotoGallery(photos) {
    const gallery = $("[data-gallery]");
    if (!gallery || !photos.length) return;

    const grid = $("[data-gallery-grid]", gallery);
    const slides = $$(".gallery-slide", gallery);
    const prevButton = $("[data-gallery-prev]", gallery);
    const nextButton = $("[data-gallery-next]", gallery);
    const currentLabel = $("[data-gallery-current]", gallery);
    const totalLabel = $("[data-gallery-total]", gallery);

    if (!grid || !slides.length) return;

    const step = 3;
    const pageCount = Math.max(1, Math.ceil(photos.length / step));
    let currentPage = 0;
    let changing = false;

    if (totalLabel) totalLabel.textContent = String(pageCount).padStart(2, "0");

    if (prevButton) prevButton.hidden = pageCount <= 1;
    if (nextButton) nextButton.hidden = pageCount <= 1;

    slides.forEach((slide) => {
      const image = $("img", slide);
      if (image) image.loading = "eager";
      slide.hidden = false;
    });

    photos.forEach((photo) => {
      const preload = new Image();
      preload.src = photo.src;
    });

    function render(page) {
      const start = page * step;

      slides.forEach((slide, index) => {
        const photo = photos[(start + index) % photos.length];
        const image = $("img", slide);
        const caption = $("figcaption span", slide);
        const code = $("figcaption small", slide);

        if (image) {
          if (image.getAttribute("src") !== photo.src) image.src = photo.src;
          image.alt = photo.alt;
        }
        if (caption) caption.textContent = photo.title;
        if (code) code.textContent = photo.code;
      });

      currentPage = page;
      if (currentLabel) currentLabel.textContent = String(page + 1).padStart(2, "0");
      grid.setAttribute("aria-label", `Фотографии сервисного центра, подборка ${page + 1} из ${pageCount}`);
    }

    function changePage(direction) {
      if (changing) return;

      const nextPage = (currentPage + direction + pageCount) % pageCount;
      changing = true;
      grid.classList.add("is-changing");

      window.setTimeout(() => {
        render(nextPage);
        grid.classList.remove("is-changing");
        changing = false;
      }, reduceMotion ? 0 : 180);
    }

    prevButton?.addEventListener("click", () => changePage(-1));
    nextButton?.addEventListener("click", () => changePage(1));

    grid.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      changePage(event.key === "ArrowRight" ? 1 : -1);
    });

    let swipeStart = null;
    grid.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse") return;
      swipeStart = event.clientX;
    }, { passive: true });

    grid.addEventListener("pointerup", (event) => {
      if (swipeStart === null) return;
      const distance = event.clientX - swipeStart;
      swipeStart = null;
      if (Math.abs(distance) > 38) changePage(distance < 0 ? 1 : -1);
    }, { passive: true });

    render(0);
  }

  function renderVideos(videos) {
    const section = $("[data-video-section]");
    const grid = $("[data-video-grid]");
    const countLabel = $("[data-video-count]");

    if (!section || !grid) return;

    if (!videos.length) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    if (countLabel) countLabel.textContent = `${videos.length} видео`;
    grid.replaceChildren();

    videos.forEach((item) => {
      const card = document.createElement("article");
      card.className = "video-card";
      card.dataset.videoFile = item.file;

      const media = document.createElement("div");
      media.className = "video-card__media";

      const video = document.createElement("video");
      video.src = item.src;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", item.alt);
      if (item.poster) video.poster = item.poster;

      const badge = document.createElement("span");
      badge.className = "video-card__badge";
      badge.textContent = "Видео";

      const playButton = document.createElement("button");
      playButton.type = "button";
      playButton.className = "video-card__play";
      playButton.setAttribute("aria-label", `Воспроизвести: ${item.title}`);
      playButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5-10-6.5Z" fill="currentColor"></path></svg>';

      const body = document.createElement("div");
      body.className = "video-card__body";

      const title = document.createElement("h4");
      title.textContent = item.title;

      const meta = document.createElement("p");
      meta.textContent = item.code;

      body.append(title, meta);
      media.append(video, badge, playButton);
      card.append(media, body);
      grid.append(card);

      function syncPlayState() {
        const isPlaying = !video.paused && !video.ended;
        card.classList.toggle("is-playing", isPlaying);
        playButton.setAttribute("aria-label", isPlaying ? `Пауза: ${item.title}` : `Воспроизвести: ${item.title}`);
      }

      playButton.addEventListener("click", () => {
        if (video.paused) {
          $$("video", grid).forEach((other) => {
            if (other !== video) other.pause();
          });
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });

      video.addEventListener("play", syncPlayState);
      video.addEventListener("pause", syncPlayState);
      video.addEventListener("ended", syncPlayState);
    });
  }

  async function initMedia() {
    const library = await loadMediaLibrary();
    initPhotoGallery(library.photos);
    renderVideos(library.videos);
  }

  initMedia();

  /* ------------------------------------------------------------------------
     Короткие названия услуг в компактной мобильной сетке 3 колонки
     ------------------------------------------------------------------------ */
  const mobileCardsQuery = window.matchMedia("(max-width: 640px)");
  const serviceTitleNodes = $$(".service-card__title");

  serviceTitleNodes.forEach((title) => {
    title.dataset.full = title.textContent.trim();
  });

  function updateServiceTitles() {
    serviceTitleNodes.forEach((title) => {
      const full = title.dataset.full;
      const short = title.dataset.short;
      title.textContent = mobileCardsQuery.matches && short ? short : full;
    });
  }

  updateServiceTitles();
  if (typeof mobileCardsQuery.addEventListener === "function") {
    mobileCardsQuery.addEventListener("change", updateServiceTitles);
  }

  /* ------------------------------------------------------------------------
     Блокировка прокрутки страницы (модалка / меню)
     ------------------------------------------------------------------------ */
  function syncBodyLock() {
    body.classList.toggle("is-locked", lockState.modal || lockState.menu);
  }

  function isVisible(element) {
    return Boolean(
      element &&
      element.isConnected &&
      !element.closest("[inert]") &&
      element.getClientRects().length > 0
    );
  }

  /* ------------------------------------------------------------------------
     Шапка, прогресс чтения и активный пункт меню
     ------------------------------------------------------------------------ */
  const trackedSections = ["services", "about", "contacts"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function updateScrollUI() {
    const scrollTop = window.scrollY || window.pageYOffset;

    if (header) {
      header.classList.toggle("is-scrolled", scrollTop > 18);
    }

    if (progressBar) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(scrollTop / scrollable, 1) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    }

    let current = "";
    const probe = scrollTop + window.innerHeight * 0.38;

    if (promo && promo.classList.contains("is-open")) {
      const promoTop = promo.offsetTop;
      if (probe >= promoTop && probe < promoTop + promo.offsetHeight) {
        current = "promo";
      }
    }

    if (!current) {
      trackedSections.forEach((section) => {
        if (probe >= section.offsetTop && probe < section.offsetTop + section.offsetHeight) {
          current = section.id;
        }
      });
    }

    navLinks.forEach((link) => {
      const active = link.dataset.navLink === current;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  let scrollRaf = 0;
  window.addEventListener("scroll", () => {
    if (scrollRaf) return;
    scrollRaf = window.requestAnimationFrame(() => {
      scrollRaf = 0;
      updateScrollUI();
    });
  }, { passive: true });

  window.addEventListener("resize", updateScrollUI, { passive: true });
  updateScrollUI();

  /* ------------------------------------------------------------------------
     Скролл-ревил и сетка появления
     ------------------------------------------------------------------------ */
  $$("[data-stagger]").forEach((group) => {
    Array.from(group.children).forEach((child, index) => {
      if (!child.style.getPropertyValue("--reveal-delay")) {
        child.style.setProperty("--reveal-delay", `${(index % 4) * 55}ms`);
      }
    });
  });

  const revealElements = $$(".reveal, .reveal-scale");
  const counters = $$("[data-count]");

  function animateCounter(element) {
    if (element.dataset.counted === "true") return;
    element.dataset.counted = "true";

    const target = Number(element.dataset.count);
    if (!Number.isFinite(target)) return;

    if (reduceMotion) {
      element.textContent = String(target);
      return;
    }

    const duration = target >= 50 ? 1600 : 1100;
    const startTime = performance.now();

    function frame(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = String(Math.round(target * eased));

      if (progress < 1) {
        window.requestAnimationFrame(frame);
      } else {
        element.textContent = String(target);
      }
    }

    window.requestAnimationFrame(frame);
  }

  function showReveal(element) {
    element.classList.add("is-visible");

    if (element.classList.contains("stat--feature")) {
      $$("[data-count]", element).forEach(animateCounter);
    }
  }

  function initReveals() {
    if (!("IntersectionObserver" in window) || reduceMotion) {
      revealElements.forEach(showReveal);
      counters.forEach((counter) => {
        counter.textContent = counter.dataset.count;
      });
      return;
    }

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        showReveal(entry.target);
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -8% 0px",
    });

    revealElements.forEach((element) => revealObserver.observe(element));

    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.55,
    });

    counters.forEach((counter) => counterObserver.observe(counter));

    // Страховка от редких гонок при загрузке шрифтов и первого кадра:
    // принудительно показываем всё, что уже находится в зоне видимости.
    const revealVisibleNow = () => {
      const viewportLimit = window.innerHeight * 0.98;

      revealElements.forEach((element) => {
        if (element.classList.contains("is-visible")) return;
        const rect = element.getBoundingClientRect();
        if (rect.top < viewportLimit && rect.bottom > 0) {
          showReveal(element);
          revealObserver.unobserve(element);
        }
      });

      counters.forEach((counter) => {
        if (counter.dataset.counted === "true") return;
        const rect = counter.getBoundingClientRect();
        if (rect.top < viewportLimit && rect.bottom > 0) {
          animateCounter(counter);
          counterObserver.unobserve(counter);
        }
      });
    };

    window.setTimeout(revealVisibleNow, 350);
    window.addEventListener("load", () => window.setTimeout(revealVisibleNow, 250), { once: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => window.setTimeout(revealVisibleNow, 120));
    }
  }

  // Небольшая задержка гарантирует, что стартовые стили успеют отрисоваться
  // до добавления класса is-visible — так анимация первого экрана видна.
  window.setTimeout(initReveals, 80);

  /* ------------------------------------------------------------------------
     Акции: авто-раскрытие через PROMO_REVEAL_DELAY
     ------------------------------------------------------------------------ */
  function scrollToPromo() {
    if (!promo) return;
    window.setTimeout(() => {
      promo.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 180);
  }

  function openPromo({ scroll = false } = {}) {
    if (!promo) return;

    window.clearTimeout(promoAutoTimer);

    if (!promo.classList.contains("is-open")) {
      promo.classList.add("is-open");
      promo.removeAttribute("inert");
      promo.setAttribute("aria-hidden", "false");
      updateScrollUI();
    }

    if (scroll) scrollToPromo();
  }

  function closePromo() {
    if (!promo) return;

    promoDismissed = true;
    window.clearTimeout(promoAutoTimer);

    // Сначала уводим фокус из блока, который станет inert.
    if (promo.contains(document.activeElement)) {
      const fallback = promoLinks.find((link) => link.getClientRects().length > 0) || menuToggle;
      if (fallback) fallback.focus({ preventScroll: true });
    }

    const wasInView = promo.getBoundingClientRect().top < window.innerHeight * 0.4;

    promo.classList.remove("is-open");
    promo.setAttribute("aria-hidden", "true");
    promo.setAttribute("inert", "");
    updateScrollUI();

    if (wasInView) {
      window.setTimeout(() => {
        const services = document.getElementById("services");
        if (services) {
          services.scrollIntoView({
            behavior: reduceMotion ? "auto" : "smooth",
            block: "start",
          });
        }
      }, 220);
    }
  }

  if (promo) {
    promoCloseButtons.forEach((button) => {
      button.addEventListener("click", closePromo);
    });

    promoLinks.forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        closeMenu({ restoreFocus: false, immediate: true });
        openPromo({ scroll: true });
      });
    });

    const params = new URLSearchParams(window.location.search);
    const forcePromo = params.get("promo") === "1" || window.location.hash === "#promo";

    if (forcePromo) {
      // Служебный режим для проверки вёрстки: ?promo=1 или #promo
      window.setTimeout(() => openPromo(), 220);
    } else {
      promoAutoTimer = window.setTimeout(() => {
        if (!promoDismissed) openPromo();
      }, PROMO_REVEAL_DELAY);
    }
  }

  /* ------------------------------------------------------------------------
     Мобильное меню
     ------------------------------------------------------------------------ */
  function openMenu({ focusFirst = false } = {}) {
    if (!menu || !menuToggle || menuOpen) return;

    menuOpen = true;
    menuLastFocus = document.activeElement;
    menu.classList.add("is-open");
    menu.removeAttribute("inert");
    menu.setAttribute("aria-hidden", "false");
    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Закрыть меню");
    lockState.menu = true;
    syncBodyLock();

    if (focusFirst) {
      window.setTimeout(() => {
        const firstLink = $(".mobile-menu__nav a", menuPanel) || $("a, button", menuPanel);
        if (firstLink) firstLink.focus({ preventScroll: true });
      }, 230);
    }
  }

  function closeMenu({ restoreFocus = true, immediate = false } = {}) {
    if (!menu || !menuToggle || !menuOpen) return;

    menuOpen = false;
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    menu.setAttribute("inert", "");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Открыть меню");
    lockState.menu = false;
    syncBodyLock();

    if (restoreFocus && menuLastFocus && isVisible(menuLastFocus)) {
      window.setTimeout(() => {
        if (!immediate) menuLastFocus.focus({ preventScroll: true });
      }, immediate ? 0 : 280);
    }
  }

  if (menuToggle) {
    menuToggle.addEventListener("click", (event) => {
      if (menuOpen) {
        closeMenu();
      } else {
        // При открытии с клавиатуры сразу переводим фокус в меню.
        // При клике мышью оставляем фокус на кнопке, чтобы не рисовать
        // лишнюю рамку вокруг первой ссылки.
        openMenu({ focusFirst: event.detail === 0 });
      }
    });
  }

  if (menu) {
    $$("[data-menu-close], [data-menu-link]", menu).forEach((element) => {
      element.addEventListener("click", () => closeMenu());
    });

    if (menuPanel) {
      menuPanel.addEventListener("click", (event) => {
        if (event.target === menuPanel) closeMenu();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Модалка заявки
     ------------------------------------------------------------------------ */
  function resetFormState() {
    if (!form) return;

    form.reset();
    if (socialForm) socialForm.reset();
    formBusy = false;
    socialBusy = false;

    if (submitButton) {
      submitButton.disabled = false;
      submitButton.removeAttribute("aria-busy");
    }
    if (submitLabel) submitLabel.textContent = "Жду звонка";
    if (socialSubmitButton) {
      socialSubmitButton.disabled = false;
      socialSubmitButton.removeAttribute("aria-busy");
    }
    if (socialSubmitLabel) socialSubmitLabel.textContent = "Жду сообщения";
    if (phoneInput) phoneInput.value = phoneDefault;
    if (modalOptions) modalOptions.hidden = false;
    if (modalSuccess) modalSuccess.hidden = true;

    if (successTitle) successTitle.textContent = "Спасибо!";
    if (successMessage) {
      successMessage.textContent = "Заявка принята. Перезвоним в течение 10 минут в рабочее время.";
    }

    [form, socialForm].filter(Boolean).forEach((currentForm) => {
      $$(".field", currentForm).forEach((field) => {
        field.classList.remove("is-invalid");
        const input = $("input", field);
        if (input) input.removeAttribute("aria-invalid");
      });
    });
  }

  function updateModalService(service) {
    const value = service || "Консультация и диагностика";
    if (serviceValue) serviceValue.textContent = value;
    if (serviceInput) serviceInput.value = value;
    if (socialServiceInput) socialServiceInput.value = value;
  }

  function openModal(service, trigger) {
    if (!modal) return;

    const triggerInsideMenu = trigger && trigger.closest(".mobile-menu");
    const decorativeTrigger = trigger && trigger.closest('[aria-hidden="true"]');
    modalLastFocus = triggerInsideMenu
      ? menuToggle
      : (decorativeTrigger ? null : (trigger || document.activeElement));

    if (menuOpen) closeMenu({ restoreFocus: false, immediate: true });

    const wasOpen = modal.classList.contains("is-open");

    if (!wasOpen) {
      resetFormState();
      updateModalService(service);
      modal.classList.add("is-open");
      modal.removeAttribute("inert");
      modal.setAttribute("aria-hidden", "false");
      lockState.modal = true;
      syncBodyLock();

      if (modalDialog) modalDialog.scrollTop = 0;

      window.setTimeout(() => {
        if (modal.classList.contains("is-open") && nameInput) {
          nameInput.focus({ preventScroll: true });
        }
      }, 260);
    } else {
      updateModalService(service);
    }
  }

  function closeModal() {
    if (!modal || !modal.classList.contains("is-open")) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    modal.setAttribute("inert", "");
    lockState.modal = false;
    syncBodyLock();

    const focusTarget = modalLastFocus;
    if (focusTarget && focusTarget !== document.body && isVisible(focusTarget)) {
      window.setTimeout(() => {
        if (!modal.classList.contains("is-open")) {
          focusTarget.focus({ preventScroll: true });
        }
      }, 320);
    }

    window.setTimeout(() => {
      if (!modal.classList.contains("is-open")) resetFormState();
    }, 420);
  }

  // Делегирование позволяет работать кнопкам в клонированных карточках акций.
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open-modal]");
    if (!trigger) return;

    event.preventDefault();
    openModal(trigger.dataset.modalService, trigger);
  });

  if (modal) {
    $$("[data-modal-close]", modal).forEach((element) => {
      element.addEventListener("click", closeModal);
    });
  }

  /* ------------------------------------------------------------------------
     Форматирование телефона +7 (___) ___-__-__
     ------------------------------------------------------------------------ */
  function formatPhone(rawValue) {
    let digits = String(rawValue).replace(/\D/g, "");

    if (!digits) return "";

    if (digits[0] === "8") {
      digits = `7${digits.slice(1)}`;
    } else if (digits[0] !== "7") {
      digits = `7${digits}`;
    }

    digits = digits.slice(0, 11);

    let formatted = "+7";
    if (digits.length > 1) formatted += ` (${digits.slice(1, 4)}`;
    if (digits.length >= 5) formatted += `) ${digits.slice(4, 7)}`;
    if (digits.length >= 8) formatted += `-${digits.slice(7, 9)}`;
    if (digits.length >= 10) formatted += `-${digits.slice(9, 11)}`;

    return formatted;
  }

  function digitCountBefore(value, index) {
    return value.slice(0, index).replace(/\D/g, "").length;
  }

  function caretFromDigits(value, count) {
    if (count <= 0) return 0;
    let seen = 0;

    for (let index = 0; index < value.length; index += 1) {
      if (/\d/.test(value[index])) seen += 1;
      if (seen >= count) return index + 1;
    }

    return value.length;
  }

  function clearFieldError(fieldName, root = form) {
    const scope = root || form;
    if (!scope) return;
    const field = $(`[data-field="${fieldName}"]`, scope);
    if (!field) return;
    field.classList.remove("is-invalid");
    const input = $("input", field);
    if (input) input.removeAttribute("aria-invalid");
  }

  function setFieldError(fieldName, root = form) {
    const scope = root || form;
    if (!scope) return;
    const field = $(`[data-field="${fieldName}"]`, scope);
    if (!field) return;
    field.classList.add("is-invalid");
    const input = $("input", field);
    if (input) input.setAttribute("aria-invalid", "true");
  }

  if (phoneInput) {
    phoneInput.addEventListener("focus", () => {
      if (!phoneInput.value.trim()) {
        phoneInput.value = phoneDefault;
      }
    });

    phoneInput.addEventListener("input", () => {
      const selection = phoneInput.selectionStart ?? phoneInput.value.length;
      const digitsBefore = digitCountBefore(phoneInput.value, selection);
      const formatted = formatPhone(phoneInput.value);
      phoneInput.value = formatted;

      if (document.activeElement === phoneInput) {
        const caret = caretFromDigits(formatted, digitsBefore);
        phoneInput.setSelectionRange(caret, caret);
      }

      clearFieldError("phone");
    });

    phoneInput.addEventListener("blur", () => {
      if (formatPhone(phoneInput.value) === "+7") phoneInput.value = "";
      clearFieldError("phone");
    });
  }

  if (nameInput) {
    nameInput.addEventListener("input", () => clearFieldError("name"));
  }

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (formBusy || !nameInput || !phoneInput) return;

      const name = nameInput.value.trim();
      const digits = phoneInput.value.replace(/\D/g, "");
      const phoneValid = digits.length === 11 && digits[0] === "7";
      const nameValid = name.length >= 2;

      if (!nameValid) setFieldError("name");
      if (!phoneValid) setFieldError("phone");

      if (!nameValid) {
        nameInput.focus();
        return;
      }

      if (!phoneValid) {
        phoneInput.focus();
        return;
      }

      clearFieldError("name");
      clearFieldError("phone");

      formBusy = true;
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.setAttribute("aria-busy", "true");
      }
      if (submitLabel) submitLabel.textContent = "Отправляем…";

      /*
        ДЕМО-РЕЖИМ: здесь нет отправки на сервер.
        Чтобы подключить CRM / Telegram-бота / почту, замените setTimeout
        на fetch('/api/request', { method: 'POST', body: new FormData(form) })
        и обработайте ответ. Поля формы: name, phone, service.
      */
      window.setTimeout(() => {
        formBusy = false;
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.removeAttribute("aria-busy");
        }
        if (submitLabel) submitLabel.textContent = "Жду звонка";

        if (successTitle) successTitle.textContent = `Спасибо, ${name}!`;
        if (successMessage) {
          successMessage.textContent = "Заявка принята. Перезвоним в течение 10 минут в рабочее время и поможем выбрать удобное время визита.";
        }
        if (modalOptions) modalOptions.hidden = true;
        if (modalSuccess) {
          modalSuccess.hidden = false;
          modalSuccess.focus({ preventScroll: true });
        }
      }, reduceMotion ? 0 : 780);
    });
  }

  if (socialInput) {
    socialInput.addEventListener("input", () => clearFieldError("social", socialForm));
  }

  if (socialForm) {
    socialForm.addEventListener("submit", (event) => {
      event.preventDefault();

      if (socialBusy || !socialInput) return;

      const profile = socialInput.value.trim();

      if (profile.length < 2) {
        setFieldError("social", socialForm);
        socialInput.focus();
        return;
      }

      clearFieldError("social", socialForm);
      socialBusy = true;

      if (socialSubmitButton) {
        socialSubmitButton.disabled = true;
        socialSubmitButton.setAttribute("aria-busy", "true");
      }
      if (socialSubmitLabel) socialSubmitLabel.textContent = "Отправляем…";

      /*
        ДЕМО-РЕЖИМ: заявка с адресом соцсети также не уходит на сервер.
        Для реального запуска отправьте поля social и service в CRM или
        Telegram-бота и при необходимости сохраните выбранную услугу.
      */
      window.setTimeout(() => {
        socialBusy = false;
        if (socialSubmitButton) {
          socialSubmitButton.disabled = false;
          socialSubmitButton.removeAttribute("aria-busy");
        }
        if (socialSubmitLabel) socialSubmitLabel.textContent = "Жду сообщения";

        if (successTitle) successTitle.textContent = "Напишем вам первыми";
        if (successMessage) {
          successMessage.textContent = `Записали профиль ${profile}. Напишем в течение 10 минут в рабочее время.`;
        }
        if (modalOptions) modalOptions.hidden = true;
        if (modalSuccess) {
          modalSuccess.hidden = false;
          modalSuccess.focus({ preventScroll: true });
        }
      }, reduceMotion ? 0 : 780);
    });
  }

  /* ------------------------------------------------------------------------
     Escape, focus trap, клик по фону
     ------------------------------------------------------------------------ */
  function trapFocus(container, event) {
    const focusable = $$(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      container
    ).filter((element) => isVisible(element) && element.getAttribute("aria-hidden") !== "true");

    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (!container.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (modal && modal.classList.contains("is-open")) {
        closeModal();
        return;
      }
      if (menuOpen) closeMenu();
    }

    if (event.key === "Tab") {
      if (modal && modal.classList.contains("is-open") && modalDialog) {
        trapFocus(modalDialog, event);
      } else if (menuOpen && menuPanel) {
        trapFocus(menuPanel, event);
      }
    }
  });

  /* ------------------------------------------------------------------------
     Плавная навигация по якорям
     ------------------------------------------------------------------------ */
  $$('a[href^="#"]').forEach((anchor) => {
    const href = anchor.getAttribute("href");

    if (!href || href === "#" || href === "#privacy") return;
    if (anchor.hasAttribute("data-promo-link")) return;

    anchor.addEventListener("click", (event) => {
      const target = document.querySelector(href);
      if (!target) return;

      event.preventDefault();

      if (menuOpen) closeMenu({ restoreFocus: false, immediate: true });
      if (modal && modal.classList.contains("is-open")) closeModal();

      window.setTimeout(() => {
        target.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
      }, 40);
    });
  });

  /* ------------------------------------------------------------------------
     Магнитная кнопка на первом экране
     ------------------------------------------------------------------------ */
  if (finePointer) {
    $$("[data-magnetic]").forEach((button) => {
      button.addEventListener("pointermove", (event) => {
        if (event.pointerType === "touch") return;
        const rect = button.getBoundingClientRect();
        const offsetX = event.clientX - (rect.left + rect.width / 2);
        const offsetY = event.clientY - (rect.top + rect.height / 2);

        button.style.transform = `translate3d(${offsetX * 0.13}px, ${offsetY * 0.18}px, 0)`;
      });

      button.addEventListener("pointerleave", () => {
        button.style.transform = "translate3d(0, 0, 0)";
      });

      button.addEventListener("blur", () => {
        button.style.transform = "translate3d(0, 0, 0)";
      });
    });
  }

  /* ------------------------------------------------------------------------
     Spotlight + мягкий 3D-наклон карточек каталога
     ------------------------------------------------------------------------ */
  if (finePointer) {
    $$("[data-tilt-inner]").forEach((inner) => {
      const card = inner.closest(".service-card");
      if (!card) return;

      let rect = null;
      let frame = 0;
      let lastEvent = null;

      function renderTilt() {
        frame = 0;
        if (!rect || !lastEvent) return;

        const x = lastEvent.clientX - rect.left;
        const y = lastEvent.clientY - rect.top;
        const px = Math.min(Math.max(x / rect.width, 0), 1);
        const py = Math.min(Math.max(y / rect.height, 0), 1);

        inner.style.setProperty("--mx", `${x}px`);
        inner.style.setProperty("--my", `${y}px`);
        inner.style.transform =
          `perspective(1100px) rotateX(${(0.5 - py) * 3.4}deg) ` +
          `rotateY(${(px - 0.5) * 4.2}deg) translate3d(0, -3px, 0)`;
      }

      card.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "touch") return;
        rect = card.getBoundingClientRect();
      });

      card.addEventListener("pointermove", (event) => {
        if (event.pointerType === "touch") return;
        if (!rect) rect = card.getBoundingClientRect();
        lastEvent = event;
        if (!frame) frame = window.requestAnimationFrame(renderTilt);
      });

      card.addEventListener("pointerleave", () => {
        if (frame) {
          window.cancelAnimationFrame(frame);
          frame = 0;
        }
        lastEvent = null;
        rect = null;
        inner.style.transform = "";
        inner.style.removeProperty("--mx");
        inner.style.removeProperty("--my");
      });
    });
  }

  /* ------------------------------------------------------------------------
     Фоновое видео: подключаем только на широких экранах и после загрузки.
     На мобильных и при экономии трафика остаётся постер — это сохраняет
     скорость загрузки и не расходует мобильный трафик.
     ------------------------------------------------------------------------ */
  if (heroVideo) {
    let videoStarted = false;

    const startHeroVideo = () => {
      if (videoStarted || !heroVideo.dataset.videoSrc) return;

      const wideScreen = window.matchMedia("(min-width: 900px)").matches;
      const saveData = Boolean(navigator.connection && navigator.connection.saveData);

      if (!wideScreen || reduceMotion || saveData) return;

      videoStarted = true;

      const source = document.createElement("source");
      source.src = heroVideo.dataset.videoSrc;
      source.type = "video/mp4";
      heroVideo.appendChild(source);
      heroVideo.load();

      heroVideo.addEventListener("canplay", () => {
        heroVideo.classList.add("is-ready");
        const playPromise = heroVideo.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => heroVideo.classList.add("is-paused"));
        }
      }, { once: true });

      heroVideo.addEventListener("error", () => {
        heroVideo.style.display = "none";
        heroVideo.parentElement?.classList.add("hero__media--fallback");
      }, { once: true });
    };

    if (document.readyState === "complete") {
      window.setTimeout(startHeroVideo, 700);
    } else {
      window.addEventListener("load", () => window.setTimeout(startHeroVideo, 700), { once: true });
    }
  }

  /* ------------------------------------------------------------------------
     Первичная инициализация
     ------------------------------------------------------------------------ */
  if (phoneInput) {
    // Поле остаётся пустым до фокуса — placeholder подсказывает формат.
    phoneInput.value = "";
  }

  window.requestAnimationFrame(updateScrollUI);
})();
