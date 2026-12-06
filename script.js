const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const canReveal = !motionPreference.matches && "IntersectionObserver" in window;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
const progress = document.querySelector(".progress");
const hero = document.querySelector(".hero");
const header = document.querySelector(".header");
const portrait = document.querySelector(".portrait-image");
const cursor = document.querySelector(".cursor-orbit");
const navLinks = [...document.querySelectorAll(".nav-link")];
const scrollParallaxElements = [...document.querySelectorAll("[data-scroll-depth]")];
let frameRequested = false;
let pointerX = 0;
let pointerY = 0;

document.querySelectorAll("[data-split]").forEach(line => {
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  let letterIndex = 0;
  textNodes.forEach(node => {
    const fragment = document.createDocumentFragment();
    [...node.textContent].forEach(character => {
      const letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = character === " " ? "\u00a0" : character;
      letter.style.setProperty("--letter-delay", `${letterIndex * 28}ms`);
      fragment.appendChild(letter);
      letterIndex += 1;
    });
    node.replaceWith(fragment);
  });
});

if (canReveal) {
  document.documentElement.classList.add("motion-ready");

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      entry.target.classList.toggle("visible", entry.isIntersecting);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -7% 0px" });

  document.querySelectorAll(".reveal").forEach(element => revealObserver.observe(element));
} else {
  document.querySelectorAll(".reveal").forEach(element => element.classList.add("visible"));
}

function closeMenu() {
  if (!menuButton || !nav) return;
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Abrir menu");
  nav.classList.remove("open");
}

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    nav.classList.toggle("open", open);
  });

  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      closeMenu();
      menuButton.focus();
    }
  });
}

