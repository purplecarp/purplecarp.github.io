(() => {
  "use strict";
  document.body.classList.add("js-ready");
  const toggle = document.querySelector(".menu-toggle");
  const navigation = document.querySelector("#navigation");
  toggle.hidden = false;
  const closeMenu = () => {
    toggle.setAttribute("aria-expanded", "false");
    navigation.classList.remove("is-open");
  };
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    navigation.classList.toggle("is-open", open);
  });
  navigation.addEventListener("click", event => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      closeMenu();
      toggle.focus();
    }
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".site-header")) closeMenu();
  });

  // Keep the visual sequence separate from screen-reader announcements.
  const wordCard = document.querySelector(".word-card");
  if (wordCard) {
    const slides = [{"word":"霧裡","description":"看不清的時候，正是探索的開始。"},{"word":"誤理","description":"每一次誤解，都是重新理解的機會。"},{"word":"勿理","description":"暫且放下公式，從生活找線索。"},{"word":"物理","description":"讓觀察與實驗，說出世界的道理。"},{"word":"悟理！","description":"原來如此，是好奇心最好的回應。"}];
    const copy = wordCard.querySelector(".word-card-copy");
    const word = wordCard.querySelector(".rotating-word");
    const description = wordCard.querySelector(".word-description");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let index = 0;
    let timer;
    const stop = () => {
      window.clearTimeout(timer);
      timer = undefined;
    };
    const render = (slideIndex, animate = false) => {
      word.textContent = slides[slideIndex].word;
      description.textContent = slides[slideIndex].description;
      copy.classList.remove("word-enter");
      if (animate) {
        void copy.offsetWidth;
        copy.classList.add("word-enter");
      }
    };
    const schedule = () => {
      stop();
      if (reducedMotion.matches || document.hidden) return;
      timer = window.setTimeout(() => {
        index = (index + 1) % slides.length;
        render(index, true);
        schedule();
      }, index === slides.length - 1 ? 3800 : 3000);
    };
    const syncMotion = () => {
      stop();
      render(reducedMotion.matches ? slides.length - 1 : index);
      schedule();
    };
    document.addEventListener("visibilitychange", schedule);
    reducedMotion.addEventListener("change", syncMotion);
    syncMotion();
  }
})();
