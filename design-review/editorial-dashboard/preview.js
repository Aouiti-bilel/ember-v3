const menuButton = document.querySelector("[data-open-menu]");
const drawer = document.querySelector("#mobile-navigation-drawer");
const scrim = document.querySelector(".mobile-scrim");
const closeMenuButtons = document.querySelectorAll("[data-close-menu]");
const customizerButton = document.querySelector("[data-open-customizer]");
const customizerDialog = document.querySelector("[data-customizer-dialog]");
const customizerClose = document.querySelector("[data-close-customizer]");
const drawerCloseButton = drawer?.querySelector("[data-close-menu]");
let previousBodyOverflow = "";
let previousHtmlOverflow = "";

function openMenu() {
  if (!drawer || !scrim || !menuButton) return;
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  scrim.hidden = false;
  menuButton.setAttribute("aria-expanded", "true");
  previousBodyOverflow = document.body.style.overflow;
  previousHtmlOverflow = document.documentElement.style.overflow;
  document.body.style.overflow = "hidden";
  document.documentElement.style.overflow = "hidden";
  drawerCloseButton?.focus();
}

function closeMenu() {
  if (!drawer || !scrim || !menuButton) return;
  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  scrim.hidden = true;
  document.body.style.overflow = previousBodyOverflow;
  document.documentElement.style.overflow = previousHtmlOverflow;
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.focus();
}

menuButton?.addEventListener("click", openMenu);
closeMenuButtons.forEach((button) => button.addEventListener("click", closeMenu));
scrim?.addEventListener("click", closeMenu);
drawer?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

document.addEventListener("keydown", (event) => {
  if (!drawer?.classList.contains("open")) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeMenu();
    return;
  }
  if (event.key !== "Tab") return;
  const focusable = Array.from(drawer.querySelectorAll("a[href], button:not([disabled])"));
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
  }
});

customizerButton?.addEventListener("click", () => {
  if (customizerDialog instanceof HTMLDialogElement) customizerDialog.showModal();
});
customizerClose?.addEventListener("click", () => {
  if (customizerDialog instanceof HTMLDialogElement) customizerDialog.close();
});
customizerDialog?.addEventListener("click", (event) => {
  if (event.target === customizerDialog && customizerDialog instanceof HTMLDialogElement) customizerDialog.close();
});

const dateNode = document.querySelector("[data-local-date]");
if (dateNode) {
  const currentDate = new Intl.DateTimeFormat("fr-TN", {
    timeZone: "Africa/Tunis",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  dateNode.textContent = currentDate.charAt(0).toLocaleUpperCase("fr-TN") + currentDate.slice(1);
}
