"use strict";

const track = document.getElementById("lookbook-track");
const slides = [...document.querySelectorAll("[data-slide]")];
const playButton = document.getElementById("lookbook-play");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let current = 0;
let autoplay = !reducedMotion.matches;
let timer;

function showSlide(index) {
  current = index;
  track.style.transform = `translateX(-${index * 100}%)`;
  slides.forEach((button, number) => {
    button.setAttribute("aria-pressed", String(number === index));
  });
}

function schedule() {
  clearTimeout(timer);
  if (!autoplay || document.hidden) return;
  timer = setTimeout(() => {
    showSlide((current + 1) % slides.length);
    schedule();
  }, 3800);
}

function syncPlayback() {
  playButton.textContent = autoplay ? "Ⅱ" : "▷";
  playButton.setAttribute("aria-label", fitPeekLanguage.text(autoplay ? "pause" : "play"));
  schedule();
}

slides.forEach((button, index) => button.addEventListener("click", () => {
  showSlide(index);
  schedule();
}));
playButton.addEventListener("click", () => {
  autoplay = !autoplay;
  syncPlayback();
});
document.addEventListener("visibilitychange", schedule);
document.addEventListener("fitpeek-language-change", syncPlayback);
reducedMotion.addEventListener("change", event => {
  autoplay = !event.matches;
  syncPlayback();
});
syncPlayback();
