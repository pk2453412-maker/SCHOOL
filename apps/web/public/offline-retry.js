// A navigation fallback keeps the requested URL, including any selected school date.
const form = document.querySelector("form");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  window.location.reload();
});
try {
  const theme = localStorage.getItem("theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  if (localStorage.getItem("arclivo.portal.language") === "hi") {
    document.documentElement.lang = "hi";
    document.title = "ऑफ़लाइन · Arclivo";
    document.querySelector("h1").textContent = "आप ऑफ़लाइन हैं";
    document.querySelector("p").textContent =
      "इंटरनेट से जुड़कर फिर कोशिश करें। इस डिवाइस पर स्कूल के निजी रिकॉर्ड ऑफ़लाइन उपलब्ध नहीं हैं।";
    form.querySelector("button").textContent = "फिर कोशिश करें";
  }
} catch {
  // Storage may be disabled. Retry remains available.
}