if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link => {
        link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`);
      });
    });
  }, { rootMargin: "-34% 0px -56% 0px" });

  document.querySelectorAll("main section[id]").forEach(section => sectionObserver.observe(section));
}

function renderScrollFrame() {
  frameRequested = false;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.width = `${maxScroll > 0 ? window.scrollY / maxScroll * 100 : 0}%`;
  header.classList.toggle("is-scrolled", window.scrollY > 24);

  if (!canReveal) return;

  if (portrait && hero) {
    const photoProgress = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * 0.9)));
    const opacity = Math.max(0, 0.98 - photoProgress * 1.02);

    portrait.style.setProperty("--photo-progress", photoProgress.toFixed(3));
    portrait.style.setProperty("--photo-opacity", opacity.toFixed(3));
    portrait.style.setProperty("--photo-scale", (0.96 + photoProgress * 0.14).toFixed(3));
    portrait.style.setProperty("--photo-blur", `${(photoProgress * 3.5).toFixed(2)}px`);
    portrait.style.setProperty("--photo-x", `${Math.round(pointerX * 10)}px`);
    portrait.style.setProperty("--photo-y", `${Math.round(-photoProgress * 90 + pointerY * 8)}px`);
    portrait.style.setProperty("--caption-y", `${Math.round(photoProgress * 28)}px`);
  }

  const viewportHeight = window.innerHeight;
  scrollParallaxElements.forEach(element => {
    const bounds = element.getBoundingClientRect();
    if (bounds.bottom < -100 || bounds.top > viewportHeight + 100) return;

    const depth = Number(element.dataset.scrollDepth);
    if (!Number.isFinite(depth)) return;

    const distance = (bounds.top + bounds.height / 2 - viewportHeight / 2) / viewportHeight;
    const shift = Math.max(-18, Math.min(18, -distance * depth * 40));
    element.style.setProperty("--scroll-shift", `${shift.toFixed(1)}px`);
  });
}

function requestScrollFrame() {
  if (frameRequested) return;
  frameRequested = true;
  window.requestAnimationFrame(renderScrollFrame);
}

window.addEventListener("scroll", requestScrollFrame, { passive: true });
window.addEventListener("resize", requestScrollFrame, { passive: true });
requestScrollFrame();

if (cursor && finePointer.matches && !motionPreference.matches) {
  let cursorFrame = false;

  document.addEventListener("pointermove", event => {
    if (cursorFrame) return;
    cursorFrame = true;
    window.requestAnimationFrame(() => {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
      cursorFrame = false;
    });
  }, { passive: true });

  document.addEventListener("pointerover", event => {
    cursor.classList.toggle("is-over-link", Boolean(event.target.closest("a, button")));
  }, { passive: true });

  document.documentElement.classList.add("has-custom-cursor");
}

if (portrait) {
  const sharpenPortrait = () => portrait.classList.add("is-sharp");
  if (portrait.complete) {
    if (portrait.naturalWidth > 0) {
      sharpenPortrait();
    } else {
      console.error("Não foi possível carregar a foto do portfólio.");
    }
  } else {
    portrait.addEventListener("load", sharpenPortrait, { once: true });
    portrait.addEventListener("error", () => {
      console.error("Não foi possível carregar a foto do portfólio.");
    }, { once: true });
  }
}

if (canReveal && finePointer.matches && hero && portrait) {
  hero.addEventListener("pointermove", event => {
    const bounds = hero.getBoundingClientRect();
    pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
    pointerY = (event.clientY - bounds.top) / bounds.height - 0.5;
    requestScrollFrame();
  }, { passive: true });

  hero.addEventListener("pointerleave", () => {
    pointerX = 0;
    pointerY = 0;
    requestScrollFrame();
  });

  document.querySelectorAll(".tilt-card").forEach(card => {
    card.addEventListener("pointermove", event => {
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      card.style.setProperty("--tilt-x", `${((0.5 - y) * 5).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${((x - 0.5) * 7).toFixed(2)}deg`);

      if (card.classList.contains("skill")) {
        card.style.setProperty("--shine-x", `${(x * 100).toFixed(1)}%`);
        card.style.setProperty("--shine-y", `${(y * 100).toFixed(1)}%`);
      }
    }, { passive: true });

    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--tilt-x");
      card.style.removeProperty("--tilt-y");
    });
  });

  document.querySelectorAll(".magnetic").forEach(element => {
    element.addEventListener("pointermove", event => {
      const bounds = element.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      element.style.setProperty("--magnetic-x", `${(x * 5).toFixed(1)}px`);
      element.style.setProperty("--magnetic-y", `${(y * 4).toFixed(1)}px`);
    }, { passive: true });

    element.addEventListener("pointerleave", () => {
      element.style.removeProperty("--magnetic-x");
      element.style.removeProperty("--magnetic-y");
    });
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

const aikoPreview = document.querySelector(".aiko-preview");
if (aikoPreview) {
  const aikoProject = aikoPreview.closest(".project-feature");
  const previewVideo = aikoPreview.querySelector(".aiko-video");
  const hoverVideoSource = new URL("./assets/aiko-preview-hover.mp4", import.meta.url).href;
  const clickVideoSource = new URL("./assets/aiko-preview-click.mp4", import.meta.url).href;
  let isHovered = false;
  let isPinned = false;

  previewVideo.addEventListener("playing", () => {
    aikoPreview.classList.add("is-playing");
  });

  previewVideo.addEventListener("pause", () => {
    aikoPreview.classList.remove("is-playing");
  });

  function stopAikoPreview() {
    previewVideo.pause();
    previewVideo.removeAttribute("src");
    previewVideo.load();
    previewVideo.dataset.activeSource = "";
    aikoPreview.classList.remove("is-playing");
    aikoPreview.setAttribute("aria-label", "Reproduzir prévia do projeto AIKO");
    aikoPreview.setAttribute("aria-pressed", String(isPinned));
  }

  function updateAikoPreview() {
    const source = isPinned
      ? clickVideoSource
      : isHovered
        ? hoverVideoSource
        : "";

    if (!source) {
      stopAikoPreview();
      return;
    }

    if (previewVideo.dataset.activeSource === source && !previewVideo.paused) return;

    previewVideo.pause();
    aikoPreview.classList.remove("is-playing");
    previewVideo.src = source;
    previewVideo.dataset.activeSource = source;
    aikoPreview.setAttribute("aria-label", isPinned ? "Parar prévia do projeto AIKO" : "Prévia do projeto AIKO em reprodução");
    aikoPreview.setAttribute("aria-pressed", String(isPinned));

    const playback = previewVideo.play();
    if (playback && typeof playback.then === "function") {
      playback.catch(error => {
        if (previewVideo.dataset.activeSource !== source) return;
        if (error.name !== "AbortError" && !document.hidden) {
          console.error("Não foi possível reproduzir a prévia do AIKO.", error);
        }
        aikoPreview.classList.remove("is-playing");
      });
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && (isPinned || isHovered)) updateAikoPreview();
  });

  aikoProject.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse" || motionPreference.matches) return;
    isHovered = true;
    updateAikoPreview();
  });

  aikoProject.addEventListener("pointerleave", () => {
    isHovered = false;
    updateAikoPreview();
  });

  aikoProject.addEventListener("click", () => {
    isPinned = !isPinned;
    updateAikoPreview();
  });

  document.addEventListener("pointerdown", event => {
    if (!isPinned || aikoProject.contains(event.target)) return;
    isPinned = false;
    updateAikoPreview();
  });
}

const cookieConsent = document.querySelector("#cookie-consent");
if (cookieConsent) {
  const consentKey = "ryan-portfolio-cookie-consent";
  let savedConsent = null;

  try {
    savedConsent = window.localStorage.getItem(consentKey);
  } catch (error) {
    console.error("Não foi possível ler a preferência de cookies.", error);
  }

  if (savedConsent !== "accepted" && savedConsent !== "rejected") {
    cookieConsent.hidden = false;
    window.requestAnimationFrame(() => cookieConsent.classList.add("is-visible"));
  }

  cookieConsent.querySelectorAll("[data-cookie-choice]").forEach(button => {
    button.addEventListener("click", () => {
      try {
        window.localStorage.setItem(consentKey, button.dataset.cookieChoice);
      } catch (error) {
        console.error("Não foi possível salvar a preferência de cookies.", error);
        cookieConsent.querySelector(".cookie-error").hidden = false;
        return;
      }

      cookieConsent.classList.remove("is-visible");
      window.setTimeout(() => {
        cookieConsent.hidden = true;
      }, 300);
    });
  });
}
