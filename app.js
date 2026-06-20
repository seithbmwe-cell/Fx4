function EATradingDojo() {
  const [screen, setScreen]         = useState("home");   // home | levels | drill | glossary | quiz
  const [activeLevel, setActiveLevel] = useState(1);
  const [activeDrill, setActiveDrill] = useState(null);
  const [completed, setCompleted]   = useState({});
  const [notes, setNotes]           = useState({});
  const [quizState, setQuizState]   = useState({});       // { drillId: { qIdx: answer } }
  const [glossFilter, setGlossFilter] = useState("");
  const [showConcept, setShowConcept] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [aiLoading, setAiLoading]   = useState(false);
  const [aiReply, setAiReply]       = useState("");
  const [aiQuestion, setAiQuestion] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState(() => { try { return localStorage.getItem("dojo-api-key") || ""; } catch { return ""; } });
  const noteRef = useRef({});
  const [loaded, setLoaded] = useState(false);

  // ── persistence (browser localStorage — survives reloads on this device) ──
  const persist = (c, n, q) => {
    try {
      localStorage.setItem("dojo-progress", JSON.stringify({ completed: c, notes: n, quizState: q }));
    } catch (e) {
      console.error("Storage save failed:", e);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem("dojo-progress");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.completed) setCompleted(parsed.completed);
        if (parsed.notes) setNotes(parsed.notes);
        if (parsed.quizState) setQuizState(parsed.quizState);
      }
    } catch (e) {
      // no saved progress yet — fine on first run
    }
    setLoaded(true);
  }, []);

  const markComplete = (id) => {
    const c = { ...completed, [id]: !completed[id] };
    setCompleted(c);
    persist(c, notes, quizState);
  };

  const saveNote = (id, val) => {
    const n = { ...notes, [id]: val };
    setNotes(n);
    persist(completed, n, quizState);
  };

  const answerQuiz = (drillId, qIdx, answer) => {
    const prev = quizState[drillId] || {};
    const q = { ...prev, [qIdx]: answer };
    const qs = { ...quizState, [drillId]: q };
    setQuizState(qs);
    persist(completed, notes, qs);
  };

  // ── AI Tutor ──
  const askAI = async () => {
    if (!aiQuestion.trim() || aiLoading) return;
    const apiKey = localStorage.getItem("dojo-api-key");
    if (!apiKey) {
      setAiReply("AI Tutor needs your own Anthropic API key to work outside Claude.ai. Go to console.anthropic.com, create a key, then enter it below.");
      return;
    }
    setAiLoading(true);
    setAiReply("");
    const context = activeDrill
      ? `The student is working on drill: "${activeDrill.title}". Objective: ${activeDrill.objective}.`
      : "The student is learning algorithmic trading / EA bot development.";
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: `You are a trading bot (EA) tutor for a beginner-to-intermediate student learning MQL5 / MetaTrader 5 algorithmic trading. Be concise, practical, and use simple language. Avoid jargon unless you explain it. ${context}\n\nStudent question: ${aiQuestion}`
          }]
        })
      });
      const data = await res.json();
      if (data.error) { setAiReply(`API error: ${data.error.message || "check your API key"}`); setAiLoading(false); return; }
      const text = data.content?.map(b => b.text || "").join("") || "No response received.";
      setAiReply(text);
    } catch {
      setAiReply("Connection error. Check your internet and try again.");
    }
    setAiLoading(false);
  };

  // ── Computed ──
  const allDrills = LEVELS.flatMap(l => l.drills);
  const totalDone = allDrills.filter(d => completed[d.id]).length;
  const totalPct  = Math.round((totalDone / allDrills.length) * 100);

  const levelProg = (lv) => {
    const done = lv.drills.filter(d => completed[d.id]).length;
    return { done, total: lv.drills.length, pct: Math.round((done / lv.drills.length) * 100) };
  };

  const level = LEVELS.find(l => l.id === activeLevel);
  const screenKey = screen === "drill" && activeDrill ? `drill-${activeDrill.id}` : screen;

  // ── Quiz status for a drill ──
  const quizStatus = (drill) => {
    if (!drill.quiz) return null;
    const answers = quizState[drill.id] || {};
    const total = drill.quiz.length;
    const correct = drill.quiz.filter((q, i) => answers[i] === q.a).length;
    return { correct, total, done: Object.keys(answers).length === total };
  };

  // ─────────────────────────────────────────────
  // SCREENS
  // ─────────────────────────────────────────────

  const S = { // shared styles
    page: { background: "var(--void)", minHeight: "100vh", color: "var(--paper)", fontFamily: "'JetBrains Mono','SF Mono','Fira Code',Consolas,monospace", padding: "22px 18px 44px", boxSizing: "border-box" },
    h1:   { fontFamily: "'Shippori Mincho',Georgia,serif", fontSize: "21px", color: "var(--paper)", margin: "0 0 4px 0", fontWeight: 700, letterSpacing: "0.3px" },
    muted:{ color: "var(--paper-dim)", fontSize: "12px" },
    card: { background: "var(--ink)", border: "1px solid var(--hairline)", borderRadius: "10px", padding: "16px", marginBottom: "12px" },
    btn:  (bg, color, border) => ({ background: bg || "transparent", color: color || "var(--paper)", border: `1px solid ${border || "var(--hairline)"}`, padding: "11px 18px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontFamily: "'JetBrains Mono','SF Mono','Fira Code',Consolas,monospace", display: "inline-block" }),
    tag:  (col) => ({ color: col, border: `1px solid ${col}55`, padding: "2px 8px", borderRadius: "4px", fontSize: "10px", display: "inline-block" }),
    back: { background: "transparent", border: "1px solid var(--hairline)", color: "#6b6a76", padding: "7px 13px", borderRadius: "7px", cursor: "pointer", fontSize: "11px", fontFamily: "'JetBrains Mono','SF Mono','Fira Code',Consolas,monospace" },
  };

  // ── HOME ──
  if (screen === "home") return (
    <div style={S.page} className="screen-enter" key={screenKey}>
      <div style={{ textAlign: "center", padding: "16px 0 28px" }}>
        <div className="ember-pulse" style={{ width: "34px", height: "2px", background: "var(--ember)", margin: "0 auto 18px" }} />
        <div style={{ ...S.h1, fontSize: "30px", letterSpacing: "3px" }}>EA TRADING DOJO</div>
        <div style={{ color: "var(--paper-dim)", fontSize: "12px", marginTop: "7px", letterSpacing: "0.3px" }}>道場 · learn by doing, not by reading</div>

        {/* Belt rack overview */}
        <div style={{ marginTop: "22px", background: "var(--ink)", border: "1px solid var(--hairline)", borderRadius: "12px", padding: "18px 16px", textAlign: "left" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "13px" }}>
            <Eyebrow>Belt Progress</Eyebrow>
            <span style={{ color: "var(--paper)", fontSize: "13px" }}>{totalDone}/{allDrills.length} drills</span>
          </div>
          <div style={{ display: "flex", gap: "5px" }}>
            {LEVELS.map(lv => {
              const p = levelProg(lv);
              return (
                <div key={lv.id} style={{ flex: 1 }}>
                  <BeltBar color={lv.color} done={p.done} total={p.total} height="14px" />
                  <div style={{ textAlign: "center", marginTop: "5px", fontSize: "9px", color: p.done === p.total ? lv.color : "#48474f" }}>L{lv.id}</div>
                </div>
              );
            })}
          </div>
          <div style={{ color: "#52515c", fontSize: "11px", marginTop: "10px" }}>{totalPct}% of the way to black belt</div>
        </div>
      </div>

      {/* What is an EA — beginner explainer */}
      <div style={{ ...S.card, borderColor: "#FF7A3D2e" }}>
        <Eyebrow color="var(--ember)">What is an EA?</Eyebrow>
        <div style={{ color: "#b8b7c0", fontSize: "13px", lineHeight: 1.7, marginTop: "9px" }}>
          An <strong style={{ color: "var(--paper)" }}>Expert Advisor (EA)</strong> is a program that runs inside MetaTrader 5 and trades automatically — no clicking required. You write the rules, the EA executes them 24/7.<br /><br />
          This dojo teaches you to <strong style={{ color: "var(--paper)" }}>build, test, and run real EAs</strong> through hands-on drills — not lectures. Each one takes 20–60 minutes and produces something real.
        </div>
      </div>

      {/* New vs experienced path selector */}
      <div style={{ ...S.card, borderColor: "#4D8FE82e", background: "#0d121c" }}>
        <Eyebrow color="#4D8FE8">New to trading?</Eyebrow>
        <div style={{ color: "#b8b7c0", fontSize: "12px", lineHeight: 1.6, margin: "9px 0 14px" }}>
          If you've never placed a manual trade or opened a demo account, start at L0 — spread, demo setup, and position sizing by hand, before any bot logic.
        </div>
        <button className="dojo-press" onClick={() => { setActiveLevel(0); setScreen("levels"); }}
          style={{ ...S.btn("#4D8FE81a", "#4D8FE8", "#4D8FE855"), width: "100%", padding: "12px", fontSize: "13px" }}>
          Step onto the mat at L0 →
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <button className="dojo-press" onClick={() => setScreen("levels")}
          style={{ ...S.btn("var(--ember)", "#0a0a0f", "var(--ember)"), width: "100%", padding: "15px", fontSize: "14px", fontWeight: 700, letterSpacing: "0.4px" }}>
          始める — START TRAINING
        </button>
        <button className="dojo-press" onClick={() => setScreen("glossary")} style={{ ...S.btn("", "#9c9ba6", "var(--hairline)"), width: "100%", padding: "12px" }}>
          Glossary — trading terms
        </button>
        <button className="dojo-press" onClick={() => { setActiveDrill(null); setAiReply(""); setAiQuestion(""); setScreen("ai"); }}
          style={{ ...S.btn("", "#A78BFA", "#3a2f55"), width: "100%", padding: "12px" }}>
          Ask the Tutor
        </button>
      </div>

      <div style={{ marginTop: "26px", display: "flex", flexDirection: "column", gap: "9px" }}>
        <Eyebrow>The Path</Eyebrow>
        {LEVELS.map(lv => {
          const p = levelProg(lv);
          const masteredAll = p.done === p.total;
          return (
            <div key={lv.id} className="dojo-card dojo-press" onClick={() => { setActiveLevel(lv.id); setScreen("levels"); }}
              style={{ ...S.card, cursor: "pointer", display: "flex", alignItems: "center", gap: "14px", padding: "13px 14px", marginBottom: 0 }}>
              <span style={{ fontSize: "19px" }}>{lv.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: lv.color, fontSize: "10px", marginBottom: "3px", letterSpacing: "0.3px" }}>{lv.code} · {BELT_NAMES[lv.id].toUpperCase()}</div>
                <div style={{ color: "var(--paper)", fontSize: "13px", fontWeight: 600 }}>{lv.title}</div>
                <div style={{ marginTop: "7px" }}><BeltBar color={lv.color} done={p.done} total={p.total} /></div>
              </div>
              {masteredAll ? <Seal size={30} /> : <div style={{ color: "#3a3a44", fontSize: "15px" }}>›</div>}
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── GLOSSARY ──
  if (screen === "glossary") {
    const filtered = GLOSSARY.filter(g =>
      g.term.toLowerCase().includes(glossFilter.toLowerCase()) ||
      g.def.toLowerCase().includes(glossFilter.toLowerCase())
    );
    return (
      <div style={S.page} className="screen-enter" key={screenKey}>
        <button className="dojo-press" style={S.back} onClick={() => setScreen("home")}>← Home</button>
        <h1 style={{ ...S.h1, fontSize: "22px", marginTop: "18px" }}>Glossary</h1>
        <div style={{ color: "var(--paper-dim)", fontSize: "12px", marginBottom: "16px" }}>{GLOSSARY.length} trading & bot terms, plain-language</div>
        <input
          placeholder="Search terms…"
          value={glossFilter}
          onChange={e => setGlossFilter(e.target.value)}
          style={{ width: "100%", background: "var(--ink)", border: "1px solid var(--hairline)", borderRadius: "8px", color: "var(--paper)", padding: "11px 13px", fontSize: "13px", fontFamily: "inherit", outline: "none", boxSizing: "border-box", marginBottom: "16px" }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {filtered.map((g, i) => (
            <div key={i} style={S.card}>
              <div style={{ color: "var(--ember)", fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>{g.term}</div>
              <div style={{ color: "#a8a7b2", fontSize: "12px", lineHeight: 1.6 }}>{g.def}</div>
            </div>
          ))}
          {filtered.length === 0 && <div style={{ color: "#444", fontSize: "13px", textAlign: "center", padding: "24px" }}>No terms match "{glossFilter}"</div>}
        </div>
      </div>
    );
  }

  // ── AI TUTOR ──
  if (screen === "ai") return (
    <div style={S.page} className="screen-enter" key={screenKey}>
      <button className="dojo-press" style={S.back} onClick={() => setScreen(activeDrill ? "drill" : "home")}>← Back</button>
      <h1 style={{ ...S.h1, fontSize: "22px", marginTop: "18px" }}>AI Tutor</h1>
      <div style={{ color: "var(--paper-dim)", fontSize: "12px", marginBottom: "16px" }}>
        Ask anything about EA trading, MQL5, indicators, or risk management.
      </div>
      <div style={{ ...S.card, borderColor: "#26263a" }}>
        <Eyebrow>Anthropic API key (stays on this device only)</Eyebrow>
        <div style={{ display: "flex", gap: "8px", marginTop: "9px" }}>
          <input type="password" placeholder="sk-ant-..." value={apiKeyInput}
            onChange={e => setApiKeyInput(e.target.value)}
            style={{ flex: 1, background: "var(--void)", border: "1px solid var(--hairline)", borderRadius: "7px", color: "var(--paper)", padding: "9px 11px", fontSize: "12px", fontFamily: "inherit", outline: "none" }}
          />
          <button className="dojo-press" onClick={() => { try { localStorage.setItem("dojo-api-key", apiKeyInput); setAiReply(""); } catch {} }}
            style={{ ...S.btn("#A78BFA1f", "#A78BFA", "#A78BFA"), padding: "9px 15px", fontSize: "12px" }}>
            Save
          </button>
        </div>
        <div style={{ color: "#52515c", fontSize: "10px", marginTop: "9px" }}>Get a key at console.anthropic.com — needed since this app runs outside Claude.ai.</div>
      </div>
      {activeDrill && (
        <div style={{ ...S.card, borderColor: "#26263a", color: "#8c8b98", fontSize: "12px" }}>
          Context: Drill {activeDrill.id} — {activeDrill.title}
        </div>
      )}

      {/* Quick questions */}
      <div style={{ marginBottom: "14px" }}>
        <Eyebrow>Quick questions</Eyebrow>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "9px" }}>
          {["What is a pip and how does it relate to profit/loss?", "Explain RSI in simple terms for a beginner", "What's the difference between a stop loss and a take profit?", "Why do backtests often outperform live trading?", "What is lot size and how do I choose it?"].map((q, i) => (
            <button key={i} className="dojo-press" onClick={() => setAiQuestion(q)}
              style={{ background: "var(--ink)", border: "1px solid var(--hairline)", color: "#b8b7c0", padding: "10px 13px", borderRadius: "8px", cursor: "pointer", fontSize: "12px", fontFamily: "inherit", textAlign: "left" }}>
              {q}
            </button>
          ))}
        </div>
      </div>

      <textarea
        placeholder="Type your question..."
        value={aiQuestion}
        onChange={e => setAiQuestion(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); askAI(); } }}
        style={{ width: "100%", background: "var(--ink)", border: "1px solid var(--hairline)", borderRadius: "8px", color: "var(--paper)", padding: "12px", fontSize: "13px", fontFamily: "inherit", resize: "vertical", minHeight: "80px", outline: "none", boxSizing: "border-box", marginBottom: "10px" }}
      />
      <button className="dojo-press" onClick={askAI} disabled={aiLoading || !aiQuestion.trim()}
        style={{ ...S.btn(aiLoading ? "#1b1b26" : "#A78BFA1f", "#A78BFA", "#A78BFA"), width: "100%", padding: "13px", opacity: aiLoading ? 0.7 : 1 }}>
        {aiLoading ? "Thinking..." : "Ask Tutor ↵"}
      </button>

      {aiLoading && (
        <div style={{ textAlign: "center", padding: "24px", color: "#52515c", fontSize: "13px" }}>
          ⏳ Generating response...
        </div>
      )}

      {aiReply && (
        <div style={{ marginTop: "16px", background: "#0d1712", border: "1px solid #1d3a26", borderRadius: "10px", padding: "16px" }}>
          <Eyebrow color="var(--jade)">Tutor response</Eyebrow>
          <div style={{ color: "#c9c8d2", fontSize: "13px", lineHeight: 1.7, whiteSpace: "pre-wrap", marginTop: "10px" }}>{aiReply}</div>
          <button className="dojo-press" onClick={() => { setAiQuestion(""); setAiReply(""); }}
            style={{ ...S.btn("", "#6b6a76", "var(--hairline)"), marginTop: "14px", fontSize: "11px", padding: "7px 13px" }}>
            Ask another question
          </button>
        </div>
      )}
    </div>
  );

  // ── LEVELS LIST ──
  if (screen === "levels") return (
    <div style={S.page} className="screen-enter" key={screenKey}>
      <button className="dojo-press" style={S.back} onClick={() => setScreen("home")}>← Home</button>

      {/* Level tabs */}
      <div style={{ display: "flex", gap: "6px", overflowX: "auto", padding: "18px 0 10px" }}>
        {LEVELS.map(lv => {
          const p = levelProg(lv);
          const active = activeLevel === lv.id;
          return (
            <button key={lv.id} className="dojo-press" onClick={() => setActiveLevel(lv.id)} style={{
              background: active ? "var(--ink)" : "transparent",
              border: `1px solid ${active ? lv.color : "#222229"}`,
              color: active ? lv.color : "#48474f",
              padding: "8px 13px", borderRadius: "8px", cursor: "pointer",
              fontSize: "11px", fontFamily: "inherit", whiteSpace: "nowrap", flexShrink: 0
            }}>
              {lv.icon} L{lv.id} {p.done === p.total ? "✓" : `${p.done}/${p.total}`}
            </button>
          );
        })}
      </div>

      {/* Level header */}
      <div style={{ ...S.card, borderColor: `${level.color}40`, marginTop: "6px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ color: level.color, fontSize: "10px", letterSpacing: "1.5px", marginBottom: "5px", textTransform: "uppercase" }}>
              {level.code} · {BELT_NAMES[level.id]}
            </div>
            <div style={{ ...S.h1, fontSize: "18px" }}>{level.title}</div>
            <div style={{ color: "#7d7c88", fontSize: "12px", marginTop: "3px" }}>{level.subtitle}</div>
          </div>
          <div style={{ fontSize: "19px", marginLeft: "12px" }}>{level.icon}</div>
        </div>
        <div style={{ color: "#a8a7b2", fontSize: "12px", lineHeight: 1.65, marginTop: "13px" }}>{level.description}</div>

        {/* What you learn */}
        <div style={{ marginTop: "13px", paddingTop: "13px", borderTop: "1px solid var(--hairline)" }}>
          <Eyebrow>You'll learn</Eyebrow>
          {level.whatYouLearn.map((item, i) => (
            <div key={i} style={{ color: "#8c8b98", fontSize: "11px", marginTop: "7px", paddingLeft: "14px", position: "relative" }}>
              <span style={{ position: "absolute", left: 0, color: level.color }}>→</span>{item}
            </div>
          ))}
        </div>

        {/* Belt progress */}
        <div style={{ marginTop: "14px" }}>
          <BeltBar color={level.color} done={levelProg(level).done} total={levelProg(level).total} height="10px" />
          <div style={{ color: "#52515c", fontSize: "11px", marginTop: "6px" }}>{levelProg(level).pct}% — {levelProg(level).done}/{levelProg(level).total} drills stamped</div>
        </div>
      </div>

      {/* Drills */}
      {level.drills.map((drill, idx) => {
        const tm = TYPE_META[drill.type];
        const done = completed[drill.id];
        const qs = quizStatus(drill);
        const hasNote = !!(notes[drill.id]?.trim());
        return (
          <div key={drill.id} className="dojo-card dojo-press" onClick={() => { setActiveDrill(drill); setShowConcept(false); setShowHint(false); setAiReply(""); setScreen("drill"); }}
            style={{ ...S.card, cursor: "pointer", borderColor: done ? "#2a4a36" : "var(--hairline)", background: done ? "#0e1712" : "var(--ink)", display: "flex", alignItems: "flex-start", gap: "12px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", gap: "7px", alignItems: "center", flexWrap: "wrap", marginBottom: "7px" }}>
                <span style={{ color: tm.border, border: `1px solid ${tm.border}55`, padding: "2px 7px", borderRadius: "4px", fontSize: "10px" }}>{tm.label}</span>
                <span style={{ color: "#5c5b66", fontSize: "10px" }}>{drill.tag}</span>
                <span style={{ color: "#48474f", fontSize: "10px" }}>⏱ {drill.time}</span>
                {qs && <span style={{ color: qs.done ? "var(--jade)" : "#48474f", fontSize: "10px" }}>{qs.correct}/{qs.total} quiz</span>}
              </div>
              <div style={{ color: done ? "#9fd6ad" : "var(--paper)", fontSize: "14px", fontWeight: 600, marginBottom: "4px" }}>
                {idx + 1}. {drill.title}
              </div>
              <div style={{ color: "#6b6a76", fontSize: "12px", lineHeight: 1.5 }}>
                {drill.objective.slice(0, 100)}{drill.objective.length > 100 ? "…" : ""}
              </div>
              {hasNote && (
                <div style={{ marginTop: "10px", padding: "8px 10px", background: "var(--void)", borderRadius: "6px", borderLeft: "2px solid #3a3a55", color: "#5c5b66", fontSize: "11px" }}>
                  {notes[drill.id].slice(0, 80)}{notes[drill.id].length > 80 ? "…" : ""}
                </div>
              )}
            </div>
            {done ? <Seal size={34} /> : <div style={{ color: "#3a3a44", fontSize: "15px", flexShrink: 0, marginTop: "2px" }}>›</div>}
          </div>
        );
      })}

      {/* Type legend */}
      <div style={{ ...S.card, marginTop: "16px" }}>
        <Eyebrow>Drill types</Eyebrow>
        <div style={{ marginTop: "10px" }}>
          {Object.entries(TYPE_META).map(([k, v]) => (
            <div key={k} style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "7px" }}>
              <span style={{ color: v.border, fontSize: "11px", minWidth: "100px" }}>{v.label}</span>
              <span style={{ color: "#52515c", fontSize: "11px" }}>{v.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // ── DRILL DETAIL ──
  if (screen === "drill" && activeDrill) {
    const drill = activeDrill;
    const lv = LEVELS.find(l => l.drills.some(d => d.id === drill.id));
    const tm = TYPE_META[drill.type];
    const done = completed[drill.id];
    const qs = quizStatus(drill);
    const answers = quizState[drill.id] || {};

    return (
      <div style={S.page} className="screen-enter" key={screenKey}>
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
          <button className="dojo-press" style={S.back} onClick={() => setScreen("levels")}>← Drills</button>
          <button className="dojo-press" style={{ ...S.back, color: "#A78BFA", borderColor: "#3a2f55" }}
            onClick={() => setScreen("ai")}>Ask Tutor</button>
        </div>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
          <span style={{ color: tm.border, border: `1px solid ${tm.border}55`, padding: "3px 9px", borderRadius: "4px", fontSize: "10px" }}>{tm.label}</span>
          {done && <Seal size={26} />}
        </div>
        <div style={{ display: "flex", gap: "9px", alignItems: "center", marginBottom: "4px", flexWrap: "wrap" }}>
          <span style={{ color: lv.color, fontSize: "11px" }}>{lv.code} · {BELT_NAMES[lv.id]}</span>
          <span style={{ color: "#3a3a44" }}>·</span>
          <span style={{ color: "#6b6a76", fontSize: "11px" }}>{drill.tag}</span>
          <span style={{ color: "#3a3a44" }}>·</span>
          <span style={{ color: "#5c5b66", fontSize: "11px" }}>⏱ {drill.time}</span>
        </div>
        <h1 style={{ ...S.h1, fontSize: "19px", marginBottom: "22px" }}>{drill.id}. {drill.title}</h1>

        {/* Concept toggle */}
        <div style={{ ...S.card, borderColor: "#3a2f55" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
            onClick={() => setShowConcept(!showConcept)}>
            <Eyebrow color="#A78BFA">Core concept</Eyebrow>
            <div style={{ color: "#48474f", fontSize: "12px" }}>{showConcept ? "▲ hide" : "▼ show"}</div>
          </div>
          {showConcept && (
            <div style={{ color: "#c0bfc9", fontSize: "13px", lineHeight: 1.7, marginTop: "12px" }}>{drill.concept}</div>
          )}
          {!showConcept && (
            <div style={{ color: "#5c5b66", fontSize: "12px", marginTop: "7px" }}>
              {drill.concept.slice(0, 70)}...
            </div>
          )}
        </div>

        {/* Objective */}
        <div style={S.card}>
          <Eyebrow>Objective</Eyebrow>
          <div style={{ color: "#e2e0d8", fontSize: "14px", lineHeight: 1.6, marginTop: "9px" }}>{drill.objective}</div>
        </div>

        {/* Task — terminal-style code panel */}
        <div style={{ ...S.card, padding: 0, overflow: "hidden", borderColor: "#1e3326" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "7px", padding: "11px 14px", borderBottom: "1px solid #1e3326", background: "#0c140e" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E5484D44" }} />
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E8B33944" }} />
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#4CAF6D44" }} />
            <span style={{ color: "var(--jade)", fontSize: "10px", letterSpacing: "1.5px", marginLeft: "6px", textTransform: "uppercase" }}>Your task</span>
          </div>
          <pre style={{ color: "#cfceda", fontSize: "12px", lineHeight: 1.7, whiteSpace: "pre-wrap", fontFamily: "'JetBrains Mono','SF Mono','Fira Code',Consolas,monospace", margin: 0, padding: "14px" }}>{drill.task}</pre>
        </div>

        {/* Deliverable */}
        <div style={{ ...S.card, borderColor: "#3a2f5550", background: "#100c1a" }}>
          <Eyebrow color="#A78BFA">Deliverable</Eyebrow>
          <div style={{ color: "#c9c8d2", fontSize: "13px", lineHeight: 1.7, whiteSpace: "pre-wrap", marginTop: "9px" }}>{drill.deliverable}</div>
        </div>

        {/* Hint toggle */}
        <div style={{ ...S.card, borderColor: "#3d3420" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
            onClick={() => setShowHint(!showHint)}>
            <Eyebrow color="var(--gold)">Hint — stuck? tap here</Eyebrow>
            <div style={{ color: "#48474f", fontSize: "12px" }}>{showHint ? "▲ hide" : "▼ show"}</div>
          </div>
          {showHint && (
            <div style={{ color: "#dcdae0", fontSize: "13px", lineHeight: 1.7, marginTop: "12px" }}>{drill.hint}</div>
          )}
        </div>

        {/* Quiz */}
        {drill.quiz && drill.quiz.length > 0 && (
          <div style={S.card}>
            <Eyebrow>Check your understanding {qs && `· ${qs.correct}/${qs.total}`}</Eyebrow>
            {drill.quiz.map((q, qIdx) => {
              const selected = answers[qIdx];
              return (
                <div key={qIdx} style={{ marginTop: "16px" }}>
                  <div style={{ color: "var(--paper)", fontSize: "13px", marginBottom: "9px", lineHeight: 1.5 }}>{qIdx + 1}. {q.q}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {q.options.map((opt, oIdx) => {
                      const isSelected = selected === opt;
                      const isCorrect = opt === q.a;
                      let borderColor = "#26262f", color = "#9c9ba6", bg = "transparent";
                      if (selected) {
                        if (isCorrect) { borderColor = "#2a4a36"; color = "#9fd6ad"; bg = "#0e1712"; }
                        else if (isSelected) { borderColor = "#4a2a2e"; color = "#e09aa0"; bg = "#170d0f"; }
                      }
                      return (
                        <button key={oIdx} className="dojo-press" onClick={() => answerQuiz(drill.id, qIdx, opt)}
                          style={{ textAlign: "left", background: bg, border: `1px solid ${borderColor}`, color, padding: "10px 13px", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontFamily: "inherit" }}>
                          {opt}{selected && isCorrect ? "  ✓" : ""}{selected && isSelected && !isCorrect ? "  ✗" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Notes */}
        <div style={S.card}>
          <Eyebrow>Your notes</Eyebrow>
          <textarea
            placeholder="Paste your code, write your answers, jot down questions..."
            value={notes[drill.id] || ""}
            onChange={e => saveNote(drill.id, e.target.value)}
            style={{ width: "100%", background: "var(--void)", border: "1px solid var(--hairline)", borderRadius: "8px", color: "var(--paper)", padding: "11px 13px", fontSize: "12px", fontFamily: "inherit", resize: "vertical", minHeight: "100px", outline: "none", boxSizing: "border-box", marginTop: "9px" }}
          />
        </div>

        {/* Complete toggle */}
        <button className="dojo-press" onClick={() => markComplete(drill.id)}
          style={{ ...S.btn(done ? "#4CAF6D1f" : "transparent", done ? "var(--jade)" : "#9c9ba6", done ? "var(--jade)" : "var(--hairline)"), width: "100%", padding: "15px", fontSize: "14px", fontWeight: 700 }}>
          {done ? "Stamped complete — tap to undo" : "Mark as complete"}
        </button>
      </div>
    );
  }

  return null;
}

// Mount immediately — everything is inline, no async file load needed
const root = ReactDOM.createRoot(document.getElementById("root"));
try {
  const root = ReactDOM.createRoot(document.getElementById("root"));
  root.render(React.createElement(EATradingDojo));
} catch(e) {
  document.getElementById("root").innerHTML = '<div style="color:#ff6b35;font-family:monospace;padding:40px 20px;text-align:center"><div style="font-size:18px;margin-bottom:16px">⚠️ Load Error</div><div style="font-size:12px;color:#888">' + e.message + '</div><div style="margin-top:20px;font-size:12px;color:#666">Try: hard refresh (hold reload button)</div></div>';
}
