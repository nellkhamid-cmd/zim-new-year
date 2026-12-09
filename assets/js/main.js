/* ЖК «ЗИМ Галерея» — новогодняя коллекция, Дом Искусств */
(function () {
  "use strict";

  /* Настройки внедрения */
  const CONFIG = {
    FORM_ENDPOINT: "",   // URL обработчика заявок (CRM / вебхук). До подключения отправка отключена
    // Номер счётчика Метрики задаётся в index.html (window.YM_ID), здесь не дублируется.
    // Идентификаторы целей для Метрики (тип цели «JavaScript-событие»):
    GOALS: {
      catalog: { submit: "catalog_form_submit", fill: "catalog_form_fill" },    // форма «Получить подборку квартир»
      show:    { submit: "excursion_form_submit", fill: "excursion_form_fill" } // форма записи на показ (экскурсия)
    },
    // клик по кнопкам «Получить подборку квартир» (шапка, первый экран): data-goal="catalog_button_click" в index.html
    OFFER: "Новогодняя коллекция квартир, Дом Искусств, первый взнос от 3%"
  };

  /* ---------- Цели Яндекс Метрики ---------- */
  function goal(id) {
    if (!id) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: id });
    if (typeof window.ym === "function" && window.YM_ID) window.ym(window.YM_ID, "reachGoal", id);
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-goal]");
    if (el) goal(el.dataset.goal);
  });

  /* ---------- Показ при прокрутке ---------- */
  const items = document.querySelectorAll("[data-r]");
  if ("IntersectionObserver" in window) {
    document.documentElement.classList.replace("no-js", "js");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("in"));
  }

  const snow = document.querySelector(".snow");
  if (snow && CSS.supports("height", "1cqh")) {
    const flakes = document.createDocumentFragment();
    for (let i = 0; i < 76; i++) {
      const flake = document.createElement("i");
      const depth = Math.random();
      const seconds = 18 - depth * 10;
      flake.style.setProperty("--size", (1.5 + depth * 3.2) + "px");
      flake.style.setProperty("--x", (Math.random() * 100) + "%");
      flake.style.setProperty("--alpha", 0.35 + depth * 0.55);
      flake.style.setProperty("--drift", (Math.random() * 70 - 35) + "px");
      flake.style.setProperty("--duration", seconds + "s");
      flake.style.setProperty("--delay", -Math.random() * seconds + "s");
      flakes.append(flake);
    }
    snow.append(flakes);
    if ("IntersectionObserver" in window) {
      const visibility = new IntersectionObserver(([entry]) => {
        snow.classList.toggle("is-paused", !entry.isIntersecting);
      });
      visibility.observe(snow);
    }
  }

  /* ---------- Формы ---------- */
  const params = new URLSearchParams(location.search);
  const loadedAt = Date.now(); // для time-trap: сервер отклоняет заявки, отправленные слишком быстро
  const digits = (v) => v.replace(/\D/g, "");
  const formatPhone = (v) => {
    let n = digits(v);
    if (v.trim().startsWith("+7")) n = n.slice(1);
    else if (n.length >= 11 && /^[78]/.test(n)) n = n.slice(1);
    n = n.slice(0, 10);
    let out = "+7";
    if (n.length) out += " (" + n.slice(0, 3);
    if (n.length >= 3) out += ")";
    if (n.length > 3) out += " " + n.slice(3, 6);
    if (n.length > 6) out += "-" + n.slice(6, 8);
    if (n.length > 8) out += "-" + n.slice(8, 10);
    return out;
  };

  document.querySelectorAll("form[data-lead]").forEach((form) => {
    const kind = form.dataset.lead;
    const { name, phone, email, consent, ads_consent: ads } = form.elements;
    const status = form.querySelector(".form__status");
    const success = form.parentElement.querySelector(".success");
    let tried = false;

    /* «Заполнение формы»: один раз, когда посетитель начал вводить данные или отметил согласие */
    let filled = false;
    const onFill = (e) => {
      if (filled || !e.isTrusted || e.target.type === "hidden" || e.target.name === "company") return;
      filled = true;
      goal(CONFIG.GOALS[kind] && CONFIG.GOALS[kind].fill);
    };
    form.addEventListener("input", onFill);
    form.addEventListener("change", onFill);

    /* метки рекламы из адреса страницы */
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach((k) => {
      if (form.elements[k] && params.get(k)) form.elements[k].value = params.get(k);
    });

    phone.addEventListener("focus", () => { if (!phone.value) phone.value = "+7 "; });
    phone.addEventListener("blur", () => { if (digits(phone.value).length <= 1) phone.value = ""; });
    phone.addEventListener("paste", (e) => {
      const raw = e.clipboardData?.getData("text") || "";
      if (digits(raw).length < 10) return;
      e.preventDefault();
      phone.value = formatPhone(raw);
      onFill(e);
      if (tried) validate();
    });
    phone.addEventListener("beforeinput", (e) => {
      if (e.inputType === "deleteContentBackward" && phone.selectionStart === phone.value.length &&
          phone.selectionStart === phone.selectionEnd && phone.value.endsWith(")")) {
        e.preventDefault();
        phone.value = formatPhone(phone.value.slice(0, -2));
        if (tried) validate();
      }
    });
    phone.addEventListener("input", () => {
      const end = phone.selectionStart === phone.value.length;
      phone.value = formatPhone(phone.value);
      if (end) phone.setSelectionRange(phone.value.length, phone.value.length);
      if (tried) validate();
    });
    [name, email, consent, ads].filter(Boolean).forEach((el) => {
      el.addEventListener("input", () => { if (tried) validate(); });
      el.addEventListener("change", () => { if (tried) validate(); });
    });

    function setErr(input, bad) {
      const err = input.id ? document.getElementById(input.id + "-err") : form.querySelector('[data-err="' + input.name + '"]');
      input.setAttribute("aria-invalid", bad ? "true" : "false");
      if (err) err.hidden = !bad;
    }
    function validate() {
      const checks = [
        [name, name.value.trim().length >= 2],
        [phone, digits(phone.value).replace(/^7/, "").length === 10]
      ];
      if (email) checks.push([email, email.value.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())]);
      checks.push([consent, consent.checked], [ads, ads.checked]);
      let first = null;
      checks.forEach(([el, ok]) => {
        setErr(el, !ok);
        if (!ok && !first) first = el;
      });
      return first;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      tried = true;
      const bad = validate();
      if (bad) { bad.focus(); return; }
      const btn = form.querySelector('[type="submit"]');
      if (btn.getAttribute("aria-busy") === "true") return; // заявка уже отправляется: без этого повторный Enter создаёт дубль
      if (form.elements.company.value) {
        // honeypot заполнен — это бот: имитируем успех, ничего не отправляем и цель не засчитываем
        form.hidden = true;
        success.hidden = false;
        return;
      }
      if (!CONFIG.FORM_ENDPOINT) {
        status.textContent = "Отправка заявок пока не подключена. Данные не отправлены.";
        return;
      }
      btn.setAttribute("aria-busy", "true");
      status.textContent = "Отправляем...";
      const data = Object.fromEntries(new FormData(form).entries());
      data.consent = true;
      data.ads_consent = true;
      data.offer = CONFIG.OFFER;
      data.request = kind === "show" ? "Экскурсия" : "Подборка квартир";
      data.page = location.href;
      data.submitted_at = new Date().toISOString();
      data.elapsed_ms = Date.now() - loadedAt; // время от загрузки страницы до отправки — для time-trap на сервере
      try {
        const res = await fetch(CONFIG.FORM_ENDPOINT, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data), signal: AbortSignal.timeout(15000)
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        if (res.headers.get("content-type")?.includes("application/json")) {
          const result = await res.json();
          if (result?.success === false || result?.ok === false || result?.error) throw new Error("Заявка не принята");
        }
        /* «Отправка формы»: только после успешной отправки, когда все поля прошли проверку */
        goal(CONFIG.GOALS[kind] && CONFIG.GOALS[kind].submit);
        status.textContent = "";
        form.hidden = true;
        success.hidden = false;
        success.focus({ preventScroll: true });
        success.scrollIntoView({ block: "center" });
      } catch (err) {
        status.textContent = "Не удалось отправить заявку. Проверьте подключение и попробуйте ещё раз.";
      } finally {
        btn.removeAttribute("aria-busy");
      }
    });
  });
})();
