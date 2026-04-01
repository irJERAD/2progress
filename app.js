const STORAGE_KEY = "daily-craft-mvp";
const QUOTES = [
  "Potential waits. Practice begins.",
  "You do not need motivation. You need minutes.",
  "This is the work.",
  "Show up before you optimize.",
  "Identity grows from repetition."
];
const DURATIONS = [
  { label: "10 minutes", minutes: 10 },
  { label: "20 minutes", minutes: 20 },
  { label: "30 minutes", minutes: 30 },
  { label: "1 hour", minutes: 60 }
];
const DEFAULT_CRAFTS = ["Surfing", "Guitar", "Writing", "Drawing"];
const CIRCLE_LENGTH = 326.73;

const state = loadState();

const elements = {
  heroStatus: document.getElementById("heroStatus"),
  craftSelect: document.getElementById("craftSelect"),
  newCraftInput: document.getElementById("newCraftInput"),
  addCraftBtn: document.getElementById("addCraftBtn"),
  durationOptions: document.getElementById("durationOptions"),
  practiceForm: document.getElementById("practiceForm"),
  resetPracticeBtn: document.getElementById("resetPracticeBtn"),
  activeCraftLabel: document.getElementById("activeCraftLabel"),
  timerValue: document.getElementById("timerValue"),
  timerSubtext: document.getElementById("timerSubtext"),
  ringProgress: document.getElementById("ringProgress"),
  quoteText: document.getElementById("quoteText"),
  completeSessionBtn: document.getElementById("completeSessionBtn"),
  cancelSessionBtn: document.getElementById("cancelSessionBtn"),
  reflectionForm: document.getElementById("reflectionForm"),
  reflectionPracticeInput: document.getElementById("reflectionPracticeInput"),
  reflectionNotesInput: document.getElementById("reflectionNotesInput"),
  saveReflectionBtn: document.getElementById("saveReflectionBtn"),
  identitySummary: document.getElementById("identitySummary"),
  craftStats: document.getElementById("craftStats"),
  ideaForm: document.getElementById("ideaForm"),
  ideaInput: document.getElementById("ideaInput"),
  ideasCount: document.getElementById("ideasCount"),
  sessionsCount: document.getElementById("sessionsCount"),
  ideasBar: document.getElementById("ideasBar"),
  practiceBar: document.getElementById("practiceBar"),
  gapPrompt: document.getElementById("gapPrompt"),
  ideasList: document.getElementById("ideasList")
};

let timerHandle = null;

init();

