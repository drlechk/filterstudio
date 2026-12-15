// The inline bootstrap selects the page before the first paint. Keep the
// simulator, editor styles and report generators off the landing page.
const landing = document.documentElement.dataset.page === "landing";
if (landing) {
  import("./landing/main").then(({ mountLanding }) => mountLanding()).catch(failed);
} else {
  import("./startup").catch(failed);
}

function failed(error: unknown) {
  console.error(error);
  document.documentElement.dataset.page = "studio";
  const status = document.getElementById("splash-status")!;
  status.setAttribute("role", "alert");
  status.textContent =
    document.documentElement.lang === "de"
      ? "Filterstudio konnte nicht geladen werden."
      : "Unable to load Filterstudio.";
  const retry = document.getElementById("splash-retry")!;
  retry.hidden = false;
  retry.onclick = () => location.reload();
}
