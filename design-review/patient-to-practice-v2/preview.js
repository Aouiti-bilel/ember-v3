const dialog = document.querySelector("[data-capture-dialog]");
const openButton = document.querySelector("[data-open-capture]");
const closeButton = document.querySelector("[data-close-capture]");

openButton?.addEventListener("click", () => {
  if (dialog instanceof HTMLDialogElement) dialog.showModal();
});

closeButton?.addEventListener("click", () => {
  if (dialog instanceof HTMLDialogElement) dialog.close();
});

dialog?.addEventListener("click", (event) => {
  if (event.target === dialog && dialog instanceof HTMLDialogElement) dialog.close();
});