function init() {
  renderDurationOptions();
  bindEvents();
  recoverExpiredSession();
  render();
  startTicking();
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      crafts: [...DEFAULT_CRAFTS],
      selectedCraft: DEFAULT_CRAFTS[0],
      selectedDuration: 20,
      activeSession: null,
      draftReflection: null,
      sessions: [],
      ideas: []
    };
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      crafts: Array.isArray(parsed.crafts) && parsed.crafts.length ? parsed.crafts : [...DEFAULT_CRAFTS],
      selectedCraft: parsed.selectedCraft || DEFAULT_CRAFTS[0],
      selectedDuration: parsed.selectedDuration || 20,
      activeSession: parsed.activeSession || null,
      draftReflection: parsed.draftReflection || null,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      ideas: Array.isArray(parsed.ideas) ? parsed.ideas : []
    };
  } catch {
    return {
      crafts: [...DEFAULT_CRAFTS],
      selectedCraft: DEFAULT_CRAFTS[0],
      selectedDuration: 20,
      activeSession: null,
      draftReflection: null,
      sessions: [],
      ideas: []
    };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function bindEvents() {
  elements.addCraftBtn.addEventListener("click", addCraft);
  elements.craftSelect.addEventListener("change", (event) => {
    state.selectedCraft = event.target.value;
    saveState();
    render();
  });
  elements.practiceForm.addEventListener("submit", startSession);
  elements.resetPracticeBtn.addEventListener("click", resetPracticeSelection);
  elements.completeSessionBtn.addEventListener("click", completeSession);
  elements.cancelSessionBtn.addEventListener("click", cancelSession);
  elements.reflectionForm.addEventListener("submit", saveReflection);
  elements.ideaForm.addEventListener("submit", addIdea);
}

function renderDurationOptions() {
  elements.durationOptions.innerHTML = "";
  DURATIONS.forEach((duration) => {
    const label = document.createElement("label");
    label.className = "duration-option";
    label.dataset.minutes = String(duration.minutes);
    label.innerHTML = `<input type="radio" name="duration" value="${duration.minutes}"><span>${duration.label}</span>`;
    label.addEventListener("click", () => {
      state.selectedDuration = duration.minutes;
      saveState();
      render();
    });
    elements.durationOptions.appendChild(label);
  });
}

function render() {
  renderCrafts();
  renderDurationState();
  renderSession();
  renderReflection();
  renderStats();
  renderIdeas();
}

function renderCrafts() {
  elements.craftSelect.innerHTML = "";
  state.crafts.forEach((craft) => {
    const option = document.createElement("option");
    option.value = craft;
    option.textContent = craft;
    option.selected = craft === state.selectedCraft;
    elements.craftSelect.appendChild(option);
  });
}

function renderDurationState() {
  document.querySelectorAll(".duration-option").forEach((option) => {
    const minutes = Number(option.dataset.minutes);
    const input = option.querySelector("input");
    const active = minutes === state.selectedDuration;
    option.classList.toggle("active", active);
    input.checked = active;
  });
}

function renderSession() {
  const session = state.activeSession;
  const hasDraft = Boolean(state.draftReflection);
  const practiceLocked = Boolean(session || hasDraft);

  elements.craftSelect.disabled = practiceLocked;
  elements.newCraftInput.disabled = practiceLocked;
  elements.addCraftBtn.disabled = practiceLocked;
  elements.resetPracticeBtn.disabled = practiceLocked;
  document.querySelectorAll(".duration-option").forEach((option) => {
    const input = option.querySelector("input");
    input.disabled = practiceLocked;
  });
  elements.practiceForm.querySelector("button[type='submit']").disabled = practiceLocked;

  if (!session) {
    elements.heroStatus.textContent = hasDraft
      ? "Session complete. Add a reflection to close the loop."
      : "No session running.";
    elements.activeCraftLabel.textContent = state.selectedCraft || "Choose a craft";
    elements.timerValue.textContent = formatClock(state.selectedDuration * 60);
    elements.timerSubtext.textContent = "Commit to minutes, not perfection.";
    elements.quoteText.textContent = QUOTES[state.sessions.length % QUOTES.length];
    elements.ringProgress.style.strokeDashoffset = String(CIRCLE_LENGTH);
    elements.completeSessionBtn.disabled = true;
    elements.cancelSessionBtn.disabled = true;
    return;
  }

  const secondsRemaining = getRemainingSeconds(session);
  const totalSeconds = session.durationMinutes * 60;
  const secondsElapsed = Math.max(totalSeconds - secondsRemaining, 0);
  const progress = totalSeconds === 0 ? 0 : secondsElapsed / totalSeconds;

  elements.heroStatus.textContent = `${session.craft} in progress for ${session.durationMinutes} minutes.`;
  elements.activeCraftLabel.textContent = session.craft;
  elements.timerValue.textContent = formatClock(secondsRemaining);
  elements.timerSubtext.textContent = secondsRemaining > 0 ? "Stay with the minutes." : "Timer finished. Mark what happened.";
  elements.quoteText.textContent = QUOTES[Math.floor(progress * QUOTES.length) % QUOTES.length];
  elements.ringProgress.style.strokeDashoffset = String(CIRCLE_LENGTH - CIRCLE_LENGTH * progress);
  elements.completeSessionBtn.disabled = false;
  elements.cancelSessionBtn.disabled = false;
}

function renderReflection() {
  const draft = state.draftReflection;
  const enabled = Boolean(draft);
  elements.reflectionPracticeInput.disabled = !enabled;
  elements.reflectionNotesInput.disabled = !enabled;
  elements.saveReflectionBtn.disabled = !enabled;

  if (!draft) {
    elements.reflectionPracticeInput.value = "";
    elements.reflectionNotesInput.value = "";
    syncMood("felt good");
    return;
  }

  elements.reflectionPracticeInput.value = draft.practice || "";
  elements.reflectionNotesInput.value = draft.notes || "";
  syncMood(draft.mood || "felt good");
}

function renderStats() {
  const sessionCount = state.sessions.length;
  const counts = getCraftCounts();
  const topEntry = counts[0];

  if (!sessionCount) {
    elements.identitySummary.textContent = "Identity starts with the first session. Choose a craft and make it observable.";
  } else {
    elements.identitySummary.textContent = `You have practiced ${sessionCount} time${sessionCount === 1 ? "" : "s"}. Most often: ${topEntry.craft} (${topEntry.count} session${topEntry.count === 1 ? "" : "s"}). You are becoming the kind of person who shows up.`;
  }

  elements.craftStats.innerHTML = "";
  if (!counts.length) {
    elements.craftStats.innerHTML = `<div class="stats-card"><h3>No practice yet</h3><p>Your crafts will stack up here once you log sessions.</p></div>`;
    return;
  }

  counts.forEach(({ craft, count, minutes }) => {
    const card = document.createElement("article");
    card.className = "stats-card";
    const title = document.createElement("h3");
    title.textContent = craft;
    const sessions = document.createElement("p");
    sessions.innerHTML = `<strong>${count}</strong> session${count === 1 ? "" : "s"} logged`;
    const totalMinutes = document.createElement("p");
    totalMinutes.textContent = `${minutes} total minute${minutes === 1 ? "" : "s"} practiced`;
    card.append(title, sessions, totalMinutes);
    elements.craftStats.appendChild(card);
  });
}

function renderIdeas() {
  const ideasCount = state.ideas.length;
  const sessionsCount = state.sessions.length;
  const max = Math.max(ideasCount, sessionsCount, 1);

  elements.ideasCount.textContent = String(ideasCount);
  elements.sessionsCount.textContent = String(sessionsCount);
  elements.ideasBar.style.width = `${(ideasCount / max) * 100}%`;
  elements.practiceBar.style.width = `${(sessionsCount / max) * 100}%`;

  if (ideasCount > sessionsCount) {
    elements.gapPrompt.textContent = "More ideas than practice. Which one will you practice today?";
  } else if (sessionsCount > ideasCount) {
    elements.gapPrompt.textContent = "Practice is leading. Keep turning identity into evidence.";
  } else {
    elements.gapPrompt.textContent = "Ideas and practice are in balance today.";
  }

  elements.ideasList.innerHTML = "";
  if (!ideasCount) {
    elements.ideasList.innerHTML = `<div class="idea-card"><h3>No saved ideas</h3><p>Capture them quickly, then return to one practice session.</p></div>`;
    return;
  }

  state.ideas
    .slice()
    .reverse()
    .forEach((idea) => {
      const card = document.createElement("article");
      card.className = "idea-card";
      card.innerHTML = `
        <h3>${escapeHtml(idea.text)}</h3>
        <p>${idea.convertedToPractice ? "Turned into practice." : "Still waiting for practice."}</p>
        <time datetime="${idea.createdAt}">${formatDate(idea.createdAt)}</time>
      `;
      elements.ideasList.appendChild(card);
    });
}

function addCraft() {
  const name = elements.newCraftInput.value.trim();
  if (!name) return;
  if (!state.crafts.includes(name)) {
    state.crafts.push(name);
  }
  state.selectedCraft = name;
  elements.newCraftInput.value = "";
  saveState();
  render();
}

function startSession(event) {
  event.preventDefault();
  if (state.activeSession || state.draftReflection) return;

  const craft = state.selectedCraft;
  const durationMinutes = state.selectedDuration;
  const startedAt = new Date().toISOString();

  state.activeSession = {
    craft,
    durationMinutes,
    startedAt,
    endsAt: new Date(Date.now() + durationMinutes * 60 * 1000).toISOString()
  };

  saveState();
  render();
}

function completeSession() {
  if (!state.activeSession) return;

  const finished = state.activeSession;
  state.activeSession = null;
  state.draftReflection = {
    craft: finished.craft,
    durationMinutes: finished.durationMinutes,
    startedAt: finished.startedAt,
    completedAt: new Date().toISOString(),
    practice: "",
    mood: "felt good",
    notes: ""
  };

  const matchingIdea = [...state.ideas].reverse().find((idea) => !idea.convertedToPractice);
  if (matchingIdea) {
    matchingIdea.convertedToPractice = true;
  }

  saveState();
  render();
}

function cancelSession() {
  state.activeSession = null;
  saveState();
  render();
}

function saveReflection(event) {
  event.preventDefault();
  if (!state.draftReflection) return;

  const mood = document.querySelector('input[name="mood"]:checked')?.value || "felt good";
  const session = {
    ...state.draftReflection,
    practice: elements.reflectionPracticeInput.value.trim(),
    mood,
    notes: elements.reflectionNotesInput.value.trim()
  };

  state.sessions.push(session);
  state.draftReflection = null;
  saveState();
  render();
}

function addIdea(event) {
  event.preventDefault();
  const text = elements.ideaInput.value.trim();
  if (!text) return;

  state.ideas.push({
    text,
    createdAt: new Date().toISOString(),
    convertedToPractice: false
  });

  elements.ideaInput.value = "";
  saveState();
  render();
}

function resetPracticeSelection() {
  if (state.activeSession) return;
  state.selectedCraft = state.crafts[0] || DEFAULT_CRAFTS[0];
  state.selectedDuration = 20;
  saveState();
  render();
}

function recoverExpiredSession() {
  if (!state.activeSession) return;
  if (getRemainingSeconds(state.activeSession) > 0) return;
  renderSession();
}

function startTicking() {
  if (timerHandle) window.clearInterval(timerHandle);
  timerHandle = window.setInterval(() => {
    if (!state.activeSession) return;
    renderSession();
  }, 1000);
}

function getRemainingSeconds(session) {
  return Math.max(Math.ceil((new Date(session.endsAt).getTime() - Date.now()) / 1000), 0);
}

function getCraftCounts() {
  const counts = new Map();
  state.sessions.forEach((session) => {
    const current = counts.get(session.craft) || { craft: session.craft, count: 0, minutes: 0 };
    current.count += 1;
    current.minutes += session.durationMinutes;
    counts.set(session.craft, current);
  });
  return [...counts.values()].sort((a, b) => b.count - a.count || b.minutes - a.minutes);
}

function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function syncMood(value) {
  document.querySelectorAll(".mood-pill").forEach((pill) => {
    const input = pill.querySelector("input");
    const active = input.value === value;
    input.checked = active;
    pill.classList.toggle("active", active);
  });
}

document.querySelectorAll(".mood-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    const input = pill.querySelector("input");
    syncMood(input.value);
    if (state.draftReflection) {
      state.draftReflection.mood = input.value;
      saveState();
    }
  });
});

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
